import { useMemo } from "react";
import type { FinanceState } from "./types";
import { cashFlowForecast } from "./selectors";
import { shortDate } from "./money";

export interface ForecastPoint {
  label: string;
  balance: number;
}

/**
 * 30-day cash balance projection for the dashboard chart.
 *
 * `cashFlowForecast` already starts from the shared dashboard cash figure, so
 * the chart needs no rebasing. It used to shift the whole series so that day
 * zero equalled the running balance — which meant today's pending outflows
 * were added back into every later point, so the chart sat higher than the
 * forecast engine and disagreed with the "Projected low" figure printed
 * directly beneath it.
 */
export function useDashboardForecast(state: FinanceState): ForecastPoint[] {
  return useMemo(() => {
    const f = cashFlowForecast(state, 30);
    if (!f.length) return [{ label: "Today", balance: 0 }];
    const step = Math.max(1, Math.floor(f.length / 8));
    return f
      .filter((_, i) => i % step === 0 || i === f.length - 1)
      .map((d) => ({ label: shortDate(d.date).slice(0, 6), balance: d.balance }));
  }, [state]);
}
