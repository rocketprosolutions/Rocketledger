// Acceptance tests for the ledger's inline date edits and column sorting.
//
// Two rules the ledger must keep:
//   1. Editing a row's date inline must actually move that row's record — and
//      must NOT quietly move money. A savings contribution or debt payment
//      date edit changes only the date; the goal balance, the debt balance and
//      the debited account stay exactly where they were.
//   2. Sorting by the projected column must sort by the projected balance.
//      It used to fall through to the date default, so clicking the header
//      silently did nothing.
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { updateSavingsContributionOp } from "../src/lib/finance/goal-ops";
import { updateDebtPaymentOp } from "../src/lib/finance/debt-ops";
import { sortEntries } from "../src/components/finance/LedgerViews";
import { DEFAULT_CATEGORIES, DEFAULT_PREFS } from "../src/lib/finance/hydrate";
import type {
  Account,
  Debt,
  DebtPayment,
  FinanceState,
  SavingsContribution,
  SavingsGoal,
} from "../src/lib/finance/types";
import type { LedgerEntry } from "../src/lib/finance/ledger";

const STAMP = "2026-01-01T00:00:00.000Z";

function account(balance: number): Account {
  return {
    id: "acct-checking",
    name: "Checking",
    institution: "",
    type: "checking",
    openingBalance: balance,
    currentBalance: balance,
    balanceAsOf: "2026-01-01",
    includeInNetWorth: true,
    active: true,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function goal(over: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: "goal-1",
    name: "Vacation",
    targetAmount: 200_000,
    currentAmount: 50_000,
    heldAmount: 50_000,
    targetDate: "2026-12-31",
    monthlyContribution: 10_000,
    accountId: "acct-checking",
    priority: 1,
    notes: "",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

function contribution(over: Partial<SavingsContribution> = {}): SavingsContribution {
  return {
    id: "contrib-1",
    goalId: "goal-1",
    amount: 50_000,
    date: "2026-01-05",
    createdAt: STAMP,
    ...over,
  };
}

function debt(over: Partial<Debt> = {}): Debt {
  return {
    id: "debt-1",
    creditor: "Card Co",
    nickname: "Visa",
    type: "credit-card",
    originalBalance: 500_000,
    currentBalance: 400_000,
    apr: 18.99,
    minimumPayment: 5_000,
    dueDate: "2026-01-20",
    termMonths: 36,
    frequency: "monthly",
    notes: "",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

function payment(over: Partial<DebtPayment> = {}): DebtPayment {
  return {
    id: "pay-1",
    debtId: "debt-1",
    amount: 20_000,
    principal: 19_000,
    interest: 1_000,
    date: "2026-01-10",
    createdAt: STAMP,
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

test("editing a savings contribution date moves the date and nothing else", () => {
  const before = state({
    accounts: [account(100_000)],
    goals: [goal()],
    savingsContributions: [contribution()],
  });

  const after = updateSavingsContributionOp(before, "contrib-1", { date: "2026-02-14" });

  expect(after.savingsContributions[0]?.date).toBe("2026-02-14");
  // The money did not move: goal allocation, held amount and cash are unchanged.
  expect(after.goals[0]?.currentAmount).toBe(50_000);
  expect(after.goals[0]?.heldAmount).toBe(50_000);
  expect(after.accounts[0]?.currentBalance).toBe(100_000);
  expect(after.savingsContributions[0]?.amount).toBe(50_000);
});

test("editing a debt payment date moves the date and nothing else", () => {
  const before = state({
    accounts: [account(100_000)],
    debts: [debt()],
    debtPayments: [payment()],
  });

  const after = updateDebtPaymentOp(before, "pay-1", { date: "2026-02-14" });

  expect(after.debtPayments[0]?.date).toBe("2026-02-14");
  // The payment already reduced the debt and the account; a date edit must not
  // apply that reduction a second time (or undo it).
  expect(after.debts[0]?.currentBalance).toBe(400_000);
  expect(after.accounts[0]?.currentBalance).toBe(100_000);
  expect(after.debtPayments[0]?.amount).toBe(20_000);
  expect(after.debtPayments[0]?.principal).toBe(19_000);
});

function entry(over: Partial<LedgerEntry>): LedgerEntry {
  return {
    id: "e",
    type: "expense",
    date: "2026-01-01",
    description: "Row",
    category: "Misc",
    accountId: "acct-checking",
    accountName: "Checking",
    delta: -100,
    amount: 100,
    refId: "r",
    runningBalance: null,
    ...over,
  };
}

test("sorting by the projected column sorts by projected balance", () => {
  const rows = [
    entry({ id: "a", date: "2026-01-01", projectedBalance: 900 }),
    entry({ id: "b", date: "2026-01-02", projectedBalance: 100 }),
    entry({ id: "c", date: "2026-01-03", projectedBalance: 500 }),
  ];

  const asc = sortEntries(rows, "projected", "asc").map((e) => e.id);
  const desc = sortEntries(rows, "projected", "desc").map((e) => e.id);

  expect(asc).toEqual(["b", "c", "a"]);
  expect(desc).toEqual(["a", "c", "b"]);
});

test("opening balances stay pinned above every other row in any sort", () => {
  const rows = [
    entry({ id: "expense", date: "2026-01-01", projectedBalance: 10 }),
    entry({ id: "opening", type: "opening", date: "2026-06-01", projectedBalance: 999 }),
  ];

  expect(sortEntries(rows, "projected", "desc").map((e) => e.id)).toEqual(["opening", "expense"]);
});
