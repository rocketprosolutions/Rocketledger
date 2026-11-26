import type { Bill } from "./types";
import { billStatus, isBillPaid } from "./bill-status";
import { isSameMonth } from "./money";
import type { FinanceState } from "./types";

// Per-year occurrence counts for each frequency key.
const PER_YEAR: Record<string, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
  quarterly: 4,
  annual: 1,
  "one-time": 0,
  irregular: 0,
};

export function annualizedBill(b: Bill): number {
  return Math.round(b.amountDue * (PER_YEAR[b.frequency] ?? 0));
}

// A recurring bill series is represented by many generated occurrence records
// that share name/payee/amount/frequency. Annualizing each occurrence would
// multiply the per-period amount by the yearly count AND by the number of
// generated rows, grossly inflating the total. Collapse each series to a
// single representative bill (the earliest live occurrence) before
// annualizing. One-time / irregular bills are kept individual (keyed by id).
export function billSeriesKey(b: Bill): string {
  if (b.frequency === "one-time" || b.frequency === "irregular") return `id:${b.id}`;
  return `series:${b.name}|${b.payee}|${b.amountDue}|${b.frequency}`;
}

export function uniqueBillSeries(bills: Bill[]): Bill[] {
  const map = new Map<string, Bill>();
  for (const b of bills) {
    const key = billSeriesKey(b);
    const existing = map.get(key);
    if (!existing || b.dueDate < existing.dueDate) map.set(key, b);
  }
  return [...map.values()];
}

export interface AnnualBillObligations {
  total: number; // annualized scheduled obligations
  upcoming: number; // non-paid, non-overdue amount due
  overdue: number; // overdue amount due
  paidThisYear: number; // sum of paid bill amounts this year
}

export function annualBillObligations(state: FinanceState, year: number): AnnualBillObligations {
  let upcoming = 0;
  let overdue = 0;
  let paidThisYear = 0;
  for (const b of state.bills) {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") {
      if (
        isBillPaid(b) &&
        new Date((b.paidDate ?? b.dueDate) + "T00:00:00").getFullYear() === year
      ) {
        paidThisYear += b.amountDue;
      }
      continue;
    }
    if (st === "overdue") overdue += b.amountDue;
    else upcoming += b.amountDue;
  }
  const seriesForAnnual = uniqueBillSeries(
    state.bills.filter((b) => {
      const st = billStatus(b);
      return st !== "paid" && st !== "skipped";
    }),
  );
  const total = seriesForAnnual.reduce((s, b) => s + annualizedBill(b), 0);
  return { total, upcoming, overdue, paidThisYear };
}

// Monthly bill obligations (non-paid/skipped) for a given month — used to
// combine bills with income/expenses on a per-month chart without
// double-counting paid bills (which already created an expense).
export function monthBillObligations(state: FinanceState, year: number, month: number): number {
  return state.bills
    .filter((b) => {
      const st = billStatus(b);
      if (st === "paid" || st === "skipped") return false;
      return isSameMonth(b.dueDate, year, month);
    })
    .reduce((s, b) => s + b.amountDue, 0);
}
