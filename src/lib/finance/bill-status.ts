// Bill status derivation: recompute a bill's status from its due date so the
// dashboard stays accurate as days pass, without rewriting stored status.

import type { Bill, BillStatus } from "./types";
import { todayISO, daysBetween } from "./money";

export function billStatus(bill: Bill): BillStatus {
  if (bill.status === "paid" || bill.status === "skipped") return bill.status;
  const diff = daysBetween(todayISO(), bill.dueDate);
  if (diff < 0) return "overdue";
  if (diff === 0) return "due-today";
  if (diff <= 3) return "due-soon";
  return "upcoming";
}
