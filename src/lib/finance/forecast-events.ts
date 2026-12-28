// Shared cash-flow forecasting primitives.
//
// Every forward-looking number in RocketLedger (affordability, Safe-to-Spend,
// the dashboard forecast widget, the Cash Flow Forecast page) is built from the
// same event collection and day-by-day replay defined here, so the modules can
// never disagree with one another.
//
// Events are scoped to ONE account: a healthy savings balance can never make a
// checking-account purchase look affordable. Records with no account (debt and
// tax payments) are attributed to the primary checking account, matching the
// ledger's own attribution rule.
//
// Duplicate protection: a bill-linked expense is skipped because the bill row
// already represents that money, and each source record contributes exactly one
// event per date.

import type { FinanceState, Frequency } from "./types";
import { addDays, addMonths, daysBetween, todayISO } from "./money";
import { billStatus } from "./bill-status";
import { generateBillOccurrenceDates, isRecurringBill } from "./bill-recurring";
import { dashboardCash } from "./dashboard-cash";
import { lastConfirmedBalanceForAccount } from "./ledger";

export type ForecastEventKind =
  "income" | "bill" | "debt" | "savings" | "expense" | "transfer" | "tax";

export interface ForecastEvent {
  id: string;
  date: string; // ISO date
  label: string;
  amount: number; // signed cents: + inflow, - outflow
  kind: ForecastEventKind;
}

export interface DailyPoint {
  date: string;
  baseline: number; // balance without the proposed purchase
  withPurchase: number; // balance with the proposed purchase applied
  inflow: number;
  outflow: number;
  purchase: number; // purchase money leaving the account on this day
  events: ForecastEvent[];
}

/** The account a purchase would be paid from when the user hasn't chosen one:
 *  the primary active checking account, then any liquid account. */
export function defaultAccountId(state: FinanceState): string | null {
  const checking = state.accounts.find((a) => a.type === "checking" && a.active);
  if (checking) return checking.id;
  const liquid = state.accounts.find(
    (a) => a.active && (a.type === "savings" || a.type === "cash"),
  );
  if (liquid) return liquid.id;
  return state.accounts[0]?.id ?? null;
}

/** Minimum cash reserve for an account: the account's own reserve when set,
 *  otherwise the global cash-buffer target. */
export function minReserveForAccount(state: FinanceState, accountId: string | null): number {
  const acct = accountId ? state.accounts.find((a) => a.id === accountId) : undefined;
  if (acct && typeof acct.minReserve === "number") return acct.minReserve;
  return state.preferences.cashBufferTarget ?? 0;
}

/** The balance the forecast starts from — "cash as of today".
 *
 *  For a specific account this is that account's ledger running balance (the
 *  same figure the ledger's Running Balance column ends on), falling back to
 *  `currentBalance` only when the account has no ledger rows yet. For "all
 *  accounts" it is the ledger's net running balance.
 *
 *  Using the ledger rather than `currentBalance` is what keeps the dashboard's
 *  Projected Balance consistent with its Running Balance card. `currentBalance`
 *  is only updated on reconcile/adjust, so it drifts away from the ledger — a
 *  stale -$1,032 there produced a projected balance of -$528 next to a ledger
 *  running balance of +$3,063 for the same account.
 */
export function startingBalanceFor(state: FinanceState, accountId: string | null): number {
  if (accountId) {
    const ledger = lastConfirmedBalanceForAccount(state, accountId);
    if (ledger !== null) return ledger;
    const acct = state.accounts.find((a) => a.id === accountId);
    if (acct) return acct.currentBalance;
  }
  return dashboardCash(state);
}

/**
 * Every dated cash movement that will hit `accountId` between `from` and `to`.
 *
 * `includeExpectedIncome` false produces the conservative forecast: expected
 * income is dropped entirely, so affordability can be judged without relying on
 * money that may never arrive.
 *
 * Two rules keep this from double-counting the starting balance:
 *
 *  - Records dated today or earlier are already inside the starting balance
 *    (the ledger counts them), so they are skipped here.
 *  - Records that are settled but dated in the FUTURE — a bill confirmed with a
 *    future paid date, a receipt dated later this month — are NOT in the
 *    starting balance, so they are included on their real date. Skipping them
 *    (as this used to) left that money unaccounted for anywhere.
 */
