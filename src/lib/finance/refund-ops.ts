// Refund / reversal state transitions — pure functions used by the store's
// setState(). A refund is money returned (positive delta on the receiving
// account). It can optionally link to the original expense it reverses so
// reports can net it out.

import type { FinanceState, Refund } from "./types";
import { uid, nowISO } from "./money";

export function addRefundOp(
  state: FinanceState,
  r: Omit<Refund, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const rec: Refund = { ...r, id: uid(), createdAt: nowISO(), updatedAt: nowISO() };
  let accounts = state.accounts;
  if (r.accountId) {
    accounts = accounts.map((a) =>
      a.id === r.accountId
        ? { ...a, currentBalance: a.currentBalance + r.amount, updatedAt: nowISO() }
        : a,
    );
  }
  return { ...state, refunds: [...state.refunds, rec], accounts };
}

export function updateRefundOp(
  state: FinanceState,
  id: string,
  patch: Partial<Refund>,
): FinanceState {
  const old = state.refunds.find((x) => x.id === id);
  if (!old) return state;
  const next = { ...old, ...patch, updatedAt: nowISO() };
  let accounts = state.accounts;
  if (old.accountId)
    accounts = accounts.map((a) =>
      a.id === old.accountId
        ? { ...a, currentBalance: a.currentBalance - old.amount, updatedAt: nowISO() }
        : a,
    );
  if (next.accountId)
    accounts = accounts.map((a) =>
      a.id === next.accountId
        ? { ...a, currentBalance: a.currentBalance + next.amount, updatedAt: nowISO() }
        : a,
    );
  return { ...state, refunds: state.refunds.map((x) => (x.id === id ? next : x)), accounts };
}

export function deleteRefundOp(state: FinanceState, id: string): FinanceState {
  const old = state.refunds.find((x) => x.id === id);
  let accounts = state.accounts;
  if (old?.accountId) {
    accounts = accounts.map((a) =>
      a.id === old.accountId
        ? { ...a, currentBalance: a.currentBalance - old.amount, updatedAt: nowISO() }
        : a,
    );
  }
  return { ...state, refunds: state.refunds.filter((x) => x.id !== id), accounts };
}
