// State hydration: merge a persisted partial with defaults so missing keys
// are always filled (important when the schema grows across migrations).

import type { FinanceState, ExpenseCategory, UserPreferences } from "./types";
import { billToExpense } from "./bill-expense";

const DEFAULT_CATEGORIES: ExpenseCategory[] = [
  { id: "cat-housing", name: "Rent/Mortgage", group: "Housing", color: "#5b8def", essential: true },
  { id: "cat-utilities", name: "Utilities", group: "Housing", color: "#6b7fd7", essential: true },
  {
    id: "cat-electricity",
    name: "Electricity",
    group: "Housing",
    color: "#7a8fd0",
    essential: true,
  },
  { id: "cat-water", name: "Water", group: "Housing", color: "#5fb3d4", essential: true },
  { id: "cat-internet", name: "Internet", group: "Housing", color: "#8b9bd0", essential: true },
  {
    id: "cat-home-maint",
    name: "Home Maintenance",
    group: "Housing",
    color: "#9aa6c8",
    essential: true,
  },
  {
    id: "cat-vehicle",
    name: "Vehicle Payment",
    group: "Transportation",
    color: "#f59e0b",
    essential: true,
  },
  {
    id: "cat-auto-ins",
    name: "Auto Insurance",
    group: "Transportation",
    color: "#f6a623",
    essential: true,
  },
  { id: "cat-fuel", name: "Fuel", group: "Transportation", color: "#fbbf24", essential: true },
  {
    id: "cat-repairs",
    name: "Repairs",
    group: "Transportation",
    color: "#fcd34d",
    essential: false,
  },
  {
    id: "cat-maintenance",
    name: "Maintenance",
    group: "Transportation",
    color: "#fde68a",
    essential: false,
  },
  { id: "cat-groceries", name: "Groceries", group: "Food", color: "#10b981", essential: true },
  { id: "cat-restaurants", name: "Restaurants", group: "Food", color: "#34d399", essential: false },
  { id: "cat-fastfood", name: "Fast Food", group: "Food", color: "#6ee7b7", essential: false },
  { id: "cat-coffee", name: "Coffee", group: "Food", color: "#a7f3d0", essential: false },
  { id: "cat-clothing", name: "Clothing", group: "Personal", color: "#a855f7", essential: false },
  { id: "cat-haircuts", name: "Haircuts", group: "Personal", color: "#c084fc", essential: false },
  { id: "cat-shopping", name: "Shopping", group: "Personal", color: "#d8b4fe", essential: false },
  {
    id: "cat-entertainment",
    name: "Entertainment",
    group: "Personal",
    color: "#e9d5ff",
    essential: false,
  },
  { id: "cat-gaming", name: "Gaming", group: "Personal", color: "#f3e8ff", essential: false },
  { id: "cat-hobbies", name: "Hobbies", group: "Personal", color: "#ede9fe", essential: false },
  {
    id: "cat-cc-pay",
    name: "Credit Card Payments",
    group: "Financial",
    color: "#ef4444",
    essential: true,
  },
  {
    id: "cat-loan-pay",
    name: "Loan Payments",
    group: "Financial",
    color: "#f87171",
    essential: true,
  },
  { id: "cat-taxes", name: "Taxes", group: "Financial", color: "#fca5a5", essential: true },
  {
    id: "cat-savings-trans",
    name: "Savings Transfers",
    group: "Financial",
    color: "#fecaca",
    essential: true,
  },
  { id: "cat-medical", name: "Medical", group: "Health", color: "#0ea5e9", essential: true },
  {
    id: "cat-prescriptions",
    name: "Prescriptions",
    group: "Health",
    color: "#38bdf8",
    essential: true,
  },
  { id: "cat-dental", name: "Dental", group: "Health", color: "#7dd3fc", essential: false },
  { id: "cat-vision", name: "Vision", group: "Health", color: "#bae6fd", essential: false },
  {
    id: "cat-subscriptions",
    name: "Subscriptions",
    group: "Other",
    color: "#64748b",
    essential: false,
  },
  { id: "cat-gifts", name: "Gifts", group: "Other", color: "#94a3b8", essential: false },
  { id: "cat-pets", name: "Pets", group: "Other", color: "#cbd5e1", essential: false },
  { id: "cat-misc", name: "Miscellaneous", group: "Other", color: "#e2e8f0", essential: false },
];

