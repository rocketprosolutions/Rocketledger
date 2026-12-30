import { useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { sharedContext } from "../shared-context";
import { useCloudSync, writeDirty } from "./cloud-sync";
import { useMembership } from "./membership";
import { usePushNotifications } from "./use-push-notifications";
import type {
  FinanceState,
  Account,
  IncomeRecord,
  Expense,
  Budget,
  Bill,
  Debt,
  DebtPayment,
  SavingsGoal,
  SavingsContribution,
  TaxPayment,
  Transfer,
  Refund,
  ExpenseCategory,
  UserPreferences,
  TransactionFavorite,
  Kid,
  Chore,
} from "./types";
import { uid, nowISO, todayISO, addMonths } from "./money";
import { addAccountOp, updateAccountOp, deleteAccountOp } from "./account-ops";
import { addIncomeOp, updateIncomeOp, deleteIncomeOp } from "./income-ops";
import { addExpenseOp, updateExpenseOp, deleteExpenseOp } from "./expense-ops";
import {
  addCategoryOp,
  deleteCategoryOp,
  addTaxPaymentOp,
  deleteTaxPaymentOp,
} from "./transfer-ops";
import { upsertBudgetOp, deleteBudgetOp } from "./budget-ops";
import { addBillOp, updateBillOp, deleteBillOp, payBillOp } from "./bill-ops";
import {
  addDebtOp,
  updateDebtOp,
  deleteDebtOp,
  payDebtOp,
  deleteDebtPaymentOp,
  updateDebtPaymentOp,
} from "./debt-ops";
import {
  addGoalOp,
  updateGoalOp,
  deleteGoalOp,
  contributeGoalOp,
  deleteSavingsContributionOp,
  updateSavingsContributionOp,
} from "./goal-ops";
import { addTransferOp, updateTransferOp, deleteTransferOp } from "./transfer-ops";
import { addRefundOp, updateRefundOp, deleteRefundOp } from "./refund-ops";
import {
  addKidOp,
  updateKidOp,
  deleteKidOp,
  addChoreOp,
  updateChoreOp,
  deleteChoreOp,
  toggleChoreOp,
  payAllowanceOp,
  deleteAllowancePaymentOp,
  addGreenlightLoadOp,
  deleteGreenlightLoadOp,
} from "./allowance-ops";
import { demoState } from "./demo-state";
import { hydrateState } from "./hydrate";

const STORAGE_KEY = "myfinance-pro-state-v1";

export const DEFAULT_CATEGORIES: ExpenseCategory[] = [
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

function emptyState(): FinanceState {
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
    kids: [],
    chores: [],
    allowancePayments: [],
    monthlyCloses: [],
    savedLedgerViews: [],
  };
}

// Every FinanceState array that holds `{ id }` records. Diffing these on each
// edit is how deletion tombstones are recorded: the cloud merge needs to know
// that THIS device deliberately removed a record, otherwise it cannot tell a
// delete apart from a device that simply never saw the record — and it used to
// guess from timestamps, which silently dropped records when a device clock
// drifted behind the server.
const RECORD_ARRAY_KEYS = [
  "accounts",
  "income",
  "expenses",
  "categories",
  "budgets",
  "bills",
  "billPayments",
  "debts",
  "debtPayments",
  "goals",
  "savingsContributions",
  "taxPayments",
  "transfers",
  "refunds",
  "kids",
  "chores",
  "allowancePayments",
  "greenlightLoads",
  "householdMembers",
  "memberBudgets",
  "monthlyCloses",
  "savedLedgerViews",
  "templates",
  "favorites",
  "affordabilityScenarios",
] as const;

function recordId(v: unknown): string | undefined {
  if (!v || typeof v !== "object") return undefined;
  const id = (v as { id?: unknown }).id;
  return typeof id === "string" ? id : undefined;
}

/**
 * Stamp whatever this edit removed so the cloud merge can honour it:
 *  - a record that left one of the collections gets a `deletedIds` tombstone,
 *  - a ledger id that left the confirmed set gets an `unconfirmedIds` stamp,
 *  - a ledger id that entered it gets a `confirmedAt` stamp (so a later
 *    unconfirm can be ordered against it).
 */
function withTombstones(prev: FinanceState, next: FinanceState): FinanceState {
  const stamp = nowISO();

  let deletedIds: Record<string, string> | null = null;
  for (const key of RECORD_ARRAY_KEYS) {
    const before = (prev as unknown as Record<string, unknown>)[key];
    const after = (next as unknown as Record<string, unknown>)[key];
    if (!Array.isArray(before) || !Array.isArray(after)) continue;
    const afterIds = new Set(after.map(recordId).filter(Boolean));
    for (const r of before) {
      const id = recordId(r);
      if (!id || afterIds.has(id)) continue;
      deletedIds = deletedIds ?? { ...(next.deletedIds ?? {}) };
      deletedIds[id] = stamp;
    }
  }

  const prevConfirmed = new Set(prev.confirmedLedgerIds ?? []);
  const nextConfirmed = new Set(next.confirmedLedgerIds ?? []);
  let confirmedAt: Record<string, string> | null = null;
  let unconfirmedIds: Record<string, string> | null = null;
  for (const id of nextConfirmed) {
    if (prevConfirmed.has(id)) continue;
    confirmedAt = confirmedAt ?? { ...(next.confirmedAt ?? {}) };
    confirmedAt[id] = stamp;
  }
  for (const id of prevConfirmed) {
    if (nextConfirmed.has(id)) continue;
    unconfirmedIds = unconfirmedIds ?? { ...(next.unconfirmedIds ?? {}) };
    unconfirmedIds[id] = stamp;
  }

  if (!deletedIds && !confirmedAt && !unconfirmedIds) return next;
  return {
    ...next,
    ...(deletedIds ? { deletedIds } : {}),
    ...(confirmedAt ? { confirmedAt } : {}),
    ...(unconfirmedIds ? { unconfirmedIds } : {}),
  };
}

function load(): FinanceState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    return hydrateState(parsed);
  } catch {
    return emptyState();
  }
}

