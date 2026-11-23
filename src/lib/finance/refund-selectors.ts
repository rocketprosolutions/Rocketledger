// Refund-aware spending selectors. Refunds/reversals net against the spending
// they reverse so reports and budgets reflect net outflow. Kept in a focused
// module because the main selectors file is large.

import type { FinanceState } from "./types";
import { isSameMonth } from "./money";

/** Total refunds recorded in a month (optionally for one category). */
export function monthRefunds(
  state: FinanceState,
  year: number,
  month: number,
  categoryId?: string,
): number {
  return state.refunds
    .filter(
      (r) =>
        isSameMonth(r.date, year, month) &&
        (categoryId ? r.categoryId === categoryId : !!r.categoryId),
    )
    .reduce((s, r) => s + r.amount, 0);
}

/** Net month expenses after subtracting category-linked refunds. */
export function netMonthExpenses(state: FinanceState, year: number, month: number): number {
  const spent = state.expenses
    .filter((e) => isSameMonth(e.date, year, month))
    .reduce((s, e) => s + e.amount, 0);
  return Math.max(0, spent - monthRefunds(state, year, month));
}

/** Spending by category with refunds netted against their linked category. */
export function netExpensesByCategory(
  state: FinanceState,
  year: number,
  month: number,
): { categoryId: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const e of state.expenses) {
    if (!isSameMonth(e.date, year, month)) continue;
    map.set(e.categoryId, (map.get(e.categoryId) || 0) + e.amount);
  }
  for (const r of state.refunds) {
    if (!isSameMonth(r.date, year, month) || !r.categoryId) continue;
    map.set(r.categoryId, Math.max(0, (map.get(r.categoryId) || 0) - r.amount));
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
}
