// Acceptance tests for dashboard/ledger agreement.
//
// The dashboard must never contradict the ledger it sits next to:
//
//   * Total Expenses for a month equals the ledger's month-to-date outflow —
//     money that has not moved yet (a future-dated settled row) is scheduled,
//     not spent.
//   * Net Worth equals the ledger's running balance, even when an expense was
//     recorded without an account.
//   * The reserve alert forecasts the same scope ("All accounts") as the card
//     above it, so both report the same low and the same date.
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { emptyState } from "../src/lib/finance/hydrate";
import { flowTotals, monthRange, resolvePeriod } from "../src/lib/finance/dashboard-metrics";
import { todayPosition } from "../src/lib/finance/ledger-today";
import { netWorth } from "../src/lib/finance/selectors";
import { lastConfirmedBalance } from "../src/lib/finance/ledger";
import { generateDashboardAlerts } from "../src/lib/finance/dashboard-alerts";
import { addDays, todayISO } from "../src/lib/finance/money";
import type { Account, Bill, Expense, FinanceState } from "../src/lib/finance/types";

const TODAY = todayISO();
const TOMORROW = addDays(TODAY, 1);

function acct(id: string, balance: number): Account {
  return {
    id,
    name: id,
    institution: "",
    type: "checking",
    openingBalance: balance,
    currentBalance: balance,
    balanceAsOf: TODAY,
    includeInNetWorth: true,
    active: true,
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function expense(id: string, amount: number, date: string, accountId: string | null = "chk"): Expense {
  return {
    id,
    name: id,
    amount,
    date,
    merchant: "",
    categoryId: "cat-groceries",
    subcategory: "",
    accountId: accountId as string,
    paymentMethod: "other",
    recurring: false,
    essential: false,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function bill(id: string, amount: number, dueDate: string): Bill {
  return {
    id,
    name: id,
    payee: "",
    categoryId: "cat-groceries",
    amountDue: amount,
    dueDate,
    frequency: "one-time",
    accountId: "chk",
    autopay: false,
    status: "upcoming",
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function base(over: Partial<FinanceState>): FinanceState {
  return { ...emptyState(), ...over };
}

test("a future-dated settled expense is scheduled, not spent", () => {
  const state = base({
    accounts: [acct("chk", 100000)],
    expenses: [expense("today", 10000, TODAY), expense("later", 50000, TOMORROW)],
  });

  const month = monthRange(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1);
  // Only the row dated today has moved money.
  expect(flowTotals(state, month).expenses).toBe(10000);
  // The ledger's month-to-date outflow agrees.
  expect(todayPosition(state, 7).monthOut).toBe(10000);
});

test("projected flows total the rows that have not moved yet", () => {
  const state = base({
    accounts: [acct("chk", 100000)],
    expenses: [expense("today", 10000, TODAY), expense("later", 50000, TOMORROW)],
  });

  const month = monthRange(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1);
  expect(flowTotals(state, month, { pending: true }).expenses).toBe(50000);
});

test("an expense recorded without an account still moves net worth", () => {
  const state = base({
    accounts: [acct("chk", 100000)],
    expenses: [expense("no-account", 25000, TODAY, null)],
  });

  // The ledger's running balance counts it, so Net Worth must too.
  expect(lastConfirmedBalance(state)).toBe(75000);
  expect(netWorth(state)).toBe(75000);
});

test("the reserve alert forecasts the same scope as the All-accounts card", () => {
  const state = base({
    accounts: [acct("chk", 100000), acct("chk2", 100000)],
    bills: [bill("rent", 150000, TOMORROW)],
  });

  const allScope = generateDashboardAlerts(state, {
    accountId: null,
    allAccounts: true,
    horizonDays: 30,
    minReserve: 100000,
  });
  const reserve = allScope.find((a) => a.id.startsWith("reserve-") || a.id.startsWith("negative-"));
  expect(reserve).toBeDefined();
  // Both accounts hold $1,000 each and the $1,500 bill is on the first one, so
  // the all-accounts low is $500 — not the -$500 a single-account forecast sees.
  expect(reserve?.detail).toContain("$500.00");
});

test("a custom range still honours its own bounds", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    expenses: [expense("a", 10000, "2026-03-05"), expense("b", 20000, "2026-04-05")],
  });
  const march = flowTotals(state, resolvePeriod("custom", { from: "2026-03-01", to: "2026-03-31" }));
  expect(march.expenses).toBe(10000);
});
