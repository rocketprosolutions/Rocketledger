// Income forecasting scenarios — Conservative / Expected / Optimistic.
// Computed from real received-income history (p25 / median / p75 of the
// lookback window), with the current month's expected income anchoring the
// "Expected" scenario. These are planning estimates, not guarantees.

import type { FinanceState } from "./types";
import { monthIncome, currentYearMonth } from "./selectors";

export interface IncomeScenarios {
  conservative: number;
  expected: number;
  optimistic: number;
  basis: number[]; // monthly received amounts used (for transparency)
}

export function incomeScenarios(state: FinanceState, lookbackMonths = 12): IncomeScenarios {
  const { year, month } = currentYearMonth();

  const monthly: number[] = [];
  for (let i = 1; i <= lookbackMonths; i++) {
    const d = new Date(year, month - i, 1);
    const inc = monthIncome(state, d.getFullYear(), d.getMonth()).received;
    if (inc > 0) monthly.push(inc);
  }
  monthly.sort((a, b) => a - b);

  const at = (p: number): number =>
    monthly.length === 0
      ? 0
      : (monthly[Math.min(monthly.length - 1, Math.floor((p / 100) * monthly.length))] ?? 0);

  const p25 = at(25);
  const p75 = at(75);
  const median: number = monthly.length === 0 ? 0 : (monthly[Math.floor(monthly.length / 2)] ?? 0);

  const currentExpected = monthIncome(state, year, month).expected;
  const expected: number = currentExpected > 0 ? Math.max(currentExpected, median) : median;

  return { conservative: p25, expected, optimistic: p75, basis: monthly };
}
