// Forward-looking dashboard metrics derived from the shared forecast engine.
//
// Safe-to-Spend answers "how much can I spend right now and still be fine for
// the rest of the window?" — it is the headroom above the minimum reserve at the
// LOWEST projected balance, not the ending balance. Net Pending Movement is the
// gap between the running balance and the projected balance, broken into
// expected inflows and scheduled outflows.

import type { FinanceState } from "./types";
import { addDays, todayISO } from "./money";
import {
  buildDailySeries,
  collectAccountEvents,
  collectAllAccountEvents,
  defaultAccountId,
  lowestOf,
  minReserveForAccount,
  startingBalanceFor,
  type DailyPoint,
  type ForecastEvent,
} from "./forecast-events";

export interface SafeToSpendResult {
  amount: number;
  starting: number;
  ending: number;
  lowest: number;
  lowestDate: string | null;
  accountId: string | null;
  accountName: string | null;
  minReserve: number;
  horizonDays: number;
  series: DailyPoint[];
}

/** Safe-to-Spend: the largest additional immediate expense that keeps the
 *  balance at or above the reserve on every day of the window. */
export function safeToSpend(
  state: FinanceState,
  opts: {
    accountId?: string | null;
    horizonDays?: number;
    // null / undefined both mean "use the account's own reserve, then the
    // global cash-buffer target" — callers pass null when the user hasn't
    // overridden the reserve.
    minReserve?: number | null;
    includeExpectedIncome?: boolean;
    // Forecast across every account instead of one. The dashboard's "All
    // accounts" scope sets this so its projected balance covers the same
    // accounts as its running balance.
    allAccounts?: boolean;
  } = {},
): SafeToSpendResult {
  const today = todayISO();
  const horizonDays = Math.min(365, Math.max(1, opts.horizonDays ?? 30));
  const allAccounts = opts.allAccounts ?? false;
  const accountId = allAccounts ? null : (opts.accountId ?? defaultAccountId(state));
  const minReserve = opts.minReserve ?? minReserveForAccount(state, accountId);
  const includeExpectedIncome = opts.includeExpectedIncome ?? true;
  const windowEnd = addDays(today, horizonDays - 1);
  const starting = startingBalanceFor(state, accountId);
  const events = allAccounts
    ? collectAllAccountEvents(state, today, windowEnd, includeExpectedIncome)
    : collectAccountEvents(state, accountId, today, windowEnd, includeExpectedIncome);
  const series = buildDailySeries(starting, events, today, windowEnd, new Map());
  const lowest = lowestOf(series, "baseline");
  const account = accountId ? state.accounts.find((a) => a.id === accountId) : undefined;
  return {
    amount: Math.max(0, lowest.amount - minReserve),
    starting,
    ending: series.length ? (series[series.length - 1]?.baseline ?? starting) : starting,
    lowest: lowest.amount,
    lowestDate: lowest.date,
    accountId,
    accountName: allAccounts ? "All accounts" : (account?.name ?? null),
    minReserve,
    horizonDays,
    series,
  };
}

export interface NetPendingResult {
  inflow: number;
  outflow: number;
  net: number;
  running: number;
  projected: number;
  inflowItems: ForecastEvent[];
  outflowItems: ForecastEvent[];
  windowEnd: string;
}

/** Net pending movement over the window: expected inflows minus scheduled
 *  outflows. `projected` is the running balance plus that movement. */
export function netPendingMovement(
  state: FinanceState,
  opts: { accountId?: string | null; horizonDays?: number; allAccounts?: boolean } = {},
): NetPendingResult {
  const today = todayISO();
  const horizonDays = Math.min(365, Math.max(1, opts.horizonDays ?? 30));
  const allAccounts = opts.allAccounts ?? false;
  const accountId = allAccounts ? null : (opts.accountId ?? defaultAccountId(state));
  const windowEnd = addDays(today, horizonDays - 1);
  const events = allAccounts
    ? collectAllAccountEvents(state, today, windowEnd, true)
    : collectAccountEvents(state, accountId, today, windowEnd, true);
  const inflowItems = events.filter((e) => e.amount > 0);
  const outflowItems = events.filter((e) => e.amount < 0);
  const inflow = inflowItems.reduce((s, e) => s + e.amount, 0);
  const outflow = outflowItems.reduce((s, e) => s - e.amount, 0);
  const running = startingBalanceFor(state, accountId);
  return {
    inflow,
    outflow,
    net: inflow - outflow,
    running,
    projected: running + inflow - outflow,
    inflowItems,
    outflowItems,
    windowEnd,
  };
}
