// Dashboard reporting periods and historical flow totals.
//
// Flow totals are derived from the SAME ledger the Transaction Ledger page
// renders, so the dashboard, the ledger, and the reports can never disagree:
// opening balances and balance adjustments are excluded (they seed or correct a
// balance, they are not income or spending), transfers are excluded (they net to
// zero across your own accounts), and only settled money counts as actual flow.
// Refunds net against spending rather than inflating income.

import type { FinanceState, Bill } from "./types";
import { addDays, daysBetween, monthLabel, shortDate, todayISO } from "./money";
import { buildLedger, type LedgerEntry } from "./ledger";
import { billStatus } from "./bill-status";

export type DashboardPeriod =
  | "this-week"
  | "next-7"
  | "next-14"
  | "next-30"
  | "next-60"
  | "next-90"
  | "this-month"
  | "last-month"
  | "this-quarter"
  | "this-year"
  | "custom";

export interface PeriodRange {
  from: string;
  to: string;
  label: string;
  future: boolean; // true when the range looks forward rather than back
  days: number;
}

export const PERIOD_OPTIONS: { value: DashboardPeriod; label: string; future: boolean }[] = [
  { value: "this-week", label: "This week", future: false },
  { value: "next-7", label: "Next 7 days", future: true },
  { value: "next-14", label: "Next 14 days", future: true },
  { value: "next-30", label: "Next 30 days", future: true },
  { value: "next-60", label: "Next 60 days", future: true },
  { value: "next-90", label: "Next 90 days", future: true },
  { value: "this-month", label: "This month", future: false },
  { value: "last-month", label: "Last month", future: false },
  { value: "this-quarter", label: "This quarter", future: false },
  { value: "this-year", label: "This year", future: false },
  { value: "custom", label: "Custom range", future: false },
];

function iso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Resolve a period option into a concrete date range. */
export function resolvePeriod(
  period: DashboardPeriod,
  // `| undefined` is explicit because callers pass values read straight off
  // optional prefs fields (exactOptionalPropertyTypes is on).
  custom?: { from?: string | undefined; to?: string | undefined },
): PeriodRange {
  const now = new Date();
  const today = todayISO();
  const make = (from: string, to: string, label: string, future: boolean): PeriodRange => ({
    from,
    to,
    label,
    future,
    days: Math.max(1, daysBetween(from, to) + 1),
  });

  switch (period) {
    case "next-7":
      return make(today, addDays(today, 6), "Next 7 days", true);
    case "next-14":
      return make(today, addDays(today, 13), "Next 14 days", true);
    case "next-30":
      return make(today, addDays(today, 29), "Next 30 days", true);
    case "next-60":
      return make(today, addDays(today, 59), "Next 60 days", true);
    case "next-90":
      return make(today, addDays(today, 89), "Next 90 days", true);
    case "this-week": {
      const dow = now.getDay();
      const start = new Date(now);
      start.setDate(now.getDate() - dow);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return make(iso(start), iso(end), "This week", false);
    }
    case "last-month": {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return make(iso(start), iso(end), "Last month", false);
    }
    case "this-quarter": {
      const q = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), q * 3, 1);
      const end = new Date(now.getFullYear(), q * 3 + 3, 0);
      return make(iso(start), iso(end), "This quarter", false);
    }
    case "this-year": {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      return make(iso(start), iso(end), "This year", false);
    }
    case "custom": {
      const from = custom?.from || today;
      const to = custom?.to || today;
      const lo = from < to ? from : to;
      const hi = from < to ? to : from;
      // Label with the actual dates so cards read "Sep 1 – Nov 30" rather than
      // an opaque "Custom range".
      return make(lo, hi, `${shortDate(lo)} – ${shortDate(hi)}`, hi >= today);
    }
    case "this-month":
    default: {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return make(iso(start), iso(end), "This month", false);
    }
  }
}

/** The equally-sized range immediately before `range` — used for the
 *  period-over-period comparison on each card. */
export function previousPeriod(range: PeriodRange): PeriodRange {
  const to = addDays(range.from, -1);
  const from = addDays(to, -(range.days - 1));
  return { from, to, label: "Previous period", future: false, days: range.days };
}

/** The full calendar month `month` (0-based) of `year`, as a reporting range.
 *  Used by the monthly trend charts so each bar covers exactly one month. */
export function monthRange(year: number, month: number): PeriodRange {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const from = iso(start);
  const to = iso(end);
  return {
    from,
    to,
    label: monthLabel(year, month),
    future: to >= todayISO(),
    days: end.getDate(),
  };
}

export interface FlowTotals {
  income: number;
  expenses: number; // net of refunds
  net: number;
  savingsRate: number; // percent
  count: number;
}

const INCOME_TYPES = new Set(["income"]);
const EXPENSE_TYPES = new Set(["expense", "bill", "debt-payment", "savings", "tax"]);

