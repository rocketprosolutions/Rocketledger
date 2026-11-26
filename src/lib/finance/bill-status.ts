// Bill status derivation: recompute a bill's status from its due date so the
// dashboard stays accurate as days pass, without rewriting stored status.
//
// A bill is only genuinely "paid" when it has a recorded paidDate. A bill
// whose stored status is "paid" but has NO paidDate and whose due date is
// still in the future was marked paid by stale logic (e.g. a bulk "confirm
// all" before paidDate existed) — it is not actually paid, so we derive its
// real status from the due date so it shows up in the Bills list again.

import type { Bill, BillStatus } from "./types";
import { todayISO, daysBetween } from "./money";

/** A bill is genuinely paid only when it carries a paidDate. A "paid" bill
 *  with no paidDate whose due date has already passed is treated as paid
 *  (benefit of the doubt); one whose due date is still in the future is not. */
export function isBillPaid(bill: Bill): boolean {
  if (bill.status !== "paid") return false;
  if (bill.paidDate) return true;
  return daysBetween(todayISO(), bill.dueDate) <= 0;
}

export function billStatus(bill: Bill): BillStatus {
  if (bill.status === "skipped") return "skipped";
  if (bill.status === "paid") {
    // Genuinely paid (paidDate recorded) — trust it.
    if (bill.paidDate) return "paid";
    // Stale "paid" with no paidDate: derive from the due date so future
    // bills reappear as upcoming instead of being hidden as "paid".
    const diff = daysBetween(todayISO(), bill.dueDate);
    if (diff > 3) return "upcoming";
    if (diff > 0) return "due-soon";
    if (diff === 0) return "due-today";
    // Due date already passed — assume it really was paid.
    return "paid";
  }
  const diff = daysBetween(todayISO(), bill.dueDate);
  if (diff < 0) return "overdue";
  if (diff === 0) return "due-today";
  if (diff <= 3) return "due-soon";
  return "upcoming";
}
