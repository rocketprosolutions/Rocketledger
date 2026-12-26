// Acceptance tests for the Monthly Close ritual.
//
// The checklist must be derived from the same records the ledger and dashboard
// use, so closing a month can never disagree with them:
//   - pending rows are exactly the ledger's unsettled rows dated in the month
//   - the surplus offered for sweeping is net of savings already contributed
//   - the month cannot be closed until the blocking steps are done
//   - a closed month stays closed until it is explicitly reopened
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { DEFAULT_CATEGORIES, emptyState } from "../src/lib/finance/hydrate";
import {
  canClose,
  closeMonth,
  closeSummary,
  monthRange,
  pendingInMonth,
  recordSweep,
  reopenMonth,
  toggleCloseStep,
} from "../src/lib/finance/monthly-close";
import { todayISO } from "../src/lib/finance/money";
import type {
  Account,
  Bill,
  Budget,
  Expense,
  FinanceState,
  IncomeRecord,
  SavingsContribution,
  SavingsGoal,
} from "../src/lib/finance/types";

const TODAY = todayISO();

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

function income(
  id: string,
  grossAmount: number,
  date: string,
  status: IncomeRecord["status"] = "received",
): IncomeRecord {
  return {
    id,
    source: id,
    category: "Paycheck",
    grossAmount,
    taxesWithheld: 0,
    otherDeductions: 0,
    expectedDate: date,
    actualDate: status === "received" ? date : null,
    frequency: "one-time",
    accountId: "chk",
    status,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function expense(id: string, amount: number, date: string, categoryId = "cat-groceries"): Expense {
  return {
    id,
    name: id,
    amount,
    date,
    merchant: "",
    categoryId,
    subcategory: "",
    accountId: "chk",
    paymentMethod: "other",
    recurring: false,
    essential: false,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function bill(id: string, amountDue: number, dueDate: string, paid = false): Bill {
  return {
    id,
    name: id,
    payee: id,
    amountDue,
    dueDate,
    frequency: "one-time",
    categoryId: "cat-utilities",
    accountId: "chk",
    autopay: false,
    minimumPayment: amountDue,
    status: paid ? "paid" : "upcoming",
    paidDate: paid ? dueDate : null,
    reminderDays: 3,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function budgetFor(year: number, month: number, lines: Budget["lines"]): Budget {
  return {
    id: `b-${year}-${month}`,
    year,
    month,
    method: "custom",
    lines,
    rollover: false,
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function goal(id: string, held: number): SavingsGoal {
  return {
    id,
    name: id,
    targetAmount: 1000000,
    currentAmount: held,
    heldAmount: held,
    targetDate: "2027-01-01",
    monthlyContribution: 0,
    accountId: null,
    priority: 1,
    notes: "",
    createdAt: TODAY,
    updatedAt: TODAY,
  };
}

function base(over: Partial<FinanceState>): FinanceState {
  // Real categories, so budget lines resolve to their display names.
  return { ...emptyState(), categories: DEFAULT_CATEGORIES, ...over };
}

const MARCH = { year: 2026, month: 2 }; // month is 0-11

test("the month window covers the whole calendar month", () => {
  const range = monthRange(2026, 2);
  expect(range.from).toBe("2026-03-01");
  expect(range.to).toBe("2026-03-31");
  expect(range.days).toBe(31);
  expect(monthRange(2026, 1).to).toBe("2026-02-28");
});

test("pending rows are the ledger's unsettled rows dated inside the month", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [
      income("expected-in", 50000, "2026-03-20", "expected"),
      income("received-in", 70000, "2026-03-05", "received"),
      income("expected-out", 90000, "2026-04-20", "expected"),
    ],
    bills: [bill("unpaid-in", 12000, "2026-03-28"), bill("paid-in", 8000, "2026-03-02", true)],
  });

  const pending = pendingInMonth(state, MARCH.year, MARCH.month);
  expect(pending.map((p) => p.id).sort()).toEqual(["bill-unpaid-in", "income-expected-in"]);
  // Sorted by date so the checklist reads chronologically.
  expect(pending[0]?.date).toBe("2026-03-20");
});

test("a month with pending rows cannot be closed, and closes once they clear", () => {
  const open = base({
    accounts: [acct("chk", 0)],
    income: [income("pay", 100000, "2026-03-10")],
    bills: [bill("power", 12000, "2026-03-28")],
    budgets: [budgetFor(2026, 2, [{ categoryId: "cat-groceries", amount: 50000 }])],
  });

  const before = closeSummary(open, MARCH.year, MARCH.month);
  expect(before.pending.length).toBe(1);
  expect(before.steps.find((s) => s.id === "confirm")?.done).toBe(false);
  expect(canClose(before)).toBe(false);

  const settled = { ...open, bills: [bill("power", 12000, "2026-03-28", true)] };
  const after = closeSummary(settled, MARCH.year, MARCH.month);
  expect(after.pending.length).toBe(0);
  expect(after.steps.find((s) => s.id === "confirm")?.done).toBe(true);
});

test("the surplus offered for sweeping is net of savings already contributed", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [income("pay", 300000, "2026-03-10")],
    expenses: [expense("rent", 100000, "2026-03-12")],
    goals: [goal("vacation", 0)],
    savingsContributions: [
      { id: "c1", goalId: "vacation", amount: 50000, date: "2026-03-15", createdAt: TODAY },
    ] satisfies SavingsContribution[],
  });

  const summary = closeSummary(state, MARCH.year, MARCH.month);
  // 3,000 income − 1,000 rent − 500 savings = 1,500 unallocated.
  expect(summary.flows.income).toBe(300000);
  expect(summary.flows.expenses).toBe(150000);
  expect(summary.leftover).toBe(150000);
});

test("a month with no surplus needs no sweep", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [income("pay", 100000, "2026-03-10")],
    expenses: [expense("rent", 120000, "2026-03-12")],
  });
  const summary = closeSummary(state, MARCH.year, MARCH.month);
  expect(summary.leftover).toBe(0);
  expect(summary.steps.find((s) => s.id === "sweep")?.done).toBe(true);
});

