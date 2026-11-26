import { useMemo } from "react";
import type { FinanceState } from "./types";
import { cashFlowForecast } from "./selectors";
import { shortDate } from "./money";
import { dashboardCash } from "./dashboard-cash";

export interface ForecastPoint {
  label: string;
  balance: number;
}

/**
 * 30-day cash balance projection for the dashboard chart, rebased onto the
 * shared dashboard cash figure so the chart's starting point always matches
 * the Available Cash card.
 */
export function useDashboardForecast(state: FinanceState): ForecastPoint[] {
  const cash = useMemo(() => dashboardCash(state), [state]);
  return useMemo(() => {
    const f = cashFlowForecast(state, 30);
    if (!f.length) return [{ label: "Today", balance: cash }];
    const shift = cash - (f[0]?.balance ?? cash);
    const step = Math.max(1, Math.floor(f.length / 8));
    return f
      .filter((_, i) => i % step === 0 || i === f.length - 1)
      .map((d) => ({ label: shortDate(d.date).slice(0, 6), balance: d.balance + shift }));
  }, [state, cash]);
}
