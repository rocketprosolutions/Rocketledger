// Bill CRUD operations that keep bills and their linked expenses in sync.
// Bills are tracked as expenses so they appear in spending totals, budgets,
// and reports. These helpers perform the combined mutation on a FinanceState
// and return the new state; the store calls them from its action handlers.

import type { FinanceState, Bill, Expense } from "./types";
import { uid, nowISO } from "./money";
import { billToExpense } from "./bill-expense";
import { isBillPaid } from "./bill-status";

export function addBillOp(
  s: FinanceState,
  b: Omit<Bill, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  const { paidDate, ...billFields } = b;
  const bill: Bill = {
    ...billFields,
    paidDate: null,
    id: uid(),
    createdAt: stamp,
    updatedAt: stamp,
  };
  const expense = billToExpense(bill, stamp);
  let next: FinanceState = {
    ...s,
    bills: [...s.bills, bill],
    expenses: [...s.expenses, expense],
  };
  // If a paidDate was provided, immediately mark the bill as paid — this
  // mirrors the ledger confirm path (debits the account, records a
  // BillPayment, and adds the bill to confirmedLedgerIds) so the ledger
  // shows it as confirmed on the correct date without requiring a separate
  // confirm step.
  if (paidDate) {
    next = payBillOp(next, bill.id, b.amountDue, paidDate);
  }
  return next;
}

export function updateBillOp(s: FinanceState, id: string, patch: Partial<Bill>): FinanceState {
  const bill = s.bills.find((x) => x.id === id);
  if (!bill) return s;
  const stamp = nowISO();
  const next: Bill = { ...bill, ...patch, updatedAt: stamp };
  // Keep the linked expense in sync with the bill (amount, date, name, account).
  const expenses = s.expenses.map((e): Expense =>
    e.billId === id
      ? {
          ...e,
          amount: next.amountDue,
          date: next.dueDate,
          name: next.name,
          merchant: next.payee,
          accountId: next.accountId,
          categoryId: next.categoryId || e.categoryId,
          updatedAt: stamp,
        }
      : e,
  );
  let result: FinanceState = {
    ...s,
    bills: s.bills.map((x) => (x.id === id ? next : x)),
    expenses,
  };
  // Handle payment transitions when a paidDate is set or cleared from the
  // bill dialog. This mirrors the ledger confirm/unconfirm paths so the
  // account balance and confirmedLedgerIds stay in sync.
  const wasPaid = isBillPaid(bill);
  const willBePaid = !!next.paidDate && next.status === "paid";
  if (willBePaid && wasPaid && bill.paidDate !== next.paidDate) {
    // Already paid, date changed — reverse old payment and re-apply.
    result = unpayBillOp(result, id);
    result = payBillOp(result, id, next.amountDue, next.paidDate!);
  } else if (willBePaid && !wasPaid) {
    // Newly paid.
    result = payBillOp(result, id, next.amountDue, next.paidDate!);
  } else if (!willBePaid && wasPaid) {
    // Unpaid — reverse the payment.
    result = unpayBillOp(result, id);
  }
  return result;
}

export function deleteBillOp(s: FinanceState, id: string): FinanceState {
  // Remove the bill and its linked expense. Unpaid bills' linked expenses were
  // never debited from an account, so removing them doesn't affect balances.
  const expenses = s.expenses.filter((e) => e.billId !== id);
  return { ...s, bills: s.bills.filter((x) => x.id !== id), expenses };
}

/**
 * Mark a bill paid from the Bills page. This mirrors the ledger-confirm path:
 * it sets the bill status to "paid" with a paidDate, debits the account,
 * records a BillPayment, AND adds the bill's ledger id to confirmedLedgerIds
 * so the ledger shows the green check and the running balance moves. Without
 * the confirmedLedgerIds update, the Bills page would show "paid" while the
 * ledger still treated the bill as unconfirmed — the two views disagreed.
 */
export function payBillOp(
  s: FinanceState,
  billId: string,
  amount: number,
  date: string,
): FinanceState {
  const bill = s.bills.find((x) => x.id === billId);
  if (!bill || isBillPaid(bill)) return s;
  const stamp = nowISO();
  let accounts = s.accounts;
  // Debit the account for the payment. The linked expense (created when the
  // bill was added) already records this in spending, so we do NOT create a
  // second expense here — that would double-count.
  if (bill.accountId)
    accounts = accounts.map((a) =>
      a.id === bill.accountId
        ? { ...a, currentBalance: a.currentBalance - amount, updatedAt: stamp }
        : a,
    );
  const linked = s.expenses.find((e) => e.billId === billId);
  const payment = {
    id: uid(),
    billId,
    amount,
    date,
    expenseId: linked?.id ?? null,
    createdAt: stamp,
  };
  const bills = s.bills.map((x) =>
    x.id === billId ? { ...x, status: "paid" as const, paidDate: date, updatedAt: stamp } : x,
  );
  const confirmedSet = new Set(s.confirmedLedgerIds ?? []);
  confirmedSet.add(`bill-${billId}`);
  return {
    ...s,
    bills,
    billPayments: [...s.billPayments, payment],
    accounts,
    confirmedLedgerIds: [...confirmedSet],
  };
}

/** Reverse a bill payment — credits the account back, removes the
 *  BillPayment records, clears paidDate/status, and removes the bill from
 *  confirmedLedgerIds. Mirrors applyUnconfirm but also reverses the
 *  account debit that payBillOp performed. */
export function unpayBillOp(s: FinanceState, billId: string): FinanceState {
  const bill = s.bills.find((x) => x.id === billId);
  if (!bill || !isBillPaid(bill)) return s;
  const stamp = nowISO();
  const payments = s.billPayments.filter((p) => p.billId === billId);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  let accounts = s.accounts;
  if (bill.accountId && totalPaid > 0) {
    accounts = accounts.map((a) =>
      a.id === bill.accountId
        ? { ...a, currentBalance: a.currentBalance + totalPaid, updatedAt: stamp }
        : a,
    );
  }
  const bills = s.bills.map((x) =>
    x.id === billId ? { ...x, status: "upcoming" as const, paidDate: null, updatedAt: stamp } : x,
  );
  const confirmedSet = new Set(s.confirmedLedgerIds ?? []);
  confirmedSet.delete(`bill-${billId}`);
  return {
    ...s,
    bills,
    accounts,
    billPayments: s.billPayments.filter((p) => p.billId !== billId),
    confirmedLedgerIds: [...confirmedSet],
  };
}
