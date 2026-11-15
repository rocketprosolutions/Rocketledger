import type { Expense } from "./types";

// CSV import for transactions.
// Strategy: tolerant header matching -> normalize rows -> validate ->
// category mapping by name OR fuzzy match -> duplicate detection ->
// returns parsed expenses + structured errors. Does NOT mutate state.

export interface CsvImportResult {
  expenses: Omit<Expense, "id" | "createdAt" | "updatedAt">[];
  errors: { row: number; message: string }[];
  duplicates: number;
  skipped: number;
}

export interface CsvColumnMap {
  name: string;
  amount: string;
  date: string;
  merchant: string;
  category: string;
  notes: string;
}

// Parse one CSV text into rows of string cells. Handles quoted fields,
// escaped quotes, and \r\n / \n line endings. Empty rows are dropped.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let i = 0;
  let inQuotes = false;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === ",") {
      row.push(field);
      field = "";
      i++;
      continue;
    }
    if (c === "\r") {
      i++;
      continue;
    }
    if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function norm(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

// Find the best column index for a canonical field given candidate labels.
function findCol(headers: string[], candidates: string[]): number {
  const normed = headers.map((h) => ({ h, n: norm(h) }));
  for (const cand of candidates) {
    const cn = norm(cand);
    const exact = normed.findIndex((x) => x.n === cn);
    if (exact >= 0) return exact;
  }
  for (const cand of candidates) {
    const cn = norm(cand);
    const partial = normed.findIndex((x) => x.n.includes(cn));
    if (partial >= 0) return partial;
  }
  return -1;
}

function toIsoDate(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  // Already ISO yyyy-mm-dd
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1]!;
    const m = isoMatch[2]!;
    const d = isoMatch[3]!;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  // US m/d/y
  const usMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (usMatch) {
    const m = usMatch[1]!;
    const d = usMatch[2]!;
    let y = usMatch[3]!;
    if (y.length === 2) y = `20${y}`;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  // Try Date parse fallback
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return new Date(t).toISOString().slice(0, 10);
  return null;
}

function parseAmount(input: string): number | null {
  const s = input.trim().replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  // Expense amounts are positive outflows; ignore sign direction but take abs.
  return Math.round(Math.abs(n) * 100);
}

export function inferColumnMap(headers: string[]): CsvColumnMap | null {
  const name = findCol(headers, ["name", "description", "transaction", "payee", "expense"]);
  const amount = findCol(headers, ["amount", "value", "total", "debit"]);
  const date = findCol(headers, ["date", "posted", "transaction date", "post date"]);
  const merchant = findCol(headers, ["merchant", "store", "vendor", "payee"]);
  const category = findCol(headers, ["category", "categories", "tag", "type"]);
  const notes = findCol(headers, ["notes", "memo", "note", "comment"]);
  if (name < 0 || amount < 0 || date < 0) return null;
  return {
    name: headers[name] ?? "",
    amount: headers[amount] ?? "",
    date: headers[date] ?? "",
    merchant: merchant >= 0 ? (headers[merchant] ?? "") : "",
    category: category >= 0 ? (headers[category] ?? "") : "",
    notes: notes >= 0 ? (headers[notes] ?? "") : "",
  };
}

interface CategoryLike {
  id: string;
  name: string;
}

// Build a category matcher keyed on normalized name; falls back to null
// (the import flow will prompt the user to resolve or default to misc).
export function makeCategoryMatcher(categories: CategoryLike[]) {
  const byNorm = new Map<string, string>();
  for (const c of categories) {
    byNorm.set(norm(c.name), c.id);
  }
  return (label: string): string | null => {
    if (!label) return null;
    const n = norm(label);
    if (byNorm.has(n)) return byNorm.get(n)!;
    // fuzzy: a category whose name contains the label or vice versa
    for (const [cn, id] of byNorm) {
      if (cn.length > 2 && (cn.includes(n) || n.includes(cn))) return id;
    }
    return null;
  };
}

export interface ImportOptions {
  defaultAccountId: string | null;
  defaultCategoryId: string; // when category not matched
  defaultEssential: boolean;
  map?: CsvColumnMap | undefined;
  existingKeys: Set<string>; // "name|amountCents|dateIso" for duplicate detection
  categories: CategoryLike[]; // full category list for column matching
}

export function buildExpenseKey(name: string, amountCents: number, dateIso: string): string {
  return `${name.trim().toLowerCase()}|${amountCents}|${dateIso}`;
}

export function importExpensesFromRows(rows: string[][], opts: ImportOptions): CsvImportResult {
  const errors: { row: number; message: string }[] = [];
  const expenses: Omit<Expense, "id" | "createdAt" | "updatedAt">[] = [];
  let duplicates = 0;
  let skipped = 0;

  if (rows.length === 0) {
    errors.push({ row: 0, message: "No rows found in the file." });
    return { expenses, errors, duplicates, skipped };
  }

  const headerRow = rows[0];
  if (!headerRow) {
    errors.push({ row: 0, message: "No rows found in the file." });
    return { expenses, errors, duplicates, skipped };
  }
  const headers = headerRow.map((h) => (h ?? "").trim());
  const map = opts.map ?? inferColumnMap(headers);
  if (!map) {
    errors.push({
      row: 1,
      message:
        "Could not detect required columns (Name, Amount, Date). Edit the column mapping to continue.",
    });
    return { expenses, errors, duplicates, skipped };
  }
  const nameIdx = headers.indexOf(map.name);
  const amountIdx = headers.indexOf(map.amount);
  const dateIdx = headers.indexOf(map.date);
  const merchantIdx = map.merchant ? headers.indexOf(map.merchant) : -1;
  const categoryIdx = map.category ? headers.indexOf(map.category) : -1;
  const notesIdx = map.notes ? headers.indexOf(map.notes) : -1;

  const matchCat = makeCategoryMatcher(opts.categories);

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row) continue;
    const rowLabel = r + 1; // header is row 1 in the file
    const nameCell = (row[nameIdx] ?? "").trim();
    const amountCell = (row[amountIdx] ?? "").trim();
    const dateCell = (row[dateIdx] ?? "").trim();

    if (!nameCell && !amountCell && !dateCell) {
      skipped++;
      continue;
    }
    if (!nameCell) {
      errors.push({ row: rowLabel, message: "Missing transaction name." });
      continue;
    }
    const cents = parseAmount(amountCell);
    if (cents === null || cents <= 0) {
      errors.push({
        row: rowLabel,
        message: `Invalid amount "${amountCell}". Use a positive dollar value.`,
      });
      continue;
    }
    const iso = toIsoDate(dateCell);
    if (!iso) {
      errors.push({
        row: rowLabel,
        message: `Unrecognized date "${dateCell}". Use MM/DD/YYYY or YYYY-MM-DD.`,
      });
      continue;
    }

    const key = buildExpenseKey(nameCell, cents, iso);
    if (opts.existingKeys.has(key)) {
      duplicates++;
      continue;
    }
    if (expenses.some((e) => buildExpenseKey(e.name, e.amount, e.date) === key)) {
      duplicates++;
      continue;
    }

    const categoryCell = categoryIdx >= 0 ? (row[categoryIdx] ?? "").trim() : "";
    const matchedCategoryId = categoryCell
      ? (matchCat(categoryCell) ?? opts.defaultCategoryId)
      : opts.defaultCategoryId;
    expenses.push({
      name: nameCell.slice(0, 120),
      amount: cents,
      date: iso,
      merchant: merchantIdx >= 0 ? (row[merchantIdx] ?? "").trim() : "",
      categoryId: matchedCategoryId,
      subcategory: "",
      accountId: opts.defaultAccountId,
      paymentMethod: "Imported",
      recurring: false,
      essential: opts.defaultEssential,
      notes: notesIdx >= 0 ? (row[notesIdx] ?? "").trim() : "",
      receiptUrl: null,
      receiptPath: null,
    });
  }

  return { expenses, errors, duplicates, skipped };
}
