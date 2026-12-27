// "Where you are today" — the ledger's position as of today.
//
// The ledger is one long chronological log, so answering "where are we right
// now?" means splitting it at today's date:
//
//   cleared today   — rows dated today whose money has actually moved
//   pending today   — rows dated today that are still scheduled (expected
//                     income, unpaid bills) and have not moved cash yet
//   overdue         — scheduled rows dated BEFORE today that never cleared
//   upcoming        — scheduled rows inside the next N days
//
// Every figure is derived from the same entries the ledger table renders, so
// this panel can never disagree with the rows below it. Nothing here is stored.

import type { FinanceState } from "./types";
import { buildLedger, projectedDelta, withRunningBalances, type LedgerEntry } from "./ledger";
import { addDays, todayISO } from "./money";

export interface TodayPosition {
  today: string;
  windowDays: number;
  windowEnd: string;
  /** Settled net balance as of today — the "where we are" number. */
  balanceToday: number;
  /** Money that actually moved today (transfers excluded — they net to zero). */
  clearedTodayIn: number;
  clearedTodayOut: number;
  clearedTodayNet: number;
  clearedTodayCount: number;
  /** Scheduled rows dated today. */
  pendingToday: LedgerEntry[];
  pendingTodayNet: number;
  /** Scheduled rows dated before today that never cleared. */
  overdue: LedgerEntry[];
  overdueNet: number;
  /** Scheduled rows dated after today, inside the window. */
  upcoming: LedgerEntry[];
  upcomingNet: number;
  /** Balance once everything due up to and including today clears. */
  balanceIfCleared: number;
  /** Balance at the end of the upcoming window if all scheduled rows clear. */
  projectedAtWindowEnd: number;
  /** Month-to-date settled flow (transfers and adjustments excluded). */
  monthIn: number;
  monthOut: number;
  monthNet: number;
  /** How far through the month today is, 0-100. */
  monthProgress: number;
  settledCount: number;
  pendingCount: number;
  hasData: boolean;
}

/** Rows that are neither income nor spending — they seed or correct a balance. */
function isFlowless(e: LedgerEntry): boolean {
  return (
    e.type === "opening" ||
    e.type === "adjustment" ||
    e.type === "transfer-in" ||
    e.type === "transfer-out"
  );
}

export function todayPosition(
  state: FinanceState,
  windowDays = 7,
  today = todayISO(),
): TodayPosition {
  const entries = withRunningBalances(state, buildLedger(state));
  const windowEnd = addDays(today, windowDays);
  const monthStart = `${today.slice(0, 8)}01`;

  let balanceToday = 0;
  let clearedTodayIn = 0;
  let clearedTodayOut = 0;
  let clearedTodayCount = 0;
  let monthIn = 0;
  let monthOut = 0;
  let settledCount = 0;
  let pendingCount = 0;
  const pendingToday: LedgerEntry[] = [];
  const overdue: LedgerEntry[] = [];
  const upcoming: LedgerEntry[] = [];

  for (const e of entries) {
    const counts = e.counts ?? e.settled !== false;
    if (counts) settledCount++;
    else pendingCount++;

    // Cumulative net at the last counting row dated on or before today.
    if (counts && e.date <= today) {
      balanceToday = e.netRunningBalance ?? balanceToday;
    }

    if (!counts) {
      if (e.date < today) overdue.push(e);
      else if (e.date === today) pendingToday.push(e);
      else if (e.date <= windowEnd) upcoming.push(e);
      continue;
    }

    if (isFlowless(e)) continue;
    if (e.date === today) {
      clearedTodayCount++;
      if (e.delta > 0) clearedTodayIn += e.delta;
      else if (e.delta < 0) clearedTodayOut += -e.delta;
    }
    if (e.date >= monthStart && e.date <= today) {
      if (e.delta > 0) monthIn += e.delta;
      else if (e.delta < 0) monthOut += -e.delta;
    }
  }

  const sum = (rows: LedgerEntry[]) => rows.reduce((acc, e) => acc + projectedDelta(e), 0);
  const pendingTodayNet = sum(pendingToday);
  const overdueNet = sum(overdue);
  const upcomingNet = sum(upcoming);

  const dayOfMonth = Number(today.slice(8, 10));
  const daysInMonth = new Date(
    Number(today.slice(0, 4)),
    Number(today.slice(5, 7)),
    0,
  ).getDate();

  return {
    today,
    windowDays,
    windowEnd,
    balanceToday,
    clearedTodayIn,
    clearedTodayOut,
    clearedTodayNet: clearedTodayIn - clearedTodayOut,
    clearedTodayCount,
    pendingToday,
    pendingTodayNet,
    overdue,
    overdueNet,
    upcoming,
    upcomingNet,
    balanceIfCleared: balanceToday + overdueNet + pendingTodayNet,
    projectedAtWindowEnd: balanceToday + overdueNet + pendingTodayNet + upcomingNet,
    monthIn,
    monthOut,
    monthNet: monthIn - monthOut,
    monthProgress: daysInMonth > 0 ? Math.min(100, (dayOfMonth / daysInMonth) * 100) : 0,
    settledCount,
    pendingCount,
    hasData: entries.length > 0,
  };
}
