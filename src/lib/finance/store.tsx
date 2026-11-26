import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { useCloudSync } from "./cloud-sync";
import { useMembership } from "./membership";
import type {
  FinanceState,
  Account,
  IncomeRecord,
  Expense,
  Budget,
  Bill,
  BillPayment,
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
} from "./types";
import { uid, nowISO, todayISO, addMonths } from "./money";
import { addBillOp, updateBillOp, deleteBillOp } from "./bill-ops";
import { addRefundOp, updateRefundOp, deleteRefundOp } from "./refund-ops";
import { demoState } from "./demo-state";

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
  };
}

function load(): FinanceState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as FinanceState;
    return {
      ...emptyState(),
      ...parsed,
      categories: parsed.categories?.length ? parsed.categories : DEFAULT_CATEGORIES,
    };
  } catch {
    return emptyState();
  }
}

function save(state: FinanceState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface FinanceContextValue {
  state: FinanceState;
  setState: (updater: (prev: FinanceState) => FinanceState) => void;
  // Accounts
  addAccount: (a: Omit<Account, "id" | "createdAt" | "updatedAt">) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  deleteAccount: (id: string) => void;
  // Income
  addIncome: (i: Omit<IncomeRecord, "id" | "createdAt" | "updatedAt">) => void;
  updateIncome: (id: string, patch: Partial<IncomeRecord>) => void;
  deleteIncome: (id: string) => void;
  // Expenses
  addExpense: (e: Omit<Expense, "id" | "createdAt" | "updatedAt">) => void;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  // Categories
  addCategory: (c: Omit<ExpenseCategory, "id">) => void;
  deleteCategory: (id: string) => void;
  // Budgets
  upsertBudget: (b: Omit<Budget, "id" | "createdAt" | "updatedAt"> & { id?: string }) => void;
  deleteBudget: (id: string) => void;
  // Bills
  addBill: (b: Omit<Bill, "id" | "createdAt" | "updatedAt">) => void;
  updateBill: (id: string, patch: Partial<Bill>) => void;
  deleteBill: (id: string) => void;
  payBill: (billId: string, amount: number, date: string) => void;
  // Debts
  addDebt: (d: Omit<Debt, "id" | "createdAt" | "updatedAt">) => void;
  updateDebt: (id: string, patch: Partial<Debt>) => void;
  deleteDebt: (id: string) => void;
  payDebt: (debtId: string, amount: number, date: string) => void;
  // Goals
  addGoal: (g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt">) => void;
  updateGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  deleteGoal: (id: string) => void;
  contributeGoal: (goalId: string, amount: number, date: string) => void;
  // Tax
  addTaxPayment: (t: Omit<TaxPayment, "id" | "createdAt">) => void;
  deleteTaxPayment: (id: string) => void;
  // Transfers
  addTransfer: (t: Omit<Transfer, "id" | "createdAt">) => void;
  updateTransfer: (id: string, patch: Partial<Transfer>) => void;
  deleteTransfer: (id: string) => void;
  // Refunds / reversals
  addRefund: (r: Omit<Refund, "id" | "createdAt" | "updatedAt">) => void;
  updateRefund: (id: string, patch: Partial<Refund>) => void;
  deleteRefund: (id: string) => void;
  deleteDebtPayment: (id: string) => void;
  deleteSavingsContribution: (id: string) => void;
  // Preferences
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  // Data
  loadDemo: () => void;
  clearAll: () => void;
  exportData: () => string;
  importData: (json: string) => boolean;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setRawState] = useState<FinanceState>(() => load());

  const setState = useCallback((updater: (prev: FinanceState) => FinanceState) => {
    setRawState((prev) => updater(prev));
  }, []);

  // Cloud sync: load remote per-user state on mount, persist changes (debounced).
  const sync = useCloudSync(state, setState);
  void sync;

  // Apply theme to document
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", state.preferences.theme === "dark");
  }, [state.preferences.theme]);

  const stamp = () => nowISO();

  const value: FinanceContextValue = {
    state,
    setState,
    addAccount: (a) =>
      setState((s) => ({
        ...s,
        accounts: [...s.accounts, { ...a, id: uid(), createdAt: stamp(), updatedAt: stamp() }],
      })),
    updateAccount: (id, patch) =>
      setState((s) => ({
        ...s,
        accounts: s.accounts.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: stamp() } : x)),
      })),
    deleteAccount: (id) =>
      setState((s) => ({ ...s, accounts: s.accounts.filter((x) => x.id !== id) })),

    addIncome: (i) =>
      setState((s) => {
        const rec: IncomeRecord = { ...i, id: uid(), createdAt: stamp(), updatedAt: stamp() };
        let accounts = s.accounts;
        if (i.status === "received" && i.accountId) {
          accounts = accounts.map((a) =>
            a.id === i.accountId
              ? {
                  ...a,
                  currentBalance:
                    a.currentBalance + i.grossAmount - i.taxesWithheld - i.otherDeductions,
                  updatedAt: stamp(),
                }
              : a,
          );
        }
        return { ...s, income: [...s.income, rec], accounts };
      }),
    updateIncome: (id, patch) =>
      setState((s) => {
        const old = s.income.find((x) => x.id === id);
        if (!old) return s;
        const next = { ...old, ...patch, updatedAt: stamp() };
        let accounts = s.accounts;
        // Reverse old effect if it was received
        if (old.status === "received" && old.accountId) {
          accounts = accounts.map((a) =>
            a.id === old.accountId
              ? {
                  ...a,
                  currentBalance:
                    a.currentBalance - (old.grossAmount - old.taxesWithheld - old.otherDeductions),
                  updatedAt: stamp(),
                }
              : a,
          );
        }
        // Apply new effect if received
        if (next.status === "received" && next.accountId) {
          accounts = accounts.map((a) =>
            a.id === next.accountId
              ? {
                  ...a,
                  currentBalance:
                    a.currentBalance +
                    (next.grossAmount - next.taxesWithheld - next.otherDeductions),
                  updatedAt: stamp(),
                }
              : a,
          );
        }
        return { ...s, income: s.income.map((x) => (x.id === id ? next : x)), accounts };
      }),
    deleteIncome: (id) =>
      setState((s) => {
        const old = s.income.find((x) => x.id === id);
        let accounts = s.accounts;
        if (old?.status === "received" && old.accountId) {
          accounts = accounts.map((a) =>
            a.id === old.accountId
              ? {
                  ...a,
                  currentBalance:
                    a.currentBalance - (old.grossAmount - old.taxesWithheld - old.otherDeductions),
                  updatedAt: stamp(),
                }
              : a,
          );
        }
        return { ...s, income: s.income.filter((x) => x.id !== id), accounts };
      }),

    addExpense: (e) =>
      setState((s) => {
        const rec: Expense = { ...e, id: uid(), createdAt: stamp(), updatedAt: stamp() };
        let accounts = s.accounts;
        if (e.accountId) {
          accounts = accounts.map((a) =>
            a.id === e.accountId
              ? { ...a, currentBalance: a.currentBalance - e.amount, updatedAt: stamp() }
              : a,
          );
        }
        return { ...s, expenses: [...s.expenses, rec], accounts };
      }),
    updateExpense: (id, patch) =>
      setState((s) => {
        const old = s.expenses.find((x) => x.id === id);
        if (!old) return s;
        const next = { ...old, ...patch, updatedAt: stamp() };
        let accounts = s.accounts;
        if (old.accountId)
          accounts = accounts.map((a) =>
            a.id === old.accountId
              ? { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: stamp() }
              : a,
          );
        if (next.accountId)
          accounts = accounts.map((a) =>
            a.id === next.accountId
              ? { ...a, currentBalance: a.currentBalance - next.amount, updatedAt: stamp() }
              : a,
          );
        return { ...s, expenses: s.expenses.map((x) => (x.id === id ? next : x)), accounts };
      }),
    deleteExpense: (id) =>
      setState((s) => {
        const old = s.expenses.find((x) => x.id === id);
        let accounts = s.accounts;
        if (old?.accountId) {
          // Bill-linked expenses are only debited when the bill is paid, so
          // only refund them in that case (avoids inflating the account).
          const isBill = !!old.billId;
          const billPaid = isBill && s.bills.find((b) => b.id === old.billId)?.status === "paid";
          if (!isBill || billPaid) {
            accounts = accounts.map((a) =>
              a.id === old.accountId
                ? { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: stamp() }
                : a,
            );
          }
        }
        return { ...s, expenses: s.expenses.filter((x) => x.id !== id), accounts };
      }),

    addCategory: (c) =>
      setState((s) => ({ ...s, categories: [...s.categories, { ...c, id: uid() }] })),
    deleteCategory: (id) =>
      setState((s) => ({ ...s, categories: s.categories.filter((x) => x.id !== id) })),

    upsertBudget: (b) =>
      setState((s) => {
        const existing = b.id
          ? s.budgets.find((x) => x.id === b.id)
          : s.budgets.find((x) => x.year === b.year && x.month === b.month);
        if (existing) {
          return {
            ...s,
            budgets: s.budgets.map((x) =>
              x.id === existing.id ? { ...x, ...b, id: existing.id, updatedAt: stamp() } : x,
            ),
          };
        }
        return {
          ...s,
          budgets: [...s.budgets, { ...b, id: uid(), createdAt: stamp(), updatedAt: stamp() }],
        };
      }),
    deleteBudget: (id) =>
      setState((s) => ({ ...s, budgets: s.budgets.filter((x) => x.id !== id) })),

    addBill: (b) => setState((s) => addBillOp(s, b)),
    updateBill: (id, patch) => setState((s) => updateBillOp(s, id, patch)),
    deleteBill: (id) => setState((s) => deleteBillOp(s, id)),
    payBill: (billId, amount, date) =>
      setState((s) => {
        const bill = s.bills.find((x) => x.id === billId);
        if (!bill) return s;
        const stamp = nowISO();
        let accounts = s.accounts;
        // Debit the account for the payment. The linked expense (created when
        // the bill was added) already records this in spending, so we do NOT
        // create a second expense here — that would double-count.
        if (bill.accountId)
          accounts = accounts.map((a) =>
            a.id === bill.accountId
              ? { ...a, currentBalance: a.currentBalance - amount, updatedAt: stamp }
              : a,
          );
        const linked = s.expenses.find((e) => e.billId === billId);
        const payment: BillPayment = {
          id: uid(),
          billId,
          amount,
          date,
          expenseId: linked?.id ?? null,
          createdAt: stamp,
        };
        const bills = s.bills.map((x) =>
          x.id === billId ? { ...x, status: "paid" as const, updatedAt: stamp } : x,
        );
        return {
          ...s,
          bills,
          billPayments: [...s.billPayments, payment],
          accounts,
        };
      }),

    addDebt: (d) =>
      setState((s) => ({
        ...s,
        debts: [...s.debts, { ...d, id: uid(), createdAt: stamp(), updatedAt: stamp() }],
      })),
    updateDebt: (id, patch) =>
      setState((s) => ({
        ...s,
        debts: s.debts.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: stamp() } : x)),
      })),
    deleteDebt: (id) => setState((s) => ({ ...s, debts: s.debts.filter((x) => x.id !== id) })),
    payDebt: (debtId, amount, date) =>
      setState((s) => {
        const debt = s.debts.find((x) => x.id === debtId);
        if (!debt) return s;
        // Split into interest + principal
        const monthlyRate = debt.apr / 100 / 12;
        const interest = Math.round(debt.currentBalance * monthlyRate);
        const principal = Math.max(0, amount - interest);
        const newBalance = Math.max(0, debt.currentBalance - principal);
        const payment: DebtPayment = {
          id: uid(),
          debtId,
          amount,
          principal,
          interest,
          date,
          createdAt: stamp(),
        };
        let accounts = s.accounts;
        // Find a checking account to debit if not specified
        const debitAcc = accounts.find((a) => a.type === "checking" && a.active);
        if (debitAcc)
          accounts = accounts.map((a) =>
            a.id === debitAcc.id
              ? { ...a, currentBalance: a.currentBalance - amount, updatedAt: stamp() }
              : a,
          );
        const debts = s.debts.map((x) =>
          x.id === debtId ? { ...x, currentBalance: newBalance, updatedAt: stamp() } : x,
        );
        return { ...s, debts, debtPayments: [...s.debtPayments, payment], accounts };
      }),

    addGoal: (g) =>
      setState((s) => ({
        ...s,
        goals: [...s.goals, { ...g, id: uid(), createdAt: stamp(), updatedAt: stamp() }],
      })),
    updateGoal: (id, patch) =>
      setState((s) => ({
        ...s,
        goals: s.goals.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: stamp() } : x)),
      })),
    deleteGoal: (id) => setState((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== id) })),
    contributeGoal: (goalId, amount, date) =>
      setState((s) => {
        const goal = s.goals.find((x) => x.id === goalId);
        if (!goal) return s;
        const goals = s.goals.map((x) =>
          x.id === goalId
            ? {
                ...x,
                currentAmount: x.currentAmount + amount,
                heldAmount: x.heldAmount + amount,
                updatedAt: stamp(),
              }
            : x,
        );
        const contribution: SavingsContribution = {
          id: uid(),
          goalId,
          amount,
          date,
          createdAt: stamp(),
        };
        return { ...s, goals, savingsContributions: [...s.savingsContributions, contribution] };
      }),

    addTaxPayment: (t) =>
      setState((s) => ({
        ...s,
        taxPayments: [...s.taxPayments, { ...t, id: uid(), createdAt: stamp() }],
      })),
    deleteTaxPayment: (id) =>
      setState((s) => ({ ...s, taxPayments: s.taxPayments.filter((x) => x.id !== id) })),

    addTransfer: (t) =>
      setState((s) => {
        const transfer: Transfer = { ...t, id: uid(), createdAt: stamp() };
        const accounts = s.accounts.map((a) => {
          if (a.id === t.fromAccountId)
            return { ...a, currentBalance: a.currentBalance - t.amount, updatedAt: stamp() };
          if (a.id === t.toAccountId)
            return { ...a, currentBalance: a.currentBalance + t.amount, updatedAt: stamp() };
          return a;
        });
        return { ...s, transfers: [...s.transfers, transfer], accounts };
      }),
    updateTransfer: (id, patch) =>
      setState((s) => {
        const old = s.transfers.find((x) => x.id === id);
        if (!old) return s;
        const next = { ...old, ...patch };
        let accounts = s.accounts;
        // Reverse old effect
        accounts = accounts.map((a) => {
          if (a.id === old.fromAccountId)
            return { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: stamp() };
          if (a.id === old.toAccountId)
            return { ...a, currentBalance: a.currentBalance - old.amount, updatedAt: stamp() };
          return a;
        });
        // Apply new effect
        accounts = accounts.map((a) => {
          if (a.id === next.fromAccountId)
            return { ...a, currentBalance: a.currentBalance - next.amount, updatedAt: stamp() };
          if (a.id === next.toAccountId)
            return { ...a, currentBalance: a.currentBalance + next.amount, updatedAt: stamp() };
          return a;
        });
        return { ...s, transfers: s.transfers.map((x) => (x.id === id ? next : x)), accounts };
      }),
    deleteTransfer: (id) =>
      setState((s) => {
        const t = s.transfers.find((x) => x.id === id);
        if (!t) return s;
        const accounts = s.accounts.map((a) => {
          if (a.id === t.fromAccountId)
            return { ...a, currentBalance: a.currentBalance + t.amount, updatedAt: stamp() };
          if (a.id === t.toAccountId)
            return { ...a, currentBalance: a.currentBalance - t.amount, updatedAt: stamp() };
          return a;
        });
        return { ...s, transfers: s.transfers.filter((x) => x.id !== id), accounts };
      }),
    addRefund: (r) => setState((s) => addRefundOp(s, r)),
    updateRefund: (id, patch) => setState((s) => updateRefundOp(s, id, patch)),
    deleteRefund: (id) => setState((s) => deleteRefundOp(s, id)),
    deleteDebtPayment: (id) =>
      setState((s) => {
        const p = s.debtPayments.find((x) => x.id === id);
        if (!p) return s;
        let accounts = s.accounts;
        const debitAcc = accounts.find((a) => a.type === "checking" && a.active);
        if (debitAcc)
          accounts = accounts.map((a) =>
            a.id === debitAcc.id
              ? { ...a, currentBalance: a.currentBalance + p.amount, updatedAt: stamp() }
              : a,
          );
        const debts = s.debts.map((d) =>
          d.id === p.debtId
            ? { ...d, currentBalance: d.currentBalance + p.principal, updatedAt: stamp() }
            : d,
        );
        return {
          ...s,
          debts,
          debtPayments: s.debtPayments.filter((x) => x.id !== id),
          accounts,
        };
      }),
    deleteSavingsContribution: (id) =>
      setState((s) => {
        const c = s.savingsContributions.find((x) => x.id === id);
        if (!c) return s;
        const goals = s.goals.map((g) =>
          g.id === c.goalId
            ? {
                ...g,
                currentAmount: Math.max(0, g.currentAmount - c.amount),
                heldAmount: Math.max(0, g.heldAmount - c.amount),
                updatedAt: stamp(),
              }
            : g,
        );
        return {
          ...s,
          goals,
          savingsContributions: s.savingsContributions.filter((x) => x.id !== id),
        };
      }),

    updatePreferences: (patch) =>
      setState((s) => ({ ...s, preferences: { ...s.preferences, ...patch } })),

    loadDemo: () => setRawState(demoState()),
    clearAll: () => setRawState(emptyState()),
    exportData: () => JSON.stringify(state, null, 2),
    importData: (json) => {
      try {
        const parsed = JSON.parse(json) as FinanceState;
        setRawState({ ...emptyState(), ...parsed });
        return true;
      } catch {
        return false;
      }
    },
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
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
