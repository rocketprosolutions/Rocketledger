// Transfer & tax state-transform helpers for the store.
import type { FinanceState, Transfer, TaxPayment, ExpenseCategory } from "./types";
import { uid, nowISO } from "./money";

export function addTransferOp(
  s: FinanceState,
  t: Omit<Transfer, "id" | "createdAt">,
): FinanceState {
  const transfer: Transfer = { ...t, id: uid(), createdAt: nowISO() };
  const accounts = s.accounts.map((a) => {
    if (a.id === t.fromAccountId)
      return { ...a, currentBalance: a.currentBalance - t.amount, updatedAt: nowISO() };
    if (a.id === t.toAccountId)
      return { ...a, currentBalance: a.currentBalance + t.amount, updatedAt: nowISO() };
    return a;
  });
  return { ...s, transfers: [...s.transfers, transfer], accounts };
}

export function updateTransferOp(
  s: FinanceState,
  id: string,
  patch: Partial<Transfer>,
): FinanceState {
  const old = s.transfers.find((x) => x.id === id);
  if (!old) return s;
  const next = { ...old, ...patch };
  let accounts = s.accounts;
  accounts = accounts.map((a) => {
    if (a.id === old.fromAccountId)
      return { ...a, currentBalance: a.currentBalance + old.amount, updatedAt: nowISO() };
    if (a.id === old.toAccountId)
      return { ...a, currentBalance: a.currentBalance - old.amount, updatedAt: nowISO() };
    return a;
  });
  accounts = accounts.map((a) => {
    if (a.id === next.fromAccountId)
      return { ...a, currentBalance: a.currentBalance - next.amount, updatedAt: nowISO() };
    if (a.id === next.toAccountId)
      return { ...a, currentBalance: a.currentBalance + next.amount, updatedAt: nowISO() };
    return a;
  });
  return { ...s, transfers: s.transfers.map((x) => (x.id === id ? next : x)), accounts };
}

export function deleteTransferOp(s: FinanceState, id: string): FinanceState {
  const t = s.transfers.find((x) => x.id === id);
  if (!t) return s;
  const accounts = s.accounts.map((a) => {
    if (a.id === t.fromAccountId)
      return { ...a, currentBalance: a.currentBalance + t.amount, updatedAt: nowISO() };
    if (a.id === t.toAccountId)
      return { ...a, currentBalance: a.currentBalance - t.amount, updatedAt: nowISO() };
    return a;
  });
  return { ...s, transfers: s.transfers.filter((x) => x.id !== id), accounts };
}

export function addTaxPaymentOp(
  s: FinanceState,
  t: Omit<TaxPayment, "id" | "createdAt">,
): FinanceState {
  return { ...s, taxPayments: [...s.taxPayments, { ...t, id: uid(), createdAt: nowISO() }] };
}

export function deleteTaxPaymentOp(s: FinanceState, id: string): FinanceState {
  return { ...s, taxPayments: s.taxPayments.filter((x) => x.id !== id) };
}

export function addCategoryOp(s: FinanceState, c: Omit<ExpenseCategory, "id">): FinanceState {
  return { ...s, categories: [...s.categories, { ...c, id: uid() }] };
}

export function deleteCategoryOp(s: FinanceState, id: string): FinanceState {
  return { ...s, categories: s.categories.filter((x) => x.id !== id) };
}
