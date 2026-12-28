import { describe, expect, it } from "vitest";
import { demoState } from "../src/lib/finance/demo-state";
import { netWorth, totalAssets } from "../src/lib/finance/selectors";
import { availableCash } from "../src/lib/finance/cash";
import { totalSavings } from "../src/lib/finance/savings";
import { flowTotals, resolvePeriod } from "../src/lib/finance/dashboard-metrics";
import { netPendingMovement, safeToSpend } from "../src/lib/finance/forecast-metrics";

/**
 * The dashboard cards must agree with the ledger. These assert the shared
 * definitions rather than any particular number, so they hold for any data set.
 */

/** Every account's stored currentBalance wiped — only the ledger has money. */
function ledgerOnly() {
  const state = demoState();
  return { ...state, accounts: state.accounts.map((a) => ({ ...a, currentBalance: 0 })) };
}

describe("dashboard net worth reads the ledger, not the stored account balance", () => {
  it("is unchanged when every stored currentBalance is zero", () => {
    const state = demoState();
    expect(netWorth(ledgerOnly())).toBe(netWorth(state));
    expect(totalAssets(ledgerOnly())).toBe(totalAssets(state));
  });

  it("still reports the real cash position when stored balances are zero", () => {
    const state = demoState();
    expect(availableCash(ledgerOnly())).toBe(availableCash(state));
    expect(totalSavings(ledgerOnly())).toBe(totalSavings(state));
  });
});

describe("dashboard forecast cards agree with each other", () => {
  it("starts the projection from the same running balance the ledger shows", () => {
    const state = demoState();
    const pending = netPendingMovement(state, { allAccounts: true, horizonDays: 30 });
    const safe = safeToSpend(state, { allAccounts: true, horizonDays: 30 });
    expect(safe.starting).toBe(pending.running);
    expect(pending.projected).toBe(pending.running + pending.inflow - pending.outflow);
  });

  it("never reports a lowest balance above the starting balance it began from", () => {
    const state = demoState();
    const safe = safeToSpend(state, { allAccounts: true, horizonDays: 30 });
    expect(safe.lowest).toBeLessThanOrEqual(safe.starting);
  });
});

describe("dashboard flow totals use the ledger's income/expense definition", () => {
  it("nets to income minus expenses and never reports negative expenses", () => {
    const state = demoState();
    const flows = flowTotals(state, resolvePeriod("this-year"));
    expect(flows.expenses).toBeGreaterThanOrEqual(0);
    expect(flows.net).toBe(flows.income - flows.expenses);
  });

  it("excludes transfers between your own accounts from income and expenses", () => {
    const state = demoState();
    const base = flowTotals(state, resolvePeriod("this-year"));
    const withTransfer = {
      ...state,
      transfers: [
        ...state.transfers,
        {
          id: "test-transfer",
          fromAccountId: state.accounts[0]!.id,
          toAccountId: state.accounts[1]?.id ?? state.accounts[0]!.id,
          amount: 50_000,
          date: resolvePeriod("this-year").from,
          note: "internal move",
          createdAt: new Date().toISOString(),
        } as (typeof state.transfers)[number],
      ],
    };
    const after = flowTotals(withTransfer, resolvePeriod("this-year"));
    expect(after.income).toBe(base.income);
    expect(after.expenses).toBe(base.expenses);
  });
});