test("an over-budget category blocks the budget step", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    expenses: [expense("groceries", 60000, "2026-03-12", "cat-groceries")],
    budgets: [budgetFor(2026, 2, [{ categoryId: "cat-groceries", amount: 50000 }])],
  });
  const summary = closeSummary(state, MARCH.year, MARCH.month);
  expect(summary.overBudget.map((o) => o.name)).toEqual(["Groceries"]);
  expect(summary.steps.find((s) => s.id === "budget")?.done).toBe(false);
});

test("closing stamps the month, and reopening clears it", () => {
  const state = base({ accounts: [acct("chk", 0)] });
  const closed = closeMonth(state, MARCH.year, MARCH.month);
  expect(closeSummary(closed, MARCH.year, MARCH.month).closedAt).not.toBeNull();
  expect(closeSummary(closed, MARCH.year, MARCH.month).steps.find((s) => s.id === "close")?.done).toBe(
    true,
  );

  const reopened = reopenMonth(closed, MARCH.year, MARCH.month);
  expect(closeSummary(reopened, MARCH.year, MARCH.month).closedAt).toBeNull();
});

test("each month keeps its own close record", () => {
  let state = base({ accounts: [acct("chk", 0)] });
  state = closeMonth(state, 2026, 2);
  state = toggleCloseStep(state, 2026, 3, "review");

  expect(closeSummary(state, 2026, 2).closedAt).not.toBeNull();
  expect(closeSummary(state, 2026, 3).closedAt).toBeNull();
  expect(closeSummary(state, 2026, 3).steps.find((s) => s.id === "review")?.done).toBe(true);
});

test("a sweep records the amount moved and marks the step done", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [income("pay", 100000, "2026-03-10")],
  });
  const swept = recordSweep(state, MARCH.year, MARCH.month, 100000);
  const summary = closeSummary(swept, MARCH.year, MARCH.month);
  expect(summary.sweptAmount).toBe(100000);
  expect(summary.steps.find((s) => s.id === "sweep")?.done).toBe(true);
});
