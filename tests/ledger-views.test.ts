// Acceptance tests for saved ledger views and undoable deletes.
//
// Rules under test:
//   1. A saved view captures the whole filter set and re-applies it verbatim.
//   2. Saving under an existing name updates that view instead of piling up
//      duplicates, and deleting a view removes only that one.
//   3. Deleting a ledger row must be undoable *exactly* — including the account
//      balance the delete moved. Deleting a received income credits the account
//      back; Undo must take that credit away again.
//   4. Opening balances and adjustments are not deletable, and a delete that
//      touches nothing must not offer an undo.
//
// Run with: bun test tests/

import { expect, test } from "bun:test";
import {
  describeSavedView,
  getSavedViews,
  isUnfiltered,
  removeLedgerView,
  saveLedgerView,
  type LedgerFilterSnapshot,
} from "../src/lib/finance/ledger-views";
import { deleteLedgerEntries, isDeletable, undoLedgerDelete } from "../src/lib/finance/ledger-delete";
import { emptyState } from "../src/lib/finance/hydrate";
import type { Account, FinanceState, IncomeRecord } from "../src/lib/finance/types";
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

function income(over: Partial<IncomeRecord> = {}): IncomeRecord {
  return {
    id: "inc-1",
    source: "Paycheck",
    category: "Salary",
    grossAmount: 100_000,
    taxesWithheld: 20_000,
    otherDeductions: 0,
    expectedDate: "2026-01-05",
    actualDate: "2026-01-05",
    frequency: "monthly",
    accountId: "acct-checking",
    status: "received",
    notes: "",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

function baseState(): FinanceState {
  return {
    ...emptyState(),
    accounts: [account(500_000)],
    income: [income()],
  };
}

function incomeEntry(over: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id: "income-inc-1",
    type: "income",
    date: "2026-01-05",
    description: "Paycheck",
    category: "Salary",
    accountId: "acct-checking",
    accountName: "Checking",
    delta: 80_000,
    amount: 80_000,
    refId: "inc-1",
    runningBalance: 580_000,
    settled: true,
    confirmed: true,
    ...over,
  } as LedgerEntry;
}

const BILLS_VIEW: LedgerFilterSnapshot = {
  account: "acct-checking",
  types: ["bill"],
  confirm: "unconfirmed",
  search: "",
  from: "2026-01-01",
  to: "2026-01-31",
  view: "compact",
};

// ---- Saved views --------------------------------------------------------

test("a saved view keeps every filter it captured", () => {
  const views = saveLedgerView({}, "Unconfirmed bills", BILLS_VIEW);
  expect(views).toHaveLength(1);
  const saved = views[0]!;
  expect(saved.name).toBe("Unconfirmed bills");
  expect(saved.account).toBe("acct-checking");
  expect(saved.types).toEqual(["bill"]);
  expect(saved.confirm).toBe("unconfirmed");
  expect(saved.from).toBe("2026-01-01");
  expect(saved.to).toBe("2026-01-31");
  expect(saved.view).toBe("compact");
});

test("saving under an existing name updates it instead of duplicating", () => {
  const first = saveLedgerView({}, "Bills", BILLS_VIEW);
  const second = saveLedgerView({ savedLedgerViews: first }, "bills", {
    ...BILLS_VIEW,
    confirm: "all",
  });
  expect(second).toHaveLength(1);
  expect(second[0]!.id).toBe(first[0]!.id);
  expect(second[0]!.confirm).toBe("all");
});

test("deleting a saved view removes only that view", () => {
  const views = saveLedgerView(
    { savedLedgerViews: saveLedgerView({}, "Bills", BILLS_VIEW) },
    "Income",
    { ...BILLS_VIEW, types: ["income"] },
  );
  expect(views).toHaveLength(2);
  const remaining = removeLedgerView({ savedLedgerViews: views }, views[0]!.id);
  expect(remaining).toHaveLength(1);
  expect(remaining[0]!.name).toBe("Income");
});

test("an unfiltered ledger has nothing worth saving", () => {
  expect(
    isUnfiltered({
      account: "all",
      types: [],
      confirm: "all",
      search: "",
      from: "",
      to: "",
      view: "detail",
    }),
  ).toBe(true);
  expect(isUnfiltered(BILLS_VIEW)).toBe(false);
});

test("a view's summary names the account and the narrowing", () => {
  const [saved] = saveLedgerView({}, "Bills", BILLS_VIEW);
  const summary = describeSavedView(saved!, [{ id: "acct-checking", name: "Checking" }]);
  expect(summary).toContain("Checking");
  expect(summary).toContain("bill");
  expect(summary).toContain("unconfirmed");
});

test("getSavedViews tolerates state that predates the feature", () => {
  expect(getSavedViews({})).toEqual([]);
});

// ---- Undoable deletes ---------------------------------------------------

test("deleting a received income takes its money back out of the account", () => {
  const before = baseState();
  const { state } = deleteLedgerEntries(before, [incomeEntry()]);
  expect(state.income).toHaveLength(0);
  // The account's balance already included the received income (80,000 net),
  // so removing the record removes that money too.
  expect(state.accounts[0]!.currentBalance).toBe(420_000);
});

test("undo restores the record and the balance exactly", () => {
  const before = baseState();
  const { state, undo } = deleteLedgerEntries(before, [incomeEntry()]);
  expect(undo).not.toBeNull();
  expect(undo!.count).toBe(1);

  const restored = undoLedgerDelete(state, undo!);
  expect(restored.income).toHaveLength(1);
  expect(restored.income[0]!.id).toBe("inc-1");
  expect(restored.accounts[0]!.currentBalance).toBe(before.accounts[0]!.currentBalance);
});

test("undo leaves collections the delete never touched alone", () => {
  const before = baseState();
  const { state, undo } = deleteLedgerEntries(before, [incomeEntry()]);
  // A second edit lands between the delete and the undo.
  const edited: FinanceState = {
    ...state,
    expenses: [
      {
        id: "exp-9",
        description: "Coffee",
        amount: 500,
        date: "2026-01-06",
        category: "Food",
        accountId: "acct-checking",
        createdAt: STAMP,
        updatedAt: STAMP,
      } as FinanceState["expenses"][number],
    ],
  };
  const restored = undoLedgerDelete(edited, undo!);
  expect(restored.expenses).toHaveLength(1);
  expect(restored.income).toHaveLength(1);
});

test("opening balances and adjustments are not deletable", () => {
  expect(isDeletable(incomeEntry({ type: "opening" }))).toBe(false);
  expect(isDeletable(incomeEntry({ type: "adjustment" }))).toBe(false);
  expect(isDeletable(incomeEntry())).toBe(true);

  const before = baseState();
  const result = deleteLedgerEntries(before, [incomeEntry({ type: "opening" })]);
  expect(result.undo).toBeNull();
  expect(result.state).toBe(before);
});

test("a transfer's two legs are deleted once", () => {
  const before: FinanceState = {
    ...emptyState(),
    accounts: [account(100_000)],
    transfers: [
      {
        id: "tr-1",
        fromAccountId: "acct-checking",
        toAccountId: "acct-savings",
        amount: 25_000,
        date: "2026-01-07",
        description: "Move to savings",
        createdAt: STAMP,
        updatedAt: STAMP,
      } as FinanceState["transfers"][number],
    ],
  };
  const legs: LedgerEntry[] = [
    incomeEntry({ id: "transfer-out-tr-1", type: "transfer-out", refId: "tr-1" }),
    incomeEntry({ id: "transfer-in-tr-1", type: "transfer-in", refId: "tr-1" }),
  ];
  const { state, undo } = deleteLedgerEntries(before, legs);
  expect(state.transfers).toHaveLength(0);
  expect(undo!.count).toBe(1);
});