/**
 * Income and expense totals for a date range, derived from the ledger.
 *
 * Only money that has actually moved counts: a row must be settled AND dated on
 * or before `asOf` (today by default). A future-dated settled row is scheduled,
 * not spent — the ledger's running balance excludes it, so counting it here made
 * the dashboard's Total Expenses disagree with the ledger's month-to-date figure
 * for the same month.
 *
 * Pass `pending: true` to total the rows that have NOT moved yet instead — the
 * projected flows a future reporting window is really asking about — and
 * `asOf: null` to lift the today cap.
 */
export function flowTotals(
  state: FinanceState,
  range: PeriodRange,
  opts: { asOf?: string | null; pending?: boolean } = {},
): FlowTotals {
  const asOf = opts.asOf === undefined ? todayISO() : opts.asOf;
  const wantPending = opts.pending ?? false;
  // Actual mode stops at today; projected mode keeps the window's own end.
  const to = !wantPending && asOf && asOf < range.to ? asOf : range.to;
  const entries = buildLedger(state);
  let income = 0;
  let expenses = 0;
  let refunds = 0;
  let count = 0;
  for (const e of entries) {
    if (e.date < range.from || e.date > to) continue;
    if (e.type === "opening" || e.type === "adjustment") continue;
    if (e.type === "transfer-in" || e.type === "transfer-out") continue;
    // "Actual" = settled AND dated on or before the as-of date. Everything else
    // in the window is still scheduled, which is what projected mode totals.
    const isActual = e.settled !== false && (!asOf || e.date <= asOf);
    if (wantPending ? isActual : !isActual) continue;
    if (INCOME_TYPES.has(e.type)) {
      income += e.amount;
      count++;
    } else if (EXPENSE_TYPES.has(e.type)) {
      expenses += e.amount;
      count++;
    } else if (e.type === "refund") {
      refunds += e.amount;
      count++;
    }
  }
  const netExpenses = Math.max(0, expenses - refunds);
  const net = income - netExpenses;
  return {
    income,
    expenses: netExpenses,
    net,
    savingsRate: income > 0 ? (net / income) * 100 : 0,
    count,
  };
}

export interface MonthFlow {
  income: number;
  expenses: number; // net of refunds
  net: number;
}

/**
 * Income and net expenses per calendar month (`YYYY-MM`), from ONE ledger pass.
 *
 * The dashboard's trend chart and the reports page used to sum `state.expenses`
 * directly, which counts every bill's linked expense record — including bills
 * that have NOT been paid yet — and omits debt payments, savings contributions,
 * tax payments and refunds. That made the trend bars disagree with the Total
 * Income / Total Expenses cards computed from the ledger. Bucketing the same
 * ledger rows by month keeps every monthly figure on one definition.
 */
export function flowTotalsByMonth(
  state: FinanceState,
  opts: { asOf?: string | null } = {},
): Map<string, MonthFlow> {
  // Same "money that has actually moved" rule as `flowTotals`: a future-dated
  // settled row is scheduled, not spent, so it must not land in a month bucket
  // the ledger's running balance does not include yet.
  const asOf = opts.asOf === undefined ? todayISO() : opts.asOf;
  const entries = buildLedger(state);
  const raw = new Map<string, { income: number; expenses: number; refunds: number }>();
  for (const e of entries) {
    if (e.type === "opening" || e.type === "adjustment") continue;
    if (e.type === "transfer-in" || e.type === "transfer-out") continue;
    if (e.settled === false) continue;
    if (asOf && e.date > asOf) continue;
    const key = e.date.slice(0, 7);
    const cur = raw.get(key) ?? { income: 0, expenses: 0, refunds: 0 };
    if (INCOME_TYPES.has(e.type)) cur.income += e.amount;
    else if (EXPENSE_TYPES.has(e.type)) cur.expenses += e.amount;
    else if (e.type === "refund") cur.refunds += e.amount;
    raw.set(key, cur);
  }
  const out = new Map<string, MonthFlow>();
  for (const [key, v] of raw) {
    const expenses = Math.max(0, v.expenses - v.refunds);
    out.set(key, { income: v.income, expenses, net: v.income - expenses });
  }
  return out;
}

export interface CategorySpend {
  categoryId: string;
  name: string;
  amount: number;
}

/** Display names for the non-category spending buckets the ledger produces. */
const SPEND_BUCKET_LABELS: Record<string, string> = {
  "debt-payment": "Debt payments",
  savings: "Savings contributions",
  tax: "Tax payments",
  uncategorized: "Uncategorized",
};

/** The category a ledger row belongs to, read back from its source record so
 *  the id survives the name-based `category` field the ledger carries. */
function categoryIdForEntry(
  e: LedgerEntry,
  expenseCat: Map<string, string>,
  billCat: Map<string, string>,
  refundCat: Map<string, string>,
): string {
  switch (e.type) {
    case "expense":
      return expenseCat.get(e.refId) || "uncategorized";
    case "bill":
      return billCat.get(e.refId) || "uncategorized";
    case "refund":
      return refundCat.get(e.refId) || "uncategorized";
    case "debt-payment":
    case "savings":
    case "tax":
      return e.type;
    default:
      return "uncategorized";
  }
}

