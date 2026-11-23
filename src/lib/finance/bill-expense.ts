import type { Bill, Expense } from "./types";
import { uid } from "./money";

/**
 * Build the expense record linked to a bill. Bills are tracked as expenses so
 * they appear in spending totals, budgets, and reports. The expense is dated to
 * the bill's due date and linked back via `billId` so the bills page and store
 * can keep the two in sync and avoid double-counting.
 *
 * This helper does NOT debit any account — debiting happens when the bill is
 * marked paid (see `payBill` in the store), so Available Cash stays accurate
 * until the obligation is actually settled.
 */
export function billToExpense(bill: Bill, stamp: string): Expense {
  const recurring = bill.frequency !== "one-time" && bill.frequency !== "irregular";
  const base: Expense = {
    id: uid(),
    name: bill.name,
    amount: bill.amountDue,
    date: bill.dueDate,
    merchant: bill.payee,
    categoryId: bill.categoryId || "cat-misc",
    subcategory: "",
    accountId: bill.accountId,
    paymentMethod: bill.autopay ? "Autopay" : "Bill Payment",
    recurring,
    essential: true,
    notes: `Bill: ${bill.name}`,
    billId: bill.id,
    createdAt: stamp,
    updatedAt: stamp,
  };
  // Only set recurringFrequency when recurring (exactOptionalPropertyTypes).
  if (recurring) base.recurringFrequency = bill.frequency;
  return base;
}
