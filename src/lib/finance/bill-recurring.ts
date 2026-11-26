// Recurring bill occurrence generation.
// Given a recurring bill, compute the next N months of due-date occurrences
// AFTER its current dueDate. Used to auto-generate upcoming bill instances so
// the calendar and Bills page stay populated without manual entry.
//
// Generated occurrences are NEW Bill records (one per future due date) that
// share the source bill's name/payee/amount/frequency but get their own id and
// a dueDate set to the projected date. The original bill is treated as the
// "template" (status stays upcoming) and is NOT re-created. Dedup is enforced
// by checking existing bills for the same name + dueDate before inserting, so
// re-running the generator never duplicates previously generated payments.

import type { Bill, Frequency } from "./types";
import { uid, nowISO } from "./money";
import { isBillPaid } from "./bill-status";

const RECURRING: Frequency[] = [
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
];

export function isRecurringBill(f: Frequency): boolean {
  return RECURRING.includes(f);
}

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function addMonthsISO(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  return toISO(d);
}

/**
 * Returns sorted ISO dates of occurrences AFTER startDate, within the next
 * `months` months, following the bill's frequency cadence.
 *
 * - weekly:       every 7 days
 * - biweekly:     every 14 days
 * - semimonthly:  twice per month — the start day and (start day + 14),
 *                 clamped to each month's length (collisions skipped)
 * - monthly:      same day each month
 * - quarterly:    every 3 months
 * - annual:       every 12 months
 */
export function generateBillOccurrenceDates(
  frequency: Frequency,
  startDate: string,
  months: number,
): string[] {
  if (!isRecurringBill(frequency) || months <= 0) return [];
  const dates: string[] = [];
  const start = new Date(startDate + "T00:00:00");
  const end = new Date(startDate + "T00:00:00");
  end.setMonth(end.getMonth() + months);

  if (frequency === "weekly" || frequency === "biweekly") {
    const step = frequency === "weekly" ? 7 : 14;
    const d = new Date(start);
    d.setDate(d.getDate() + step);
    while (d <= end) {
      dates.push(toISO(d));
      d.setDate(d.getDate() + step);
    }
  } else if (frequency === "semimonthly") {
    const day1 = start.getDate();
    const day2raw = day1 + 14;
    const startMonth = start.getMonth();
    const startYear = start.getFullYear();
    for (let i = 0; i <= months; i++) {
      const m = (startMonth + i) % 12;
      const y = startYear + Math.floor((startMonth + i) / 12);
      const dim = daysInMonth(y, m);
      const d1 = Math.min(day1, dim);
      const d2 = Math.min(day2raw, dim);
      const occ: Date[] = [new Date(y, m, d1)];
      if (d2 !== d1) occ.push(new Date(y, m, d2));
      for (const dd of occ) {
        if (dd > start && dd <= end) dates.push(toISO(dd));
      }
    }
  } else if (frequency === "monthly") {
    let d = addMonthsISO(startDate, 1);
    while (new Date(d + "T00:00:00") <= end) {
      dates.push(d);
      d = addMonthsISO(d, 1);
    }
  } else if (frequency === "quarterly") {
    let d = addMonthsISO(startDate, 3);
    while (new Date(d + "T00:00:00") <= end) {
      dates.push(d);
      d = addMonthsISO(d, 3);
    }
  } else if (frequency === "annual") {
    let d = addMonthsISO(startDate, 12);
    while (new Date(d + "T00:00:00") <= end) {
      dates.push(d);
      d = addMonthsISO(d, 12);
    }
  }

  return dates.sort();
}

export interface GenerateResult {
  created: number;
  skipped: number;
}

/**
 * Generate upcoming bill occurrences for every recurring bill in `bills`,
 * deduped against existing bills by (name + dueDate). Returns the new bills
 * to append plus a summary. Pure function — the store applies the result.
 */
export function generateUpcomingBills(
  bills: Bill[],
  monthsAhead: number,
): { newBills: Bill[]; result: GenerateResult } {
  const now = nowISO();
  const newBills: Bill[] = [];
  let skipped = 0;

  // Index existing (name + dueDate) pairs for O(1) dedup.
  const existing = new Set<string>();
  for (const b of bills) existing.add(`${b.name}|${b.dueDate}`);

  for (const template of bills) {
    if (!isRecurringBill(template.frequency)) continue;
    // Only generate from a bill that is not yet paid/skipped (a live template).
    if (isBillPaid(template) || template.status === "skipped") continue;
    const dates = generateBillOccurrenceDates(template.frequency, template.dueDate, monthsAhead);
    for (const date of dates) {
      const key = `${template.name}|${date}`;
      if (existing.has(key)) {
        skipped++;
        continue;
      }
      existing.add(key);
      newBills.push({
        id: uid(),
        name: template.name,
        payee: template.payee,
        amountDue: template.amountDue,
        dueDate: date,
        frequency: template.frequency,
        categoryId: template.categoryId,
        accountId: template.accountId,
        autopay: template.autopay,
        minimumPayment: template.minimumPayment,
        status: "upcoming",
        reminderDays: template.reminderDays,
        notes: template.notes,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return { newBills, result: { created: newBills.length, skipped } };
}
