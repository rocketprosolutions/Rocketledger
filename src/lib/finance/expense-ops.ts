// Expense state-transform helpers for the store.
import type { FinanceState, Expense } from "./types";
import { uid, nowISO } from "./money";
import { isBillPaid } from "./bill-status";

export function addExpenseOp(
  s: FinanceState,
  e: Omit<Expense, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  const rec: Expense = { ...e, id: uid(), createdAt: stamp, updatedAt: stamp };
  let accounts = s.accounts;
  if (e.accountId) {
    accounts = accounts.map((a) =>
      a.id === e.accountId
        ? { ...a, currentBalance: a.currentBalance - e.amount, updatedAt: stamp }
        : a,
    );
  }
  return { ...s, expenses: [...s.expenses, rec], accounts };
}

export function updateExpenseOp(
  s: FinanceState,
  id: string,
  patch: Partial<Expense>,
): FinanceState {
  const old = s.expenses.find((x) => x.id === id);
  if (!old) return s;
  const next = { ...old, ...patch, updatedAt: nowISO() };
  let accounts = s.accounts;
  if (old.accountId)
    accounts = accounts.map((a) =>
      a.id === old.accountId
        ? { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: nowISO() }
        : a,
    );
  if (next.accountId)
    accounts = accounts.map((a) =>
      a.id === next.accountId
        ? { ...a, currentBalance: a.currentBalance - next.amount, updatedAt: nowISO() }
        : a,
    );
  return { ...s, expenses: s.expenses.map((x) => (x.id === id ? next : x)), accounts };
}

export function deleteExpenseOp(s: FinanceState, id: string): FinanceState {
  const old = s.expenses.find((x) => x.id === id);
  let accounts = s.accounts;
  if (old?.accountId) {
    const isBill = !!old.billId;
    const linked = isBill ? s.bills.find((b) => b.id === old.billId) : undefined;
    const billPaid = linked ? isBillPaid(linked) : false;
    if (!isBill || billPaid) {
      accounts = accounts.map((a) =>
        a.id === old.accountId
          ? { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: nowISO() }
          : a,
      );
    }
  }
  return { ...s, expenses: s.expenses.filter((x) => x.id !== id), accounts };
}