interface FinanceContextValue {
  state: FinanceState;
  setState: (updater: (prev: FinanceState) => FinanceState) => void;
  addAccount: (a: Omit<Account, "id" | "createdAt" | "updatedAt">) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  addIncome: (i: Omit<IncomeRecord, "id" | "createdAt" | "updatedAt">) => void;
  updateIncome: (id: string, patch: Partial<IncomeRecord>) => void;
  deleteIncome: (id: string) => void;
  addExpense: (e: Omit<Expense, "id" | "createdAt" | "updatedAt">) => void;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  addCategory: (c: Omit<ExpenseCategory, "id">) => void;
  deleteCategory: (id: string) => void;
  upsertBudget: (b: Omit<Budget, "id" | "createdAt" | "updatedAt"> & { id?: string }) => void;
  deleteBudget: (id: string) => void;
  addBill: (b: Omit<Bill, "id" | "createdAt" | "updatedAt">) => void;
  updateBill: (id: string, patch: Partial<Bill>) => void;
  deleteBill: (id: string) => void;
  payBill: (billId: string, amount: number, date: string) => void;
  addDebt: (d: Omit<Debt, "id" | "createdAt" | "updatedAt">) => void;
  updateDebt: (id: string, patch: Partial<Debt>) => void;
  deleteDebt: (id: string) => void;
  payDebt: (debtId: string, amount: number, date: string) => void;
  addGoal: (g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt">) => void;
  updateGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  deleteGoal: (id: string) => void;
  contributeGoal: (goalId: string, amount: number, date: string) => void;
  addTaxPayment: (t: Omit<TaxPayment, "id" | "createdAt">) => void;
  deleteTaxPayment: (id: string) => void;
  addTransfer: (t: Omit<Transfer, "id" | "createdAt">) => void;
  updateTransfer: (id: string, patch: Partial<Transfer>) => void;
  deleteTransfer: (id: string) => void;
  addRefund: (r: Omit<Refund, "id" | "createdAt" | "updatedAt">) => void;
  updateRefund: (id: string, patch: Partial<Refund>) => void;
  deleteRefund: (id: string) => void;
  deleteDebtPayment: (id: string) => void;
  updateDebtPayment: (
    id: string,
    patch: Partial<Omit<DebtPayment, "id" | "debtId" | "createdAt">>,
  ) => void;
  deleteSavingsContribution: (id: string) => void;
  updateSavingsContribution: (
    id: string,
    patch: Partial<Omit<SavingsContribution, "id" | "goalId" | "createdAt">>,
  ) => void;
  // Kids allowance
  addKid: (k: Omit<Kid, "id" | "createdAt" | "updatedAt">) => void;
  updateKid: (id: string, patch: Partial<Kid>) => void;
  deleteKid: (id: string) => void;
  addChore: (c: Omit<Chore, "id" | "createdAt" | "updatedAt">) => void;
  updateChore: (id: string, patch: Partial<Chore>) => void;
  deleteChore: (id: string) => void;
  toggleChore: (id: string) => void;
  payAllowance: (kidId: string, amount: number, date: string, note?: string) => void;
  deleteAllowancePayment: (id: string) => void;
  addGreenlightLoad: (kidId: string, amount: number, date: string, note?: string) => void;
  deleteGreenlightLoad: (id: string) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  loadDemo: () => void;
  clearAll: () => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  /** Push pending local edits, then adopt the newest cloud copy. */
  syncNow: () => Promise<boolean>;
}

// Shared across module instances so a hot reload or a duplicated chunk can
// never leave a route component reading a context the mounted provider does
// not fill ("useFinance must be used within FinanceProvider").
const FinanceContext = sharedContext<FinanceContextValue>("__rocketledger_finance_context__");

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setRawState] = useState<FinanceState>(() => load());

  const setState = useCallback((updater: (prev: FinanceState) => FinanceState) => {
    setRawState((prev) => {
      // Record deletion / confirmation tombstones for whatever this edit
      // removed, so the cloud merge can honour a real delete instead of
      // guessing from timestamps.
      const next = withTombstones(prev, updater(prev));
      persistSync(next);
      return next;
    });
  }, []);

  // Wholesale replacement (demo data, imported backup). Deliberately does NOT
  // record tombstones: loading the demo or restoring a backup must not
  // permanently delete the account's real records in the cloud.
  const replaceState = useCallback((next: FinanceState) => {
    setRawState(() => {
      persistSync(next);
      return next;
    });
  }, []);

  const sync = useCloudSync(state, setRawState);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", state.preferences.theme === "dark");
  }, [state.preferences.theme]);

  const value: FinanceContextValue = {
    state,
    setState,
    addAccount: (a) => setState((s) => addAccountOp(s, a)),
    updateAccount: (id, patch) => setState((s) => updateAccountOp(s, id, patch)),
    deleteAccount: (id) => setState((s) => deleteAccountOp(s, id)),
    addIncome: (i) => setState((s) => addIncomeOp(s, i)),
    updateIncome: (id, patch) => setState((s) => updateIncomeOp(s, id, patch)),
    deleteIncome: (id) => setState((s) => deleteIncomeOp(s, id)),
    addExpense: (e) => setState((s) => addExpenseOp(s, e)),
    updateExpense: (id, patch) => setState((s) => updateExpenseOp(s, id, patch)),
    deleteExpense: (id) => setState((s) => deleteExpenseOp(s, id)),
    addCategory: (c) => setState((s) => addCategoryOp(s, c)),
    deleteCategory: (id) => setState((s) => deleteCategoryOp(s, id)),
    upsertBudget: (b) => setState((s) => upsertBudgetOp(s, b)),
    deleteBudget: (id) => setState((s) => deleteBudgetOp(s, id)),
    addBill: (b) => setState((s) => addBillOp(s, b)),
    updateBill: (id, patch) => setState((s) => updateBillOp(s, id, patch)),
    deleteBill: (id) => setState((s) => deleteBillOp(s, id)),
    payBill: (billId, amount, date) => setState((s) => payBillOp(s, billId, amount, date)),
    addDebt: (d) => setState((s) => addDebtOp(s, d)),
    updateDebt: (id, patch) => setState((s) => updateDebtOp(s, id, patch)),
    deleteDebt: (id) => setState((s) => deleteDebtOp(s, id)),
    payDebt: (debtId, amount, date) => setState((s) => payDebtOp(s, debtId, amount, date)),
    addGoal: (g) => setState((s) => addGoalOp(s, g)),
    updateGoal: (id, patch) => setState((s) => updateGoalOp(s, id, patch)),
    deleteGoal: (id) => setState((s) => deleteGoalOp(s, id)),
    contributeGoal: (goalId, amount, date) =>
      setState((s) => contributeGoalOp(s, goalId, amount, date)),
    addTaxPayment: (t) => setState((s) => addTaxPaymentOp(s, t)),
    deleteTaxPayment: (id) => setState((s) => deleteTaxPaymentOp(s, id)),
    addTransfer: (t) => setState((s) => addTransferOp(s, t)),
    updateTransfer: (id, patch) => setState((s) => updateTransferOp(s, id, patch)),
    deleteTransfer: (id) => setState((s) => deleteTransferOp(s, id)),
    addRefund: (r) => setState((s) => addRefundOp(s, r)),
    updateRefund: (id, patch) => setState((s) => updateRefundOp(s, id, patch)),
    deleteRefund: (id) => setState((s) => deleteRefundOp(s, id)),
    deleteDebtPayment: (id) => setState((s) => deleteDebtPaymentOp(s, id)),
    updateDebtPayment: (id, patch) => setState((s) => updateDebtPaymentOp(s, id, patch)),
    deleteSavingsContribution: (id) => setState((s) => deleteSavingsContributionOp(s, id)),
    updateSavingsContribution: (id, patch) =>
      setState((s) => updateSavingsContributionOp(s, id, patch)),
    // Kids allowance
    addKid: (k) => setState((s) => addKidOp(s, k)),
    updateKid: (id, patch) => setState((s) => updateKidOp(s, id, patch)),
    deleteKid: (id) => setState((s) => deleteKidOp(s, id)),
    addChore: (c) => setState((s) => addChoreOp(s, c)),
    updateChore: (id, patch) => setState((s) => updateChoreOp(s, id, patch)),
    deleteChore: (id) => setState((s) => deleteChoreOp(s, id)),
    toggleChore: (id) => setState((s) => toggleChoreOp(s, id)),
    payAllowance: (kidId, amount, date, note) =>
      setState((s) => payAllowanceOp(s, kidId, amount, date, note)),
    deleteAllowancePayment: (id) => setState((s) => deleteAllowancePaymentOp(s, id)),
    addGreenlightLoad: (kidId, amount, date, note) =>
      setState((s) => addGreenlightLoadOp(s, kidId, amount, date, note)),
    deleteGreenlightLoad: (id) => setState((s) => deleteGreenlightLoadOp(s, id)),
    updatePreferences: (patch) =>
      setState((s) => ({ ...s, preferences: { ...s.preferences, ...patch } })),
    loadDemo: () => replaceState(demoState()),
    // Clear-all IS a delete, so it goes through setState and tombstones every
    // record — otherwise another device's copy would resurrect everything.
    clearAll: () => setState(() => emptyState()),
    exportData: () => JSON.stringify(state, null, 2),
    importData: (json) => {
      try {
        const parsed = JSON.parse(json) as FinanceState;
        replaceState({ ...emptyState(), ...parsed });
        return true;
      } catch {
        return false;
      }
    },
    syncNow: sync.syncNow,
  };

  return (
    <FinanceContext.Provider value={value}>
      {children}
      <PushNotificationsBridge />
    </FinanceContext.Provider>
  );
}

/** Renders inside FinanceContext so usePushNotifications can read useFinance. */
function PushNotificationsBridge() {
  usePushNotifications();
  return null;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
}

export function usePrefs() {
  const { state } = useFinance();
  return state.preferences;
}

// Persist the newest state to localStorage and mark it "dirty" (ahead of the
// cloud) SYNCHRONOUSLY — inside the setState call itself, before React renders
// and before the browser can paint or unload. This is what stops a refresh
// from reverting a change made inside the 600ms debounced-cloud-save window:
// the local cache and the dirty flag are already on disk by the time the
// reload reads them, so the load effect keeps local and re-pushes it instead
// of clobbering it with the stale remote (the "balance changing back" bug).
function persistSync(s: FinanceState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    writeDirty(true);
  } catch {
    // quota — the post-paint cloud-sync effect retries.
  }
}
