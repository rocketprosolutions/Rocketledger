// Envelope / rollover budgeting. When a budget has `rollover: true`, the
// unused surplus (budgeted - spent, if positive) for each category carries
// forward into the next month's envelope. Deficits reduce the next envelope.
// Recursively walks prior consecutive rollover-enabled budgets.

import type { FinanceState } from "./types";
import { expensesByCategory } from "./selectors";

function monthSpentByCategory(
  state: FinanceState,
  year: number,
  month: number,
): Map<string, number> {
  return new Map(expensesByCategory(state, year, month).map((c) => [c.categoryId, c.amount]));
}

/** Rollover amount (cents) carried INTO (year, month) for a category. */
export function rolloverInto(
  state: FinanceState,
  year: number,
  month: number,
  categoryId: string,
): number {
  const py = month === 0 ? year - 1 : year;
  const pm = month === 0 ? 11 : month - 1;
  const prev = state.budgets.find((b) => b.year === py && b.month === pm);
  if (!prev || !prev.rollover) return 0;
  const line = prev.lines.find((l) => l.categoryId === categoryId);
  if (!line) return 0;
  const spentMap = monthSpentByCategory(state, py, pm);
  const spent = spentMap.get(categoryId) ?? 0;
  const surplus = line.amount - spent; // positive = under budget, negative = overspent
  const prior = rolloverInto(state, py, pm, categoryId);
  return surplus + prior;
}

export interface EnvelopeLine {
  categoryId: string;
  name: string;
  group: string;
  budgeted: number;
  rollover: number;
  envelope: number; // budgeted + rollover (the spendable amount this month)
  spent: number;
  remaining: number; // envelope - spent
  utilization: number; // spent / envelope
  over: boolean;
}

export function envelopeLines(state: FinanceState, year: number, month: number): EnvelopeLine[] {
  const budget = state.budgets.find((b) => b.year === year && b.month === month);
  if (!budget) return [];
  const spentMap = monthSpentByCategory(state, year, month);
  return budget.lines.map((l) => {
    const cat = state.categories.find((c) => c.id === l.categoryId);
    const rollover = budget.rollover ? rolloverInto(state, year, month, l.categoryId) : 0;
    const envelope = Math.max(0, l.amount + rollover);
    const spent = spentMap.get(l.categoryId) ?? 0;
    const remaining = envelope - spent;
    return {
      categoryId: l.categoryId,
      name: cat?.name || "Other",
      group: cat?.group || "Other",
      budgeted: l.amount,
      rollover,
      envelope,
      spent,
      remaining,
      utilization: envelope > 0 ? (spent / envelope) * 100 : 0,
      over: spent > envelope,
    };
  });
}

/** Total rollover carried into a month (sum across all categories). */
export function totalRolloverInto(state: FinanceState, year: number, month: number): number {
  const budget = state.budgets.find((b) => b.year === year && b.month === month);
  if (!budget || !budget.rollover) return 0;
  return budget.lines.reduce((s, l) => s + rolloverInto(state, year, month, l.categoryId), 0);
}
