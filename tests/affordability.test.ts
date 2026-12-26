// Acceptance tests for the "Can I Afford It?" engine and the dashboard flow
// metrics. These live outside src/ so the app build never typechecks them; run
// with: bun test tests/
//
// Each test asserts a concrete rule from the product spec (a purchase that dips
// negative mid-window is not recommended, a purchase below the reserve is
// caution, expected income is excluded from the conservative forecast, account
// isolation, transfers never inflate income/expenses, and simulations never
// mutate real records).

import { expect, test } from "bun:test";
import { emptyState } from "../src/lib/finance/hydrate";
import { simulatePurchase } from "../src/lib/finance/affordability";
import { safeToSpend } from "../src/lib/finance/forecast-metrics";
import { flowTotals, resolvePeriod } from "../src/lib/finance/dashboard-metrics";
import { addDays, todayISO } from "../src/lib/finance/money";
import type {
  Account,
  Bill,
  Expense,
  FinanceState,
  IncomeRecord,
  Transfer,
} from "../src/lib/finance/types";

const TODAY = todayISO();

function acct(
  id: string,
  type: Account["type"],
  balance: number,
  over: Partial<Account> = {},
): Account {
  return {
    id,
    name: id,
    institution: "",
    type,
    openingBalance: balance,
    currentBalance: balance,
    balanceAsOf: TODAY,
    includeInNetWorth: true,
    active: true,
    createdAt: TODAY,
    updatedAt: TODAY,
    ...over,
  };
}

function bill(id: string, amountDue: number, dueDate: string, accountId: string | null): Bill {
  return {
    id,
    name: id,
    payee: id,
    amountDue,
    dueDate,
    frequency: "one-time",
    categoryId: null,
    accountId,
    autopay: false,
    minimumPayment: 0,
    status: "upcoming",
    reminderDays: 3,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function income(
  id: string,
  grossAmount: number,
  expectedDate: string,
  accountId: string | null,
  status: IncomeRecord["status"] = "expected",
): IncomeRecord {
  return {
    id,
    source: id,
    category: "Paycheck",
    grossAmount,
    taxesWithheld: 0,
    otherDeductions: 0,
    expectedDate,
    actualDate: status === "received" ? expectedDate : null,
    frequency: "one-time",
    accountId,
    status,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function expense(id: string, amount: number, date: string, accountId: string | null): Expense {
  return {
    id,
    name: id,
    amount,
    date,
    merchant: "",
    categoryId: "cat-groceries",
    subcategory: "",
    accountId,
    paymentMethod: "other",
    recurring: false,
    essential: false,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function transfer(
  id: string,
  from: string,
  to: string,
  amount: number,
  date: string,
): Transfer {
  return { id, fromAccountId: from, toAccountId: to, amount, date, notes: "", createdAt: TODAY };
}

function base(over: Partial<FinanceState>): FinanceState {
  return { ...emptyState(), ...over };
}

function input(over: Record<string, unknown> = {}) {
  return {
    name: "Test purchase",
    amount: 10000,
    date: TODAY,
    accountId: "chk",
    categoryId: null,
    recurring: false,
    frequency: "one-time" as const,
    minReserve: 0,
    horizonDays: 30,
    includeExpectedIncome: true,
    ...over,
  } as Parameters<typeof simulatePurchase>[1];
}

test("a purchase that dips negative mid-window is not recommended even when the ending balance is positive", () => {
  const state = base({
    accounts: [acct("chk", "checking", 100000)],
    bills: [bill("rent", 90000, addDays(TODAY, 3), "chk")],
    income: [income("pay", 90000, addDays(TODAY, 10), "chk")],
  });
  const r = simulatePurchase(state, input({ amount: 20000 }));
  expect(r.endingAfter).toBe(80000);
  expect(r.lowestAfter).toBe(-10000);
  expect(r.status).toBe("not-recommended");
});

test("a purchase that stays positive but dips below the reserve is affordable with caution", () => {
  const state = base({ accounts: [acct("chk", "checking", 100000)] });
  const r = simulatePurchase(state, input({ amount: 60000, minReserve: 50000 }));
  expect(r.lowestAfter).toBe(40000);
  expect(r.daysBelowReserve).toBeGreaterThan(0);
  expect(r.status).toBe("caution");
});

test("a purchase that only works if expected income arrives is flagged as depending on it", () => {
  const state = base({
    accounts: [acct("chk", "checking", 40000)],
    income: [income("pay", 50000, addDays(TODAY, 5), "chk")],
    bills: [bill("rent", 40000, addDays(TODAY, 8), "chk")],
  });
  const r = simulatePurchase(state, input({ amount: 10000, minReserve: 20000 }));
  expect(r.dependsOnExpectedIncome).toBe(true);
  expect(r.conservativeLowest).toBe(-10000);
  expect(r.status).toBe("caution");
});

test("the conservative forecast drops expected income entirely", () => {
  const state = base({
    accounts: [acct("chk", "checking", 40000)],
    income: [income("pay", 50000, addDays(TODAY, 5), "chk")],
  });
  const r = simulatePurchase(state, input({ amount: 1000, includeExpectedIncome: false }));
  expect(r.events.some((e) => e.kind === "income")).toBe(false);
});

test("a recurring purchase debits several dates inside the window", () => {
  const state = base({ accounts: [acct("chk", "checking", 1000000)] });
  const r = simulatePurchase(
    state,
    input({ amount: 10000, recurring: true, frequency: "monthly", horizonDays: 90 }),
  );
  const debits = r.series.filter((p) => p.purchase > 0).length;
  expect(debits).toBeGreaterThanOrEqual(3);
});

test("transfers between own accounts never inflate income or expenses", () => {
  const state = base({
    accounts: [acct("chk", "checking", 100000), acct("sav", "savings", 200000)],
    transfers: [transfer("t1", "chk", "sav", 50000, TODAY)],
    income: [income("pay", 10000, TODAY, "chk", "received")],
    expenses: [expense("groceries", 5000, TODAY, "chk")],
  });
  const flows = flowTotals(state, resolvePeriod("this-month"));
  expect(flows.income).toBe(10000);
  expect(flows.expenses).toBe(5000);
});

test("a purchase is judged against its own account, not the household's other balances", () => {
  const state = base({
    accounts: [acct("chk", "checking", 10000), acct("sav", "savings", 1000000)],
  });
  const r = simulatePurchase(state, input({ amount: 50000, accountId: "chk" }));
  expect(r.balanceAfterPurchase).toBe(-40000);
  expect(r.status).toBe("not-recommended");

  const safe = safeToSpend(state, { accountId: "chk", horizonDays: 30, minReserve: 0 });
  expect(safe.amount).toBe(10000);
});

test("simulating a purchase never mutates the finance state", () => {
  const state = base({
    accounts: [acct("chk", "checking", 100000)],
    bills: [bill("rent", 90000, addDays(TODAY, 3), "chk")],
  });
  const before = JSON.stringify(state);
  simulatePurchase(state, input({ amount: 20000 }));
  expect(JSON.stringify(state)).toBe(before);
  expect(state.expenses.length).toBe(0);
});
