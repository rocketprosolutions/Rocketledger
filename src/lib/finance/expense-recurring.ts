// Recurring expense occurrence generation.
// Mirrors income-recurring.ts. Given an expense marked `recurring: true`
// with a frequency + start date, compute future transaction dates for the
// next N months. Generated occurrences reuse the original expense's
// amount/category/account/essential flags. Dates exclude the start date
// itself (the original record already covers it) so re-running never
// duplicates.

import type { Frequency, Expense } from "./types";

const RECURRING: Frequency[] = [
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
];

export function isRecurringFrequency(f: Frequency): boolean {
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
 * `months` months, following the given frequency cadence.
 */
export function generateExpenseOccurrenceDates(
  frequency: Frequency,
  startDate: string,
  months: number,
): string[] {
  if (!isRecurringFrequency(frequency) || months <= 0) return [];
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

// Build a dedupe key for generated expense occurrences so re-running the
// generator never creates the same transaction twice.
export function expenseOccurrenceKey(name: string, amountCents: number, dateIso: string): string {
  return `${name.trim().toLowerCase()}|${amountCents}|${dateIso}`;
}

/**
 * Given the current expense list, produce new expense records (without
 * id/createdAt/updatedAt) for every recurring expense's future occurrences
 * within `months`, skipping any that already exist (by name+amount+date).
 */
export function generateRecurringExpenses(
  expenses: Expense[],
  months: number,
): Omit<Expense, "id" | "createdAt" | "updatedAt">[] {
  const existing = new Set(
    expenses.map((e) => expenseOccurrenceKey(e.name, e.amount, e.date)),
  );
  const created: Omit<Expense, "id" | "createdAt" | "updatedAt">[] = [];
  for (const e of expenses) {
    if (!e.recurring) continue;
    const freq = e.recurringFrequency || "monthly";
    if (!isRecurringFrequency(freq)) continue;
    const dates = generateExpenseOccurrenceDates(freq, e.date, months);
    for (const d of dates) {
      const key = expenseOccurrenceKey(e.name, e.amount, d);
      if (existing.has(key)) continue;
      existing.add(key);
      created.push({
        name: e.name,
        amount: e.amount,
        date: d,
        merchant: e.merchant,
        categoryId: e.categoryId,
        subcategory: e.subcategory,
        accountId: e.accountId,
        paymentMethod: e.paymentMethod,
        recurring: true,
        recurringFrequency: freq,
        essential: e.essential,
        notes: e.notes ? `${e.notes} (recurring)` : "Recurring occurrence",
        receiptUrl: null,
        receiptPath: null,
      });
    }
  }
  return created;
}
