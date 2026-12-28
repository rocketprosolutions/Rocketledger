// Acceptance tests for the dashboard reporting date range.
//
// The dashboard's reporting figures must be scoped to the range the user picks
// — presets resolve to the right calendar window, a custom range is honoured
// exactly (and normalised when the dates are entered backwards), and the flow
// totals / category breakdown only count records inside that window.
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import { emptyState } from "../src/lib/finance/hydrate";
import {
  flowTotals,
  resolvePeriod,
  spendingByCategoryRange,
} from "../src/lib/finance/dashboard-metrics";
import { todayISO } from "../src/lib/finance/money";
import type { Account, Expense, FinanceState, IncomeRecord } from "../src/lib/finance/types";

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

function income(id: string, grossAmount: number, date: string): IncomeRecord {
  return {
    id,
    source: id,
    category: "Paycheck",
    grossAmount,
    taxesWithheld: 0,
    otherDeductions: 0,
    expectedDate: date,
    actualDate: date,
    frequency: "one-time",
    accountId: "chk",
    status: "received",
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

function base(over: Partial<FinanceState>): FinanceState {
  return { ...emptyState(), ...over };
}

test("a custom range is honoured exactly, including its day count", () => {
  const range = resolvePeriod("custom", { from: "2026-03-01", to: "2026-03-31" });
  expect(range.from).toBe("2026-03-01");
  expect(range.to).toBe("2026-03-31");
  expect(range.days).toBe(31);
  expect(range.label).toContain("Mar 1");
  expect(range.label).toContain("Mar 31");
});

test("a custom range entered backwards is normalised instead of returning nothing", () => {
  const range = resolvePeriod("custom", { from: "2026-03-31", to: "2026-03-01" });
  expect(range.from).toBe("2026-03-01");
  expect(range.to).toBe("2026-03-31");
});

test("presets resolve to their calendar window", () => {
  const year = resolvePeriod("this-year");
  expect(year.from.endsWith("-01-01")).toBe(true);
  expect(year.to.endsWith("-12-31")).toBe(true);

  const lastMonth = resolvePeriod("last-month");
  expect(lastMonth.from < lastMonth.to).toBe(true);
  // Last month never overlaps today's month.
  expect(lastMonth.to < TODAY.slice(0, 8) + "01").toBe(true);
});

test("flow totals only count records inside the selected range", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [
      income("in-range", 200000, "2026-03-10"),
      income("out-of-range", 900000, "2026-05-10"),
    ],
    expenses: [expense("exp-in", 50000, "2026-03-15"), expense("exp-out", 70000, "2026-06-15")],
  });

  const march = flowTotals(state, resolvePeriod("custom", { from: "2026-03-01", to: "2026-03-31" }));
  expect(march.income).toBe(200000);
  expect(march.expenses).toBe(50000);
  expect(march.net).toBe(150000);

  const june = flowTotals(state, resolvePeriod("custom", { from: "2026-06-01", to: "2026-06-30" }));
  expect(june.income).toBe(0);
  expect(june.expenses).toBe(70000);
});

test("the category breakdown follows the same range", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    expenses: [
      expense("a", 10000, "2026-03-05", "cat-groceries"),
      expense("b", 25000, "2026-03-20", "cat-groceries"),
      expense("c", 40000, "2026-04-02", "cat-fuel"),
    ],
  });

  const march = spendingByCategoryRange(
    state,
    resolvePeriod("custom", { from: "2026-03-01", to: "2026-03-31" }),
  );
  expect(march.map((c) => ({ categoryId: c.categoryId, amount: c.amount }))).toEqual([
    { categoryId: "cat-groceries", amount: 35000 },
  ]);
});

test("the period's savings rate follows the range, not the current month", () => {
  const state = base({
    accounts: [acct("chk", 0)],
    income: [income("pay", 100000, "2026-03-10")],
    expenses: [expense("rent", 25000, "2026-03-12")],
  });

  const march = flowTotals(
    state,
    resolvePeriod("custom", { from: "2026-03-01", to: "2026-03-31" }),
  );
  expect(march.savingsRate).toBe(75);

  // The same records fall outside April, so the range reports no activity
  // rather than borrowing the current month's figures.
  const april = flowTotals(
    state,
    resolvePeriod("custom", { from: "2026-04-01", to: "2026-04-30" }),
  );
  expect(april.income).toBe(0);
  expect(april.expenses).toBe(0);
  expect(april.savingsRate).toBe(0);
});
