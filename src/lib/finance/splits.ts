// Split & Categorize helpers — when an expense has `splits`, its amount is
// distributed across multiple categories. These helpers compute the effective
// per-category amounts for a single expense (used by reports, budgets, donut
// charts) so a $200 Costco run can count as $120 Groceries + $60 Household +
// $20 Clothing.
import type { FinanceState, Expense } from "./types";
import { isSameMonth } from "./money";

/**
 * Per-category contribution of one expense, honoring splits.
 * Returns an array of [categoryId, amount] pairs summing to e.amount.
 */
export function expenseCategoryBreakdown(e: Expense): [string, number][] {
  if (e.splits && e.splits.length > 0) {
    return e.splits.map((s) => [s.categoryId, s.amount]);
  }
  return [[e.categoryId, e.amount]];
}

/** Effective amount of an expense in a given category (honors splits). */
export function expenseInCategory(e: Expense, categoryId: string): number {
  if (e.splits && e.splits.length > 0) {
    return e.splits
      .filter((s) => s.categoryId === categoryId)
      .reduce((sum, s) => sum + s.amount, 0);
  }
  return e.categoryId === categoryId ? e.amount : 0;
}

/**
 * Total spending per category for a month, honoring splits.
 * Drop-in replacement for selectors.expensesByCategory that respects splits.
 */
export function splitAwareByCategory(
  state: FinanceState,
  year: number,
  month: number,
): { categoryId: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const e of state.expenses) {
    if (!isSameMonth(e.date, year, month)) continue;
    for (const [catId, amt] of expenseCategoryBreakdown(e))
      map.set(catId, (map.get(catId) || 0) + amt);
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Total spending per group for a month, honoring splits.
 * Drop-in replacement for selectors.expensesByGroup that respects splits.
 */
export function splitAwareByGroup(
  state: FinanceState,
  year: number,
  month: number,
): { group: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const e of state.expenses) {
    if (!isSameMonth(e.date, year, month)) continue;
    for (const [catId, amt] of expenseCategoryBreakdown(e)) {
      const cat = state.categories.find((c) => c.id === catId);
      const group = cat?.group || "Other";
      map.set(group, (map.get(group) || 0) + amt);
    }
  }
  return [...map.entries()]
    .map(([group, amount]) => ({ group, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** Validate that splits sum to the expense amount (within 1 cent). */
export function splitsBalanced(e: Expense): boolean {
  if (!e.splits || e.splits.length === 0) return true;
  const sum = e.splits.reduce((s, x) => s + x.amount, 0);
  return Math.abs(sum - e.amount) <= 1;
}
