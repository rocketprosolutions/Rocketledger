// Cash-flow forecast selectors.
//
// Both functions delegate to the shared forecast engine in `forecast-metrics.ts`
// — the same one behind Safe-to-Spend, the dashboard command center and the
// affordability simulator — instead of replaying their own event list.
//
// The old local replay started from the raw sum of account balances and pushed
// a bill's next due date *plus* its own monthly recurrences, so it could
// disagree with the ledger (a positive ledger balance showing a negative
// projection) and double-count bills that also had a linked expense.

import type { FinanceState } from "./types";
import { safeToSpend } from "./forecast-metrics";

export interface ForecastDay {
  date: string;
  inflow: number;
  outflow: number;
  balance: number;
}

/** Day-by-day projected balance across every account, starting from the same
 *  running balance the ledger and the dashboard cards use. */
export function cashFlowForecast(state: FinanceState, days: number): ForecastDay[] {
  const { series } = safeToSpend(state, { allAccounts: true, horizonDays: days });
  return series.map((p) => ({
    date: p.date,
    inflow: p.inflow,
    outflow: p.outflow,
    balance: p.baseline,
  }));
}

export function lowestProjectedCash(
  state: FinanceState,
  days: number,
): { amount: number; date: string | null } {
  const { lowest, lowestDate } = safeToSpend(state, { allAccounts: true, horizonDays: days });
  return { amount: lowest, date: lowestDate };
}
