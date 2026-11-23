// Bill CRUD operations that keep bills and their linked expenses in sync.
// Bills are tracked as expenses so they appear in spending totals, budgets,
// and reports. These helpers perform the combined mutation on a FinanceState
// and return the new state; the store calls them from its action handlers.

import type { FinanceState, Bill, Expense } from "./types";
import { uid, nowISO } from "./money";
import { billToExpense } from "./bill-expense";

export function addBillOp(
  s: FinanceState,
  b: Omit<Bill, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  const bill: Bill = { ...b, id: uid(), createdAt: stamp, updatedAt: stamp };
  const expense = billToExpense(bill, stamp);
  return { ...s, bills: [...s.bills, bill], expenses: [...s.expenses, expense] };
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
  return { ...s, bills: s.bills.map((x) => (x.id === id ? next : x)), expenses };
}

export function deleteBillOp(s: FinanceState, id: string): FinanceState {
  // Remove the bill and its linked expense. Unpaid bills' linked expenses were
  // never debited from an account, so removing them doesn't affect balances.
  const expenses = s.expenses.filter((e) => e.billId !== id);
  return { ...s, bills: s.bills.filter((x) => x.id !== id), expenses };
}
