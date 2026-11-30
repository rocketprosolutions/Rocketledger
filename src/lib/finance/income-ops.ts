// Income state-transform helpers for the store.
import type { FinanceState, IncomeRecord } from "./types";
import { uid, nowISO } from "./money";

export function addIncomeOp(
  s: FinanceState,
  i: Omit<IncomeRecord, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  const rec: IncomeRecord = { ...i, id: uid(), createdAt: stamp, updatedAt: stamp };
  let accounts = s.accounts;
  if (i.status === "received" && i.accountId) {
    accounts = accounts.map((a) =>
      a.id === i.accountId
        ? {
            ...a,
            currentBalance: a.currentBalance + i.grossAmount - i.taxesWithheld - i.otherDeductions,
            updatedAt: stamp,
          }
        : a,
    );
  }
  return { ...s, income: [...s.income, rec], accounts };
}

export function updateIncomeOp(
  s: FinanceState,
  id: string,
  patch: Partial<IncomeRecord>,
): FinanceState {
  const old = s.income.find((x) => x.id === id);
  if (!old) return s;
  const next = { ...old, ...patch, updatedAt: nowISO() };
  let accounts = s.accounts;
  if (old.status === "received" && old.accountId) {
    accounts = accounts.map((a) =>
      a.id === old.accountId
        ? {
            ...a,
            currentBalance:
              a.currentBalance - (old.grossAmount - old.taxesWithheld - old.otherDeductions),
            updatedAt: nowISO(),
          }
        : a,
    );
  }
  if (next.status === "received" && next.accountId) {
    accounts = accounts.map((a) =>
      a.id === next.accountId
        ? {
            ...a,
            currentBalance:
              a.currentBalance + (next.grossAmount - next.taxesWithheld - next.otherDeductions),
            updatedAt: nowISO(),
          }
        : a,
    );
  }
  return { ...s, income: s.income.map((x) => (x.id === id ? next : x)), accounts };
}

export function deleteIncomeOp(s: FinanceState, id: string): FinanceState {
  const old = s.income.find((x) => x.id === id);
  let accounts = s.accounts;
  if (old?.status === "received" && old.accountId) {
    accounts = accounts.map((a) =>
      a.id === old.accountId
        ? {
            ...a,
            currentBalance:
              a.currentBalance - (old.grossAmount - old.taxesWithheld - old.otherDeductions),
            updatedAt: nowISO(),
          }
        : a,
    );
  }
  return { ...s, income: s.income.filter((x) => x.id !== id), accounts };
}
