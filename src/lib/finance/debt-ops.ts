// Debt state-transform helpers for the store.
import type { FinanceState, Debt, DebtPayment } from "./types";
import { uid, nowISO } from "./money";

export function addDebtOp(
  s: FinanceState,
  d: Omit<Debt, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  return { ...s, debts: [...s.debts, { ...d, id: uid(), createdAt: stamp, updatedAt: stamp }] };
}

export function updateDebtOp(s: FinanceState, id: string, patch: Partial<Debt>): FinanceState {
  return {
    ...s,
    debts: s.debts.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowISO() } : x)),
  };
}

export function deleteDebtOp(s: FinanceState, id: string): FinanceState {
  return { ...s, debts: s.debts.filter((x) => x.id !== id) };
}

export function payDebtOp(
  s: FinanceState,
  debtId: string,
  amount: number,
  date: string,
): FinanceState {
  const debt = s.debts.find((x) => x.id === debtId);
  if (!debt) return s;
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
    createdAt: nowISO(),
  };
  let accounts = s.accounts;
  const debitAcc = accounts.find((a) => a.type === "checking" && a.active);
  if (debitAcc)
    accounts = accounts.map((a) =>
      a.id === debitAcc.id
        ? { ...a, currentBalance: a.currentBalance - amount, updatedAt: nowISO() }
        : a,
    );
  const debts = s.debts.map((x) =>
    x.id === debtId ? { ...x, currentBalance: newBalance, updatedAt: nowISO() } : x,
  );
  return { ...s, debts, debtPayments: [...s.debtPayments, payment], accounts };
}

export function deleteDebtPaymentOp(s: FinanceState, id: string): FinanceState {
  const p = s.debtPayments.find((x) => x.id === id);
  if (!p) return s;
  let accounts = s.accounts;
  const debitAcc = accounts.find((a) => a.type === "checking" && a.active);
  if (debitAcc)
    accounts = accounts.map((a) =>
      a.id === debitAcc.id
        ? { ...a, currentBalance: a.currentBalance + p.amount, updatedAt: nowISO() }
        : a,
    );
  const debts = s.debts.map((d) =>
    d.id === p.debtId
      ? { ...d, currentBalance: d.currentBalance + p.principal, updatedAt: nowISO() }
      : d,
  );
  return { ...s, debts, debtPayments: s.debtPayments.filter((x) => x.id !== id), accounts };
}

/** Patch a recorded payment (the ledger's inline date edit). Amount, principal
 *  and interest are not patchable here — they are already reflected in the
 *  debt balance and the debited account, so changing them would desync both. */
export function updateDebtPaymentOp(
  s: FinanceState,
  id: string,
  patch: Partial<Omit<DebtPayment, "id" | "debtId" | "createdAt">>,
): FinanceState {
  return {
    ...s,
    debtPayments: s.debtPayments.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  };
}
