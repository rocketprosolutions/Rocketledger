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

/** A bill is genuinely paid ONLY when it carries a real paidDate. A "paid"
 *  status with no paidDate is stale (set by old logic before paidDate existed)
 *  and must never be treated as paid — it is reset to a live status derived
 *  from the due date so it shows up in the Bills list again. */
export function isBillPaid(bill: Bill): boolean {
  return bill.status === "paid" && !!bill.paidDate;
}

export function billStatus(bill: Bill): BillStatus {
  if (bill.status === "skipped") return "skipped";
  // A "paid" status is only honored when it has a real paidDate. Without one
  // it is stale and must be derived from the due date so the bill reappears.
  if (bill.status === "paid" && bill.paidDate) return "paid";
  const diff = daysBetween(todayISO(), bill.dueDate);
  if (diff < 0) return "overdue";
  if (diff === 0) return "due-today";
  if (diff <= 3) return "due-soon";
  return "upcoming";
}