const DEFAULT_PREFS: UserPreferences = {
  currency: "USD",
  timezone: "America/New_York",
  firstDayOfWeek: 0,
  budgetMethod: "50-30-20",
  theme: "light",
  taxReservePercent: 25,
  stateTaxReservePercent: 5,
  cashBufferTarget: 200000,
  emergencyFundMonths: 3,
  warningThreshold: 80,
};

export function emptyState(): FinanceState {
  return {
    accounts: [],
    income: [],
    expenses: [],
    categories: [],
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
    confirmedLedgerIds: [],
    kids: [],
    chores: [],
    allowancePayments: [],
  };
}

export function hydrateState(persisted: Partial<FinanceState> | null | undefined): FinanceState {
  const base = emptyState();
  if (!persisted) return base;
  const merged: FinanceState = {
    ...base,
    ...persisted,
    preferences: { ...DEFAULT_PREFS, ...(persisted.preferences ?? {}) },
    categories: persisted.categories?.length ? persisted.categories : DEFAULT_CATEGORIES,
  };
  // Reconcile bill-linked expenses: every bill should have a linked expense so
  // it appears in spending totals. Create any that are missing (one-time fix for
  // bills added before bills and expenses were unified). Skip bills already
  // linked to an existing expense to avoid duplicates.
  const existingBillIds = new Set(merged.expenses.map((e) => e.billId).filter(Boolean) as string[]);
  const missing = merged.bills.filter((b) => !existingBillIds.has(b.id));
  if (missing.length) {
    const stamp = new Date().toISOString();
    const newExpenses = missing.map((b) => billToExpense(b, stamp));
    merged.expenses = [...merged.expenses, ...newExpenses];
  }
  // Normalize stale "paid" bills: a bill marked paid with NO paidDate was set
  // by old logic before paidDate existed. Reset it to a live status derived
  // from its due date so it no longer shows as paid anywhere (bills page,
  // ledger, dashboard, reports) until it is genuinely confirmed/paid.
  let billsChanged = false;
  merged.bills = merged.bills.map((b) => {
    if (b.status === "paid" && !b.paidDate) {
      billsChanged = true;
      return { ...b, status: "upcoming" as const };
    }
    return b;
  });
  if (billsChanged) {
    // Drop any ledger confirmations for bills that are no longer paid, so the
    // ledger running balance doesn't count them as confirmed either.
    const liveBillIds = new Set(merged.bills.filter((b) => b.paidDate).map((b) => `bill-${b.id}`));
    if (merged.confirmedLedgerIds?.length) {
      merged.confirmedLedgerIds = merged.confirmedLedgerIds.filter(
        (id) => !id.startsWith("bill-") || liveBillIds.has(id),
      );
    }
  }
  // Reconcile confirmations with their source records. A confirmation in
  // confirmedLedgerIds means the user confirmed that ledger row — which also
  // marks the underlying bill as paid / income as received. If a remote
  // payload (realtime broadcast, cloud load) arrives where the source record
  // was reset to its unpaid/expected state but the confirmation id survived
  // (e.g. after a merge), the ledger would show the row as confirmed but
  // unsettled (delta 0) and the balance wouldn't move — the "I confirmed it
  // then refreshed and it reset" bug. Re-apply the confirm side effects here so
  // the source records always match the confirmation set, no matter where the
  // state came from.
  const confirmedIds = merged.confirmedLedgerIds ?? [];
  if (confirmedIds.length) {
    let incomeChanged = false;
    merged.income = merged.income.map((i) => {
      if (
        confirmedIds.includes(`income-${i.id}`) &&
        i.status !== "received" &&
        i.status !== "canceled"
      ) {
        incomeChanged = true;
        return {
          ...i,
          status: "received" as const,
          actualDate: i.actualDate ?? i.expectedDate,
          updatedAt: new Date().toISOString(),
        };
      }
      return i;
    });
    let billReconfirmed = false;
    merged.bills = merged.bills.map((b) => {
      if (confirmedIds.includes(`bill-${b.id}`) && !(b.status === "paid" && b.paidDate)) {
        billReconfirmed = true;
        return {
          ...b,
          status: "paid" as const,
          paidDate: b.paidDate ?? b.dueDate,
          updatedAt: new Date().toISOString(),
        };
      }
      return b;
    });
    void incomeChanged;
    void billReconfirmed;
  }
  return merged;
}

export { DEFAULT_CATEGORIES, DEFAULT_PREFS, LOCAL_KEY_FALLBACK as LOCAL_KEY };
const LOCAL_KEY_FALLBACK = "myfinance-pro-state-v1";
