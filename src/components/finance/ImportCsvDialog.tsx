import { useMemo, useState } from "react";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, FileUp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFinance } from "@/lib/finance/store";
import { toast } from "sonner";
import {
  parseCsv,
  inferColumnMap,
  importExpensesFromRows,
  buildExpenseKey,
  type CsvColumnMap,
} from "@/lib/finance/csv-import";

export function ImportCsvDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { state, addExpense } = useFinance();
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<CsvColumnMap | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [defaultAccountId, setDefaultAccountId] = useState<string | null>(null);
  const [defaultCategoryId, setDefaultCategoryId] = useState<string>("");
  const [defaultEssential, setDefaultEssential] = useState(false);

  const accounts = state.accounts.filter((a) => a.active);
  const categories = state.categories;

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    const rows = parseCsv(rawText);
    if (!rows.length) return null;
    const hs = (rows[0] ?? []).map((h) => (h ?? "").trim());
    const inferred = inferColumnMap(hs);
    return { rows, headers: hs, inferred };
  }, [rawText]);

  const preview = useMemo(() => {
    if (!parsed) return null;
    const existingKeys = new Set<string>();
    for (const e of state.expenses) {
      existingKeys.add(buildExpenseKey(e.name, e.amount, e.date));
    }
    const result = importExpensesFromRows(parsed.rows, {
      defaultAccountId,
      defaultCategoryId: defaultCategoryId || "cat-misc",
      defaultEssential,
      map: (map ?? parsed.inferred ?? undefined) as CsvColumnMap | undefined,
      existingKeys,
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
    });
    return { ...result, totalRows: parsed.rows.length - 1 };
  }, [parsed, map, defaultAccountId, defaultCategoryId, defaultEssential, state.expenses]);

  const onFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      setRawText(text);
      const rows = parseCsv(text);
      const hs = (rows[0] ?? []).map((h) => (h ?? "").trim());
      setHeaders(hs);
      setMap(inferColumnMap(hs));
      // sensible defaults
      const firstCat = categories.find((c) => c.id === "cat-misc")?.id || categories[0]?.id || "";
      setDefaultCategoryId(firstCat);
    };
    reader.onerror = () => toast.error("Could not read the file.");
    reader.readAsText(file);
  };

  const reset = () => {
    setRawText("");
    setFileName("");
    setMap(null);
    setHeaders([]);
  };

  const doImport = () => {
    if (!preview) return;
    if (preview.expenses.length === 0) {
      toast.error("No valid rows to import.");
      return;
    }
    for (const e of preview.expenses) addExpense(e);
    toast.success(
      `Imported ${preview.expenses.length} expense${preview.expenses.length === 1 ? "" : "s"}${
        preview.duplicates > 0
          ? ` · ${preview.duplicates} duplicate${preview.duplicates === 1 ? "" : "s"} skipped`
          : ""
      }.`,
    );
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import expenses from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV export from your bank or another budgeting app. We detect Name, Amount,
            Date, and optional Merchant/Category columns. Duplicates are detected and skipped.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {/* File picker */}
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4">
            <label className="flex cursor-pointer flex-col items-center gap-2 text-center">
              <FileUp className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">
                {fileName ? fileName : "Choose a .csv file"}
              </span>
              <span className="text-xs text-muted-foreground">
                or paste CSV text in the box below
              </span>
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                }}
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">CSV text</Label>
            <textarea
              className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
              placeholder="Name,Amount,Date,..."
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                const rows = parseCsv(e.target.value);
                const hs = (rows[0] ?? []).map((h) => (h ?? "").trim());
                setHeaders(hs);
                setMap(inferColumnMap(hs));
              }}
            />
          </div>

          {/* Column mapping */}
          {headers.length > 0 && (
            <div className="rounded-lg border border-border p-3">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-foreground">
                <FileSpreadsheet className="h-4 w-4" /> Column mapping
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(["name", "amount", "date", "merchant", "category", "notes"] as const).map(
                  (field) => {
                    const value =
                      map?.[field] ??
                      (field === "name" || field === "amount" || field === "date" ? "" : "");
                    return (
                      <div key={field}>
                        <Label className="text-[10px] uppercase text-muted-foreground">
                          {field}
                        </Label>
                        <Select
                          value={value || "__none__"}
                          onValueChange={(v) => {
                            const next = v === "__none__" ? "" : v;
                            setMap((m) => ({
                              name: field === "name" ? next : (m?.name ?? ""),
                              amount: field === "amount" ? next : (m?.amount ?? ""),
                              date: field === "date" ? next : (m?.date ?? ""),
                              merchant: field === "merchant" ? next : (m?.merchant ?? ""),
                              category: field === "category" ? next : (m?.category ?? ""),
                              notes: field === "notes" ? next : (m?.notes ?? ""),
                            }));
                          }}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="—" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">— none —</SelectItem>
                            {headers.map((h) => (
                              <SelectItem key={h} value={h}>
                                {h}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  },
                )}
              </div>
            </div>
          )}

          {/* Defaults */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Default account</Label>
              <Select
                value={defaultAccountId || "__none__"}
                onValueChange={(v) => setDefaultAccountId(v === "__none__" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Default category *</Label>
              <Select
                value={defaultCategoryId || "__none__"}
                onValueChange={(v) => setDefaultCategoryId(v === "__none__" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={defaultEssential}
              onChange={(e) => setDefaultEssential(e.target.checked)}
              className="size-4 rounded border-input"
            />
            Mark imported rows as essential
          </label>

          {/* Preview / validation */}
          {preview && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  {preview.expenses.length} valid
                </span>
                {preview.duplicates > 0 && (
                  <span className="text-muted-foreground">
                    {preview.duplicates} duplicate{preview.duplicates === 1 ? "" : "s"} skipped
                  </span>
                )}
                {preview.skipped > 0 && (
                  <span className="text-muted-foreground">
                    {preview.skipped} empty row(s) skipped
                  </span>
                )}
                {preview.errors.length > 0 && (
                  <span className="flex items-center gap-1 text-warning">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {preview.errors.length} error(s)
                  </span>
                )}
                <span className="ml-auto text-muted-foreground">
                  of {preview.totalRows} row{preview.totalRows === 1 ? "" : "s"}
                </span>
              </div>
              {preview.expenses.length > 0 && (
                <div className="max-h-40 overflow-y-auto scrollbar-thin space-y-1">
                  {preview.expenses.slice(0, 8).map((e, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded border border-border bg-background px-2 py-1"
                    >
                      <span className="truncate text-foreground">{e.name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {(e.amount / 100).toFixed(2)} · {e.date}
                      </span>
                    </div>
                  ))}
                  {preview.expenses.length > 8 && (
                    <p className="text-center text-muted-foreground">
                      +{preview.expenses.length - 8} more…
                    </p>
                  )}
                </div>
              )}
              {preview.errors.length > 0 && (
                <div className="mt-2 max-h-24 overflow-y-auto scrollbar-thin space-y-1 text-warning">
                  {preview.errors.slice(0, 6).map((er, i) => (
                    <div key={i}>
                      Row {er.row}: {er.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button onClick={doImport} disabled={!preview || preview.expenses.length === 0}>
            <Upload className="h-4 w-4" /> Import{" "}
            {preview && preview.expenses.length > 0 ? `(${preview.expenses.length})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
