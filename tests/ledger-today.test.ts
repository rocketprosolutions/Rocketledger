// Acceptance tests for the ledger's "Where you are today" position.
//
// The panel must split the ledger at today using the same entries the table
// renders, so it can never disagree with the rows below it:
//   - balance today counts only money that has actually moved
//   - pending rows dated today are reported separately, not folded into it
//   - rows that slipped past their date are overdue, not "upcoming"
//   - the upcoming window is inclusive of its last day and nothing beyond
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { todayPosition } from "../src/lib/finance/ledger-today";
import { addDays, todayISO } from "../src/lib/finance/money";
import { DEFAULT_CATEGORIES, DEFAULT_PREFS } from "../src/lib/finance/hydrate";
import type { Account, Bill, FinanceState, IncomeRecord } from "../src/lib/finance/types";

const TODAY = todayISO();
const ago = (n: number) => addDays(TODAY, -n);
const ahead = (n: number) => addDays(TODAY, n);

function account(balance: number, asOf: string): Account {
  return {
    id: "acct-checking",
    name: "Checking",
    institution: "",
    type: "checking",
    openingBalance: balance,
    currentBalance: balance,
    balanceAsOf: asOf,
    includeInNetWorth: true,
    active: true,
    createdAt: `${asOf}T00:00:00.000Z`,
    updatedAt: `${asOf}T00:00:00.000Z`,
  };
}

function income(over: Partial<IncomeRecord>): IncomeRecord {
  return {
    id: "inc",
    source: "Paycheck",
    category: "Salary",
    grossAmount: 0,
    taxesWithheld: 0,
    otherDeductions: 0,
    expectedDate: TODAY,
    actualDate: null,
    frequency: "one-time",
    accountId: "acct-checking",
    status: "expected",
    notes: "",
    createdAt: `${TODAY}T00:00:00.000Z`,
    updatedAt: `${TODAY}T00:00:00.000Z`,
    ...over,
  };
}

function bill(over: Partial<Bill>): Bill {
  return {
    id: "bill",
    name: "Bill",
    payee: "",
    amountDue: 0,
    dueDate: TODAY,
    frequency: "one-time",
    categoryId: null,
    accountId: "acct-checking",
    autopay: false,
    minimumPayment: 0,
    status: "upcoming",
    paidDate: null,
    reminderDays: 3,
    notes: "",
    createdAt: `${TODAY}T00:00:00.000Z`,
    updatedAt: `${TODAY}T00:00:00.000Z`,
    ...over,
  };
}

function state(over: Partial<FinanceState>): FinanceState {
  return {
    accounts: [],
    income: [],
    expenses: [],
    categories: DEFAULT_CATEGORIES,
    budgets: [],
    bills: [],
    billPayments: [],
    debts: [],
    debtPayments: [],
    goals: [],
    savingsContributions: [],
    taxPayments: [],
    transfers: [],
    refunds: [],
    preferences: DEFAULT_PREFS,
    demoMode: false,
    ...over,
  };
}

/** $1,000 opening, $500 received today, $200 expected today, and three bills. */
function scenario(): FinanceState {
  return state({
    accounts: [account(100_000, ago(30))],
    income: [
      income({
        id: "inc-received",
        grossAmount: 50_000,
        status: "received",
        actualDate: TODAY,
      }),
      income({ id: "inc-expected", grossAmount: 20_000, expectedDate: TODAY }),
    ],
    bills: [
      bill({ id: "bill-today", name: "Electric", amountDue: 10_000, dueDate: TODAY }),
      bill({ id: "bill-overdue", name: "Water", amountDue: 5_000, dueDate: ago(3) }),
      bill({ id: "bill-soon", name: "Internet", amountDue: 7_000, dueDate: ahead(3) }),
      bill({ id: "bill-later", name: "Insurance", amountDue: 9_000, dueDate: ahead(8) }),
    ],
  });
}

test("balance today counts only money that has actually moved", () => {
  const pos = todayPosition(scenario(), 7, TODAY);
  // $1,000 opening + $500 received. The $200 expected income and the unpaid
  // bills dated today have not moved cash, so they must not be in this figure.
  expect(pos.balanceToday).toBe(150_000);
});

test("pending rows dated today are reported separately from cleared money", () => {
  const pos = todayPosition(scenario(), 7, TODAY);
  expect(pos.clearedTodayCount).toBe(1);
  expect(pos.clearedTodayNet).toBe(50_000);
  expect(pos.pendingToday.map((e) => e.id).sort()).toEqual(["bill-bill-today", "income-inc-expected"]);
  // +$200 expected income − $100 bill due today
  expect(pos.pendingTodayNet).toBe(10_000);
});

test("balance if cleared includes everything due up to and including today", () => {
  const pos = todayPosition(scenario(), 7, TODAY);
  // $1,500 + $100 pending today − $50 overdue
  expect(pos.balanceIfCleared).toBe(155_000);
});

test("rows that slipped past their date are overdue, not upcoming", () => {
  const pos = todayPosition(scenario(), 7, TODAY);
  expect(pos.overdue.map((e) => e.id)).toEqual(["bill-bill-overdue"]);
  expect(pos.overdueNet).toBe(-5_000);
});

test("the upcoming window is inclusive of its last day and nothing beyond", () => {
  const pos = todayPosition(scenario(), 7, TODAY);
  expect(pos.upcoming.map((e) => e.id)).toEqual(["bill-bill-soon"]);
  expect(pos.upcomingNet).toBe(-7_000);
  expect(pos.windowEnd).toBe(ahead(7));
  // $1,550 cleared-if-due, then the $70 bill inside the window
  expect(pos.projectedAtWindowEnd).toBe(148_000);
});

test("a wider window pulls in later scheduled rows", () => {
  const pos = todayPosition(scenario(), 14, TODAY);
  expect(pos.upcoming.map((e) => e.id).sort()).toEqual(["bill-bill-later", "bill-bill-soon"]);
  expect(pos.upcomingNet).toBe(-16_000);
});

test("month-to-date flow excludes transfers, which net to zero", () => {
  const base = scenario();
  const withTransfer: FinanceState = {
    ...base,
    transfers: [
      {
        id: "t1",
        fromAccountId: "acct-checking",
        toAccountId: "acct-savings",
        amount: 25_000,
        date: TODAY,
        notes: "",
        createdAt: `${TODAY}T00:00:00.000Z`,
      },
    ],
  };
  const pos = todayPosition(withTransfer, 7, TODAY);
  expect(pos.monthIn).toBe(50_000);
  expect(pos.monthOut).toBe(0);
  // The transfer legs still move the running balance, so the balance is intact.
  expect(pos.balanceToday).toBe(150_000);
});

test("an empty ledger reports no data", () => {
  const pos = todayPosition(state({}), 7, TODAY);
  expect(pos.hasData).toBe(false);
  expect(pos.balanceToday).toBe(0);
  expect(pos.pendingToday).toEqual([]);
});
