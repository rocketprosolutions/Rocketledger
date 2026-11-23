// Per-category spending alert limits. A user can set a monthly spending cap on
// any category (independent of the monthly budget). When actual spending in the
// current month crosses the cap, an alert fires in the notification bell and
// the insights engine. Limits are stored on FinanceState keyed by categoryId.

import type { FinanceState } from "./types";
import { currentYearMonth, expensesByCategory } from "./selectors";

export interface SpendingAlertLimit {
  categoryId: string;
  limit: number; // cents per month
}

export function getSpendingAlerts(state: FinanceState): SpendingAlertLimit[] {
  return state.spendingAlerts ?? [];
}

export function setSpendingAlert(
  state: FinanceState,
  categoryId: string,
  limit: number,
): FinanceState {
  const alerts = (state.spendingAlerts ?? []).filter((a) => a.categoryId !== categoryId);
  if (limit > 0) alerts.push({ categoryId, limit });
  return { ...state, spendingAlerts: alerts };
}

export function removeSpendingAlert(state: FinanceState, categoryId: string): FinanceState {
  return {
    ...state,
    spendingAlerts: (state.spendingAlerts ?? []).filter((a) => a.categoryId !== categoryId),
  };
}

export interface BreachedAlert {
  categoryId: string;
  categoryName: string;
  spent: number;
  limit: number;
  over: number; // cents over (0 if under)
  pct: number; // utilization %
}

/** Returns categories whose current-month spending crosses a configured alert limit. */
export function breachedSpendingAlerts(state: FinanceState): BreachedAlert[] {
  const { year, month } = currentYearMonth();
  const byCat = expensesByCategory(state, year, month);
  const spentMap = new Map(byCat.map((c) => [c.categoryId, c.amount]));
  const out: BreachedAlert[] = [];
  for (const a of state.spendingAlerts ?? []) {
    const spent = spentMap.get(a.categoryId) ?? 0;
    if (a.limit <= 0) continue;
    const pct = (spent / a.limit) * 100;
    if (pct >= 80) {
      const cat = state.categories.find((c) => c.id === a.categoryId);
      out.push({
        categoryId: a.categoryId,
        categoryName: cat?.name ?? a.categoryId,
        spent,
        limit: a.limit,
        over: Math.max(0, spent - a.limit),
        pct,
      });
    }
  }
  return out.sort((a, b) => b.pct - a.pct);
}