/**
 * Category spending across an arbitrary reporting range (inclusive ISO dates).
 *
 * Derived from the SAME ledger rows as `flowTotals`, so the breakdown always
 * adds up to the period's Total Expenses card. It used to sum `state.expenses`,
 * which counted every bill's linked expense record — including bills that have
 * not been paid yet — while omitting debt payments, savings contributions, tax
 * payments and refunds. The donut and the total therefore told different
 * stories about the same month.
 *
 * Refunds are netted against the category they belong to; any excess spills
 * onto the largest remaining bucket so the total still matches exactly.
 */
export function spendingByCategoryRange(
  state: FinanceState,
  range: PeriodRange,
  opts: { asOf?: string | null } = {},
): CategorySpend[] {
  // Capped at today for the same reason as `flowTotals`: the donut has to add
  // up to the Total Expenses card, which only counts money that has moved.
  const asOf = opts.asOf === undefined ? todayISO() : opts.asOf;
  const to = asOf && asOf < range.to ? asOf : range.to;
  const expenseCat = new Map(state.expenses.map((x) => [x.id, x.categoryId ?? ""]));
  const billCat = new Map(state.bills.map((b) => [b.id, b.categoryId ?? ""]));
  const refundCat = new Map(state.refunds.map((r) => [r.id, r.categoryId ?? ""]));

  const buckets = new Map<string, number>();
  const refunds: { categoryId: string; amount: number }[] = [];

  for (const e of buildLedger(state)) {
    if (e.date < range.from || e.date > to) continue;
    if (e.type === "opening" || e.type === "adjustment") continue;
    if (e.type === "transfer-in" || e.type === "transfer-out") continue;
    if (e.settled === false) continue;
    const categoryId = categoryIdForEntry(e, expenseCat, billCat, refundCat);
    if (EXPENSE_TYPES.has(e.type)) {
      buckets.set(categoryId, (buckets.get(categoryId) ?? 0) + e.amount);
    } else if (e.type === "refund") {
      refunds.push({ categoryId, amount: e.amount });
    }
  }

  for (const r of refunds) {
    let left = r.amount;
    const own = buckets.get(r.categoryId) ?? 0;
    const applied = Math.min(left, own);
    if (applied > 0) {
      buckets.set(r.categoryId, own - applied);
      left -= applied;
    }
    while (left > 0) {
      let topId: string | null = null;
      let top = 0;
      for (const [id, amt] of buckets) {
        if (amt > top) {
          top = amt;
          topId = id;
        }
      }
      if (!topId) break;
      const take = Math.min(left, top);
      buckets.set(topId, top - take);
      left -= take;
    }
  }

  return [...buckets.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      name:
        state.categories.find((c) => c.id === categoryId)?.name ??
        SPEND_BUCKET_LABELS[categoryId] ??
        "Other",
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface ObligationsSummary {
  due7: number;
  due30: number;
  overdue: number;
  overdueCount: number;
  expectedIncome: number;
  expectedIncomeCount: number;
  debtPayments: number;
  beforeNextIncome: number;
  total: number;
  bills: Bill[];
}

/** Upcoming financial obligations, for the dashboard obligations widget. */
export function obligationsSummary(state: FinanceState): ObligationsSummary {
  const today = todayISO();
  let due7 = 0;
  let due30 = 0;
  let overdue = 0;
  let overdueCount = 0;
  const bills: Bill[] = [];

  for (const b of state.bills) {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") continue;
    bills.push(b);
    const diff = daysBetween(today, b.dueDate);
    if (diff < 0) {
      overdue += b.amountDue;
      overdueCount++;
      due7 += b.amountDue;
      due30 += b.amountDue;
    } else {
      if (diff <= 7) due7 += b.amountDue;
      if (diff <= 30) due30 += b.amountDue;
    }
  }

  let expectedIncome = 0;
  let expectedIncomeCount = 0;
  let nextIncomeDate: string | null = null;
  for (const i of state.income) {
    if (i.status !== "expected" && i.status !== "overdue") continue;
    expectedIncome += i.grossAmount - i.taxesWithheld - i.otherDeductions;
    expectedIncomeCount++;
    if (!nextIncomeDate || i.expectedDate < nextIncomeDate) nextIncomeDate = i.expectedDate;
  }

  let debtPayments = 0;
  for (const d of state.debts) {
    if (d.currentBalance <= 0) continue;
    debtPayments += d.minimumPayment;
  }

  // Bills that must clear before the next expected paycheck arrives.
  let beforeNextIncome = 0;
  if (nextIncomeDate) {
    for (const b of bills) {
      if (b.dueDate <= nextIncomeDate) beforeNextIncome += b.amountDue;
    }
  }

  return {
    due7,
    due30,
    overdue,
    overdueCount,
    expectedIncome,
    expectedIncomeCount,
    debtPayments,
    beforeNextIncome,
    total: due30 + debtPayments,
    bills,
  };
}
