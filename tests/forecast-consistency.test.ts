import { describe, expect, it } from "vitest";
import { demoState } from "../src/lib/finance/demo-state";
import { cashFlowForecast, lowestProjectedCash } from "../src/lib/finance/forecast";
import { dashboardCash } from "../src/lib/finance/dashboard-cash";
import { safeToSpend } from "../src/lib/finance/forecast-metrics";
import { lastConfirmedBalance } from "../src/lib/finance/ledger";

describe("cash-flow forecast agrees with the ledger", () => {
  it("starts the projection from the ledger's running balance, not the raw account sum", () => {
    const state = demoState();
    const forecast = cashFlowForecast(state, 30);
    expect(forecast.length).toBe(30);

    const first = forecast[0]!;
    // Day 0 already carries that day's events, so back them out to recover the
    // opening balance the series was built from.
    const opening = first.balance - first.inflow + first.outflow;
    expect(opening).toBe(dashboardCash(state));
  });

  it("reports the same lowest balance as the shared forecast engine", () => {
    const state = demoState();
    const shared = safeToSpend(state, { allAccounts: true, horizonDays: 30 });
    expect(lowestProjectedCash(state, 30)).toEqual({
      amount: shared.lowest,
      date: shared.lowestDate,
    });
  });

  it("never projects a negative low when the ledger balance is positive and nothing is due", () => {
    const state = demoState();
    // Strip every forward-looking obligation and expected inflow: with nothing
    // scheduled, the projection must stay flat at the ledger balance.
    const quiet = {
      ...state,
      bills: [],
      debts: [],
      income: [],
      expenses: [],
      transfers: [],
      refunds: [],
      savingsContributions: [],
      taxPayments: [],
      goals: [],
    };
    const cash = lastConfirmedBalance(quiet) ?? dashboardCash(quiet);
    const forecast = cashFlowForecast(quiet, 30);
    for (const day of forecast) {
      expect(day.balance).toBe(cash);
    }
  });
});
