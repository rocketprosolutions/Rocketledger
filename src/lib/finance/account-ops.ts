// Account state-transform helpers for the store.
import type { FinanceState, Account } from "./types";
import { uid, nowISO } from "./money";

export function addAccountOp(
  s: FinanceState,
  a: Omit<Account, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  return {
    ...s,
    accounts: [...s.accounts, { ...a, id: uid(), createdAt: stamp, updatedAt: stamp }],
  };
}

export function updateAccountOp(
  s: FinanceState,
  id: string,
  patch: Partial<Account>,
): FinanceState {
  return {
    ...s,
    accounts: s.accounts.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowISO() } : x)),
  };
}

export function deleteAccountOp(s: FinanceState, id: string): FinanceState {
  return { ...s, accounts: s.accounts.filter((x) => x.id !== id) };
}