export function collectAccountEvents(
  state: FinanceState,
  accountId: string | null,
  from: string,
  to: string,
  includeExpectedIncome: boolean,
): ForecastEvent[] {
  const target = accountId ?? defaultAccountId(state);
  const fallback = defaultAccountId(state);
  return collectEvents(
    state,
    from,
    to,
    includeExpectedIncome,
    (id) => (id ?? fallback) === target,
    !fallback || target === fallback,
  );
}

/** Same as `collectAccountEvents`, but across every account. Used by the
 *  dashboard's "All accounts" scope so its projected balance covers exactly the
 *  accounts its running balance covers. */
export function collectAllAccountEvents(
  state: FinanceState,
  from: string,
  to: string,
  includeExpectedIncome: boolean,
): ForecastEvent[] {
  return collectEvents(state, from, to, includeExpectedIncome, () => true, true);
}

function collectEvents(
  state: FinanceState,
  from: string,
  to: string,
  includeExpectedIncome: boolean,
  matches: (id: string | null | undefined) => boolean,
  includeUnattributed: boolean,
): ForecastEvent[] {
  const today = todayISO();
  const inRange = (d: string) => d >= from && d <= to;
  // Settled money dated today or earlier is already inside the starting
  // balance; only strictly-future settled money is a new movement.
  const stillFuture = (d: string) => d > today && d <= to;
  const events: ForecastEvent[] = [];

  // Income. Expected income is a forecast inflow; income already received but
  // dated in the future is a real receipt that hasn't landed yet, so it is
  // included on its actual date.
  for (const i of state.income) {
    if (i.status === "canceled") continue;
    if (!matches(i.accountId)) continue;
    const net = i.grossAmount - i.taxesWithheld - i.otherDeductions;
    if (i.status === "received") {
      const d = i.actualDate || i.expectedDate;
      if (!stillFuture(d)) continue;
      events.push({
        id: `income-${i.id}`,
        date: d,
        label: i.source || "Income",
        amount: net,
        kind: "income",
      });
      continue;
    }
    if (!includeExpectedIncome) continue;
    if (!inRange(i.expectedDate)) continue;
    events.push({
      id: `income-${i.id}`,
      date: i.expectedDate,
      label: i.source || "Expected income",
      amount: net,
      kind: "income",
    });
  }

  // Bills. Unpaid bills are obligations; a bill already paid with a future paid
  // date is a real outflow that hasn't left the account yet.
  for (const b of state.bills) {
    const st = billStatus(b);
    if (st === "skipped") continue;
    if (!matches(b.accountId)) continue;
    if (st === "paid") {
      const d = b.paidDate;
      if (!d || !stillFuture(d)) continue;
      events.push({
        id: `bill-${b.id}`,
        date: d,
        label: b.name,
        amount: -b.amountDue,
        kind: "bill",
      });
      continue;
    }
    if (inRange(b.dueDate)) {
      events.push({
        id: `bill-${b.id}`,
        date: b.dueDate,
        label: b.name,
        amount: -b.amountDue,
        kind: "bill",
      });
    }
    if (isRecurringBill(b.frequency)) {
      const months = Math.min(24, Math.max(1, Math.ceil(daysBetween(b.dueDate, to) / 30) + 1));
      for (const d of generateBillOccurrenceDates(b.frequency, b.dueDate, months)) {
        if (d > to) break;
        if (!inRange(d)) continue;
        events.push({
          id: `bill-${b.id}-${d}`,
          date: d,
          label: b.name,
          amount: -b.amountDue,
          kind: "bill",
        });
      }
    }
  }

  // Planned (future-dated) expenses. Bill-linked expenses are skipped because
  // the bill row above already represents that money, and expenses dated today
  // or earlier are already inside the starting balance.
  for (const e of state.expenses) {
    if (e.billId) continue;
    if (!matches(e.accountId)) continue;
    if (!stillFuture(e.date)) continue;
    events.push({
      id: `expense-${e.id}`,
      date: e.date,
      label: e.name,
      amount: -e.amount,
      kind: "expense",
    });
  }

  // Debt minimum payments debit the primary checking account.
  if (includeUnattributed) {
    for (const d of state.debts) {
      if (d.currentBalance <= 0 || d.minimumPayment <= 0) continue;
      const label = `${d.nickname || d.creditor} minimum payment`;
      if (inRange(d.dueDate)) {
        events.push({
          id: `debt-${d.id}-${d.dueDate}`,
          date: d.dueDate,
          label,
          amount: -d.minimumPayment,
          kind: "debt",
        });
      }
      let next = addMonths(d.dueDate, 1);
      let guard = 0;
      while (next <= to && guard < 24) {
        if (inRange(next)) {
          events.push({
            id: `debt-${d.id}-${next}`,
            date: next,
            label,
            amount: -d.minimumPayment,
            kind: "debt",
          });
        }
        next = addMonths(next, 1);
        guard++;
      }
    }
  }

  // Savings contributions scheduled for the goal's target date.
  for (const g of state.goals) {
    if (g.monthlyContribution <= 0) continue;
    if (g.accountId && !matches(g.accountId)) continue;
    if (!inRange(g.targetDate)) continue;
    events.push({
      id: `goal-${g.id}`,
      date: g.targetDate,
      label: `${g.name} contribution`,
      amount: -g.monthlyContribution,
      kind: "savings",
    });
  }

  // Transfers — only the legs that touch the evaluated account, and only when
  // they haven't already been counted in the starting balance.
  for (const t of state.transfers) {
    if (!stillFuture(t.date)) continue;
    if (matches(t.fromAccountId)) {
      events.push({
        id: `transfer-out-${t.id}`,
        date: t.date,
        label: t.notes ? `Transfer — ${t.notes}` : "Transfer out",
        amount: -t.amount,
        kind: "transfer",
      });
    }
    if (matches(t.toAccountId)) {
      events.push({
        id: `transfer-in-${t.id}`,
        date: t.date,
        label: t.notes ? `Transfer — ${t.notes}` : "Transfer in",
        amount: t.amount,
        kind: "transfer",
      });
    }
  }

  // Estimated tax payments (attributed to the primary checking account).
  if (includeUnattributed) {
    for (const t of state.taxPayments) {
      if (!stillFuture(t.date)) continue;
      events.push({
        id: `tax-${t.id}`,
        date: t.date,
        label: `Estimated tax (${t.type}) ${t.year}`,
        amount: -t.amount,
        kind: "tax",
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Replay events day by day, applying any purchase amounts on their dates. */
export function buildDailySeries(
  starting: number,
  events: ForecastEvent[],
  from: string,
  to: string,
  purchaseByDate: Map<string, number>,
): DailyPoint[] {
  const byDate = new Map<string, ForecastEvent[]>();
  for (const e of events) {
    const arr = byDate.get(e.date);
    if (arr) arr.push(e);
    else byDate.set(e.date, [e]);
  }
  const days = Math.max(1, daysBetween(from, to) + 1);
  const points: DailyPoint[] = [];
  let balance = starting;
  let purchaseSoFar = 0;
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    const dayEvents = byDate.get(date) ?? [];
    let inflow = 0;
    let outflow = 0;
    for (const e of dayEvents) {
      if (e.amount > 0) inflow += e.amount;
      else outflow += -e.amount;
    }
    balance += inflow - outflow;
    const purchase = purchaseByDate.get(date) ?? 0;
    purchaseSoFar += purchase;
    points.push({
      date,
      baseline: balance,
      withPurchase: balance - purchaseSoFar,
      inflow,
      outflow,
      purchase,
      events: dayEvents,
    });
  }
  return points;
}

/** Dates the proposed purchase would debit the account, with the amount on
 *  each. A recurring purchase repeats on its cadence inside the window. */
export function purchaseDatesFor(
  amount: number,
  date: string,
  recurring: boolean,
  frequency: Frequency,
  to: string,
): Map<string, number> {
  const map = new Map<string, number>();
  if (amount <= 0) return map;
  map.set(date, amount);
  if (recurring && isRecurringBill(frequency)) {
    const months = Math.min(24, Math.max(1, Math.ceil(daysBetween(date, to) / 30) + 1));
    for (const d of generateBillOccurrenceDates(frequency, date, months)) {
      if (d > to) break;
      map.set(d, (map.get(d) ?? 0) + amount);
    }
  }
  return map;
}

/** Lowest value of a series plus the date it occurs. */
export function lowestOf(
  points: DailyPoint[],
  key: "baseline" | "withPurchase",
): { amount: number; date: string | null } {
  let amount = Infinity;
  let date: string | null = null;
  for (const p of points) {
    const v = p[key];
    if (v < amount) {
      amount = v;
      date = p.date;
    }
  }
  return { amount: amount === Infinity ? 0 : amount, date };
}

/** Format cents as a plain dollar string for generated explanations. */
export function fmtCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents) / 100;
  return `${sign}$${abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
