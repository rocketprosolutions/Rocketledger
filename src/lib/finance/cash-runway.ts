// Cash runway — how long available cash covers essential monthly expenses
// if income stops today. Derived from real stored data (liquid cash and
// essential monthly expenses), so it updates whenever accounts or expenses
// change.

import type { FinanceState } from "./types";
import { essentialMonthlyExpenses } from "./selectors";
import { dashboardCash } from "./dashboard-cash";

/**
 * Days of cash runway. Returns whole days of coverage (rounded down).
 * Returns Infinity when there are no essential expenses to cover, and 0
 * when available cash is zero or negative.
 */
export function cashRunwayDays(state: FinanceState): number {
  const cash = dashboardCash(state);
  if (cash <= 0) return 0;
  const essential = essentialMonthlyExpenses(state);
  if (essential <= 0) return Infinity;
  const dailyBurn = essential / 30;
  return Math.floor(cash / dailyBurn);
}

/** Human-readable runway label, e.g. "12 days", "4.2 months", "Indefinite". */
export function cashRunwayLabel(state: FinanceState): string {
  const days = cashRunwayDays(state);
  if (days === Infinity) return "Indefinite";
  if (days <= 0) return "0 days";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"}`;
  const months = days / 30;
  if (months < 12) return `${months.toFixed(1)} months`;
  const years = months / 12;
  return `${years.toFixed(1)} years`;
}
