import type { FinanceState } from "./types";

/**
 * Liquid cash only: checking + savings + cash (not investments/retirement).
 *
 * This lives in its own module rather than in `selectors.ts` so that
 * `dashboard-cash.ts` can read it without importing `selectors.ts` — which now
 * imports the forecast engine, and the forecast engine imports
 * `dashboard-cash.ts`. Keeping the primitive here breaks that cycle.
 */
export function availableCash(state: FinanceState): number {
  return state.accounts
    .filter((a) => a.active && ["checking", "savings", "cash"].includes(a.type))
    .reduce((s, a) => s + a.currentBalance, 0);
}
