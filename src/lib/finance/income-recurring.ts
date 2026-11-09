// Recurring income occurrence generation.
// Given a single income record's frequency + start date, compute the future
// expected-payment dates for the next N months. Generated occurrences are
// always "expected" status — never counted as received cash until the user
// marks them received. Dates exclude the start date itself (the original
// record already covers it) so re-running never duplicates.

import type { Frequency } from "./types";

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
  // month is 0-based; day 0 of next month = last day of this month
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
 *
 * - weekly:     every 7 days
 * - biweekly:   every 14 days
 * - semimonthly: twice per month — the start day and (start day + 14),
 *                clamped to each month's length (collisions skipped)
 * - monthly:    same day each month
 * - quarterly:  every 3 months
 * - annual:     every 12 months
 */
export function generateOccurrenceDates(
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
