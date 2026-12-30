// State hydration: merge a persisted partial with defaults so missing keys
// are always filled (important when the schema grows across migrations).

import type { FinanceState, ExpenseCategory, UserPreferences } from "./types";
import { billToExpense } from "./bill-expense";
import { todayISO } from "./money";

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
    deletedIds: {},
    confirmedAt: {},
    unconfirmedIds: {},
    savedLedgerViews: [],
    kids: [],
    chores: [],
    allowancePayments: [],
    householdMembers: [],
    memberBudgets: [],
    monthlyCloses: [],
  };
}

export function hydrateState(persisted: Partial<FinanceState> | null | undefined): FinanceState {
  const base = emptyState();
  if (!persisted) return base;
  let merged: FinanceState = {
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
  // by old logic before paidDate existed. Reset it to upcoming so it no longer
  // shows as paid anywhere until it is genuinely confirmed. We deliberately do
  // NOT drop the ledger confirmation here — reconcileConfirmations (below) is
  // the single source of truth and re-applies paid status for any confirmed
  // bill, so a confirmation is never lost even if the bill's paidDate was
  // missing (empty due date, stale remote merge, or a confirm with no date
  // keyed in). This is what stops "I confirmed it then refreshed and it reset."
  merged.bills = merged.bills.map((b) =>
    b.status === "paid" && !b.paidDate ? { ...b, status: "upcoming" as const } : b,
  );
  // Reconcile confirmations with their source records so the source records
  // always match the confirmation set, no matter where the state came from.
  return reconcileConfirmations(merged);
}

// Re-apply the side effects of every ledger confirmation to the underlying
// records: a confirmed income row is marked "received", a confirmed bill row
// is marked "paid" with a valid paidDate. This is the single source of truth
// that keeps confirmations sticky across reloads, realtime adoptions, and
// cloud loads — a confirmed row STAYS confirmed regardless of whether a
// date-paid was explicitly entered (it falls back to the due/expected date,
// then today). Exported so cloud-sync can re-run it after merging confirmed
// ids from local + remote, so a confirm made on this device is never lost to
// a stale remote payload.
export function reconcileConfirmations(state: FinanceState): FinanceState {
  const confirmedIds = state.confirmedLedgerIds ?? [];
  if (!confirmedIds.length) return state;
  let changed = false;
  const income = state.income.map((i) => {
    if (
      confirmedIds.includes(`income-${i.id}`) &&
      i.status !== "received" &&
      i.status !== "canceled"
    ) {
      changed = true;
      return {
        ...i,
        status: "received" as const,
        actualDate: i.actualDate ?? i.expectedDate ?? todayISO(),
        updatedAt: new Date().toISOString(),
      };
    }
    return i;
  });
  const bills = state.bills.map((b) => {
    if (confirmedIds.includes(`bill-${b.id}`) && !(b.status === "paid" && b.paidDate)) {
      changed = true;
      return {
        ...b,
        status: "paid" as const,
        paidDate: b.paidDate ?? b.dueDate ?? todayISO(),
        updatedAt: new Date().toISOString(),
      };
    }
    return b;
  });
  if (!changed) return state;
  return { ...state, income, bills };
}

const LOCAL_KEY_FALLBACK = "myfinance-pro-state-v1";
export { DEFAULT_CATEGORIES, DEFAULT_PREFS, LOCAL_KEY_FALLBACK as LOCAL_KEY };
