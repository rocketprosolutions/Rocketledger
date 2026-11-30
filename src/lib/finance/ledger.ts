// Transaction ledger — a unified, chronological log of every financial
// movement across all accounts. Each entry is *derived* from existing
// records (income, expenses, bills, transfers, debt payments, savings
// contributions, tax payments, and balance adjustments) so there is a
// single source of truth and no duplicate storage.
//
// Entries are normalized to a common shape with a signed `delta` (positive
// = money in, negative = money out) relative to the linked account, plus a
// running balance per account when replayed in chronological order.

import type { FinanceState, Account } from "./types";
import { isSameMonth } from "./money";
import { isBillPaid } from "./bill-status";

export type LedgerType =
  | "income"
  | "expense"
  | "bill"
  | "transfer-in"
  | "transfer-out"
  | "debt-payment"
  | "savings"
  | "tax"
  | "refund"
  | "adjustment"
  | "opening";

export interface LedgerEntry {
  id: string;
  type: LedgerType;
  date: string; // ISO date (YYYY-MM-DD)
  description: string;
  category: string;
  accountId: string | null;
  accountName: string | null;
  delta: number; // signed cents relative to the account (in = +, out = -)
  amount: number; // absolute magnitude (always >= 0)
  refId: string; // id of the source record
  runningBalance: number | null; // per-account running balance (filled when replayed)
  netRunningBalance?: number | null; // cumulative net balance across all confirmed entries
  projectedBalance?: number | null; // cumulative balance including ALL entries (confirmed + unconfirmed) — forward-looking
  actualBalance?: number | null; // the real account currentBalance (for reconciliation diff)
  settled?: boolean; // false for scheduled (unpaid) bills / expected income — shown but not counted in balances/totals
  confirmed?: boolean; // true when the user has confirmed this row (only confirmed rows move the running balance)
  displayBalance?: number | null; // running balance accumulated in DISPLAY order (top-to-bottom of the sorted table)
  displayProjectedBalance?: number | null; // projected balance accumulated in DISPLAY order (includes all entries as if settled)
}

const TYPE_META: Record<LedgerType, { label: string; sign: "in" | "out" | "neutral" }> = {
  income: { label: "Income", sign: "in" },
  expense: { label: "Expense", sign: "out" },
  bill: { label: "Bill", sign: "out" },
  "transfer-in": { label: "Transfer In", sign: "in" },
  "transfer-out": { label: "Transfer Out", sign: "out" },
  "debt-payment": { label: "Debt Payment", sign: "out" },
  savings: { label: "Savings", sign: "out" },
  tax: { label: "Tax Payment", sign: "out" },
  refund: { label: "Refund", sign: "in" },
  adjustment: { label: "Adjustment", sign: "neutral" },
  opening: { label: "Opening Balance", sign: "neutral" },
};

export function ledgerTypeLabel(t: LedgerType): string {
  return TYPE_META[t].label;
}
export function ledgerTypeSign(t: LedgerType): "in" | "out" | "neutral" {
  return TYPE_META[t].sign;
}

function accountName(state: FinanceState, id: string | null): string | null {
  if (!id) return null;
  return state.accounts.find((a) => a.id === id)?.name ?? null;
}

/**
 * Build the full ledger from the finance state. Entries are sorted
 * chronologically (then by creation timestamp for same-day stability).
 * Running balances are NOT computed here — call `withRunningBalances`.
 */
export function buildLedger(state: FinanceState): LedgerEntry[] {
  const entries: LedgerEntry[] = [];

  // Opening balances — seed each account at its opening balance date.
  // Use createdAt as the date if balanceAsOf is missing.
  for (const a of state.accounts) {
    entries.push({
      id: `opening-${a.id}`,
      type: "opening",
      date: a.balanceAsOf || a.createdAt.slice(0, 10),
      description: `Opening balance — ${a.name}`,
      category: "Opening",
      accountId: a.id,
      accountName: a.name,
      delta: a.openingBalance,
      amount: Math.abs(a.openingBalance),
      refId: a.id,
      runningBalance: null,
    });
  }

  // Income — include all income records. Received income is a settled inflow;
  // expected/overdue income is shown as "Scheduled" (not yet received) so it
  // still appears in the ledger but doesn't move the running balance.
  for (const i of state.income) {
    if (i.status === "canceled") continue;
    const received = i.status === "received";
    const date = received ? i.actualDate || i.expectedDate : i.expectedDate;
    const net = i.grossAmount - i.taxesWithheld - i.otherDeductions;
    entries.push({
      id: `income-${i.id}`,
      type: "income",
      date,
      description: i.source,
      category: i.category,
      accountId: i.accountId,
      accountName: accountName(state, i.accountId),
      delta: received ? net : 0,
      amount: Math.abs(net),
      refId: i.id,
      runningBalance: null,
      settled: received,
    });
  }

  // Bills — emit a ledger entry for every bill directly from state.bills so
  // bills always appear even if a linked expense was not created. When a
  // linked expense exists, the expense loop below skips it to avoid a
  // duplicate row. Paid bills are settled (counted in balances/totals);
  // unpaid bills are shown as scheduled obligations but excluded from
  // running balances and totals so they don't move cash that hasn't been
  // spent yet.
  for (const b of state.bills) {
    const paid = isBillPaid(b);
    const cat = b.categoryId
      ? (state.categories.find((c) => c.id === b.categoryId)?.name ?? "Bill")
      : "Bill";
    entries.push({
      id: `bill-${b.id}`,
      type: "bill",
      // Once paid, the ledger row shows on the date the bill was actually
      // paid (paidDate), not the original due date.
      date: paid && b.paidDate ? b.paidDate : b.dueDate,
      description: b.name,
      category: cat,
      accountId: b.accountId,
      accountName: accountName(state, b.accountId),
      delta: paid ? -b.amountDue : 0,
      amount: b.amountDue,
      refId: b.id,
      runningBalance: null,
      settled: paid,
    });
  }

  // Expenses — bill-linked expenses are already represented by the bill
  // entry above, so skip them here to avoid duplication. Non-bill expenses
  // are settled outflows.
  for (const e of state.expenses) {
    if (e.billId) continue; // handled via the bill entry above
    entries.push({
      id: `expense-${e.id}`,
      type: "expense",
      date: e.date,
      description: e.name,
      category: state.categories.find((c) => c.id === e.categoryId)?.name ?? "Uncategorized",
      accountId: e.accountId,
      accountName: accountName(state, e.accountId),
      delta: -e.amount,
      amount: e.amount,
      refId: e.id,
      runningBalance: null,
      settled: true,
    });
  }

  // Transfers — two entries (out of source, into destination)
  for (const t of state.transfers) {
    entries.push({
      id: `transfer-out-${t.id}`,
      type: "transfer-out",
      date: t.date,
      description: t.notes ? `Transfer — ${t.notes}` : "Transfer",
      category: "Transfer",
      accountId: t.fromAccountId,
      accountName: accountName(state, t.fromAccountId),
      delta: -t.amount,
      amount: t.amount,
      refId: t.id,
      runningBalance: null,
    });
    entries.push({
      id: `transfer-in-${t.id}`,
      type: "transfer-in",
      date: t.date,
      description: t.notes ? `Transfer — ${t.notes}` : "Transfer",
      category: "Transfer",
      accountId: t.toAccountId,
      accountName: accountName(state, t.toAccountId),
      delta: t.amount,
      amount: t.amount,
      refId: t.id,
      runningBalance: null,
    });
  }

  // Debt payments
  for (const p of state.debtPayments) {
    const debt = state.debts.find((d) => d.id === p.debtId);
    entries.push({
      id: `debt-${p.id}`,
      type: "debt-payment",
      date: p.date,
      description: debt ? `Debt payment — ${debt.nickname}` : "Debt payment",
      category: "Debt Payment",
      accountId: null, // debt payments debit the default checking account
      accountName: null,
      delta: -p.amount,
      amount: p.amount,
      refId: p.id,
      runningBalance: null,
    });
  }

  // Savings contributions
  for (const c of state.savingsContributions) {
    const goal = state.goals.find((g) => g.id === c.goalId);
    entries.push({
      id: `savings-${c.id}`,
      type: "savings",
      date: c.date,
      description: goal ? `Savings — ${goal.name}` : "Savings contribution",
      category: "Savings",
      accountId: goal?.accountId ?? null,
      accountName: accountName(state, goal?.accountId ?? null),
      delta: -c.amount,
      amount: c.amount,
      refId: c.id,
      runningBalance: null,
    });
  }

  // Tax payments
  for (const t of state.taxPayments) {
    entries.push({
      id: `tax-${t.id}`,
      type: "tax",
      date: t.date,
      description: `Tax payment (${t.type}) — ${t.year}`,
      category: "Tax",
      accountId: null,
      accountName: null,
      delta: -t.amount,
      amount: t.amount,
      refId: t.id,
      runningBalance: null,
    });
  }

  // Refunds / reversals — money returned for a prior transaction. These are
  // settled inflows (the cash has come back) and net against spending when
  // linked to an expense category.
  for (const r of state.refunds) {
    const cat = r.categoryId
      ? (state.categories.find((c) => c.id === r.categoryId)?.name ?? "Refund")
      : "Refund";
    const typeLabel = r.billType?.trim()
      ? r.billType.trim()
      : r.kind === "credit"
        ? "Bill Credit"
        : r.kind === "reversal"
          ? "Reversal"
          : "Refund";
    entries.push({
      id: `refund-${r.id}`,
      type: "refund",
      date: r.date,
      description: `${typeLabel} — ${r.description}`,
      category: cat,
      accountId: r.accountId,
      accountName: accountName(state, r.accountId),
      delta: r.amount,
      amount: r.amount,
      refId: r.id,
      runningBalance: null,
      settled: true,
    });
  }

  // Balance adjustments (from snapshots with source "adjustment")
  for (const a of state.accounts) {
    for (const s of a.balanceHistory ?? []) {
      if (s.source !== "adjustment") continue;
      const delta = s.balance - a.currentBalance; // not exact; treat as standalone
      void delta;
      entries.push({
        id: `adj-${s.id}`,
        type: "adjustment",
        date: s.date,
        description: s.note || "Balance adjustment",
        category: "Adjustment",
        accountId: a.id,
        accountName: a.name,
        delta: 0, // adjustment snapshots don't carry a reliable delta here
        amount: 0,
        refId: s.id,
        runningBalance: null,
      });
    }
  }

  // Sort: opening balances first (they seed the running balance), then date
  // asc, then creation-stable tiebreak via id.
  entries.sort((a, b) => {
    if (a.type === "opening" && b.type !== "opening") return -1;
    if (b.type === "opening" && a.type !== "opening") return 1;
    return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
  return entries;
}

/** Intended delta for an entry as if it were confirmed and settled — used for
 *  the forward-looking projected balance. Scheduled entries (expected income,
 *  unpaid bills) carry `delta: 0` in the ledger; their intended effect is
 *  ±amount based on type. */
function projectedDelta(e: LedgerEntry): number {
  if (e.delta !== 0) return e.delta;
  if (e.type === "income") return e.amount;
  if (e.type === "bill") return -e.amount;
  return 0;
}

/**
 * Replay the ledger to compute running balances.
 *
 * Per-account balance: seeded by each account's opening balance, then adjusted
 * by confirmed entries on that account.
 *
 * Net running balance: starts at 0 and only grows as the user CONFIRMS each
 * row. Unconfirmed rows are visible but do not move the balance, so the user
 * must mark each transaction as entered/confirmed before it adjusts the
 * running balance. Opening-balance rows are auto-confirmed (they seed a real
 * balance). Scheduled (unsettled) rows are excluded from the balance entirely.
 *
 * Projected balance: a forward-looking total that includes EVERY entry
 * (confirmed + unconfirmed) as if all were settled — so the user can preview
 * what their balance WILL be once pending transactions clear. Expected income
 * adds its net; unpaid bills subtract their amount.
 *
 * Entries with no accountId (debt/tax payments debiting the default checking
 * account) are attributed to the first active checking account if one exists.
 */
export function withRunningBalances(state: FinanceState, entries: LedgerEntry[]): LedgerEntry[] {
  const balances = new Map<string, number>();
  const defaultChecking = state.accounts.find((a) => a.type === "checking" && a.active);
  const confirmedSet = new Set(state.confirmedLedgerIds ?? []);
  const isConfirmed = (id: string) => id.startsWith("opening-") || confirmedSet.has(id);
  let net = 0;
  let projected = 0;

  return entries.map((e) => {
    let accId = e.accountId;
    if (!accId && (e.type === "debt-payment" || e.type === "tax")) {
      accId = defaultChecking?.id ?? null;
    }
    const confirmed = isConfirmed(e.id);
    // Per-account running balance
    let perAcct: number | null = null;
    if (accId) {
      const prev = balances.get(accId) ?? 0;
      const next =
        e.type === "opening" ? e.delta : !confirmed || e.settled === false ? prev : prev + e.delta;
      balances.set(accId, next);
      perAcct = next;
    }
    // Net running balance: only confirmed + settled entries move it.
    if (confirmed && e.type !== "adjustment" && e.type !== "opening" && e.settled !== false) {
      net += e.delta;
    } else if (confirmed && e.type === "opening") {
      net += e.delta;
    }
    // Projected balance: ALL entries as if confirmed (forward-looking).
    if (e.type !== "adjustment") {
      projected += projectedDelta(e);
    }
    // Actual balance: the real currentBalance of the linked account, for
    // reconciliation comparison against the computed running balance.
    const actual = accId
      ? (state.accounts.find((a) => a.id === accId)?.currentBalance ?? null)
      : null;
    return {
      ...e,
      confirmed,
      runningBalance: perAcct,
      netRunningBalance: net,
      projectedBalance: projected,
      actualBalance: actual,
      accountId: accId ?? e.accountId,
      accountName: e.accountName ?? (accId ? accountName(state, accId) : null),
    };
  });
}

/**
 * The last confirmed net running balance across the full ledger (not filtered).
 * This is the "true" available cash according to the ledger — the figure the
 * dashboard's Available Cash card should show.
 */
export function lastConfirmedBalance(state: FinanceState): number {
  const entries = withRunningBalances(state, buildLedger(state));
  for (let i = entries.length - 1; i >= 0; i--) {
    const nb = entries[i]?.netRunningBalance;
    if (nb !== null && nb !== undefined) return nb;
  }
  return 0;
}

/**
 * Compute a running balance in DISPLAY order (the order the sorted table is
 * rendered in). `netRunningBalance` is accumulated chronologically, but the
 * table sorts confirmed rows above unconfirmed ones — so a confirmed
 * transaction dated LATER can appear above an unconfirmed one dated
 * EARLIER, and the chronological balance would jump backwards down the
 * column. `displayBalance` re-accumulates in the exact visible order so
 * the Running Balance column reads top-to-bottom as the user expects.
 *
 * Only confirmed + settled entries (and opening balances) move the balance,
 * matching the logic in `withRunningBalances`. Unconfirmed/scheduled rows
 * carry the previous balance forward unchanged (displayed as the same value
 * so the user can see what the balance WILL be once pending rows clear).
 */
export function withDisplayBalance(entries: LedgerEntry[]): LedgerEntry[] {
  let bal = 0;
  let proj = 0;
  let started = false;
  return entries.map((e) => {
    if (!started && e.type === "opening") {
      bal = e.delta;
      proj = e.delta;
      started = true;
      return { ...e, displayBalance: bal, displayProjectedBalance: proj };
    }
    // Running balance: only confirmed + settled entries (and openings) move it.
    if (e.confirmed && e.type !== "adjustment" && e.settled !== false) {
      bal += e.delta;
    }
    // Projected balance: ALL entries as if confirmed (forward-looking), so
    // expected income adds +amount, unpaid bills subtract -amount, etc.
    // Match the logic in `projectedDelta` but in display order.
    if (e.type !== "adjustment") {
      if (e.delta !== 0) {
        proj += e.delta;
      } else if (e.type === "income") {
        proj += e.amount;
      } else if (e.type === "bill") {
        proj -= e.amount;
      }
    }
    return { ...e, displayBalance: bal, displayProjectedBalance: proj };
  });
}

export interface LedgerSummary {
  totalIn: number;
  totalOut: number;
  net: number;
  count: number;
}

export function ledgerSummary(entries: LedgerEntry[]): LedgerSummary {
  let totalIn = 0;
  let totalOut = 0;
  let counted = 0;
  for (const e of entries) {
    // Opening balances and manual adjustments seed/reconcile the balance —
    // they are not income or spending, so exclude them from flow totals.
    if (e.type === "opening" || e.type === "adjustment") continue;
    // Transfers move money between your own accounts and net to zero; counting
    // both legs would inflate inflow AND outflow without changing net worth.
    if (e.type === "transfer-in" || e.type === "transfer-out") continue;
    // Scheduled (unsettled) bills / expected income are not yet real cashflow.
    if (e.settled === false) continue;
    // Only confirmed rows move the running balance, so the flow totals must
    // match that same set — otherwise Net Movement disagrees with the
    // Confirmed Balance card whenever unconfirmed rows exist.
    if (e.confirmed === false) continue;
    if (e.delta > 0) totalIn += e.delta;
    else if (e.delta < 0) totalOut += -e.delta;
    counted++;
  }
  return { totalIn, totalOut, net: totalIn - totalOut, count: counted };
}

/** Filter helper for the ledger page. */
export interface LedgerFilters {
  account?: string; // "all" or account id
  types?: LedgerType[]; // empty/undefined = all
  confirmed?: boolean | "all"; // true = only confirmed, false = only unconfirmed, "all" = both
  search?: string;
  from?: string; // ISO date
  to?: string; // ISO date
}

export function filterLedger(entries: LedgerEntry[], f: LedgerFilters): LedgerEntry[] {
  return entries.filter((e) => {
    if (f.account && f.account !== "all" && e.accountId !== f.account) return false;
    if (f.types && f.types.length && !f.types.includes(e.type)) return false;
    if (f.confirmed === true && !e.confirmed) return false;
    if (f.confirmed === false && e.confirmed) return false;
    if (f.search) {
      const q = f.search.toLowerCase();
      const hay = `${e.description} ${e.category} ${e.accountName ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.from && e.date < f.from) return false;
    if (f.to && e.date > f.to) return false;
    return true;
  });
}

/** Per-account movement totals for the current month (for the summary cards). */
export function accountMonthlyMovement(state: FinanceState, account: Account) {
  const { year, month } =
    new Date().getFullYear() === 0
      ? { year: new Date().getFullYear(), month: new Date().getMonth() }
      : { year: new Date().getFullYear(), month: new Date().getMonth() };
  const ledger = buildLedger(state);
  let inflow = 0;
  let outflow = 0;
  for (const e of ledger) {
    if (e.accountId !== account.id) continue;
    if (!isSameMonth(e.date, year, month)) continue;
    if (e.type === "opening" || e.type === "adjustment") continue;
    if (e.delta > 0) inflow += e.delta;
    else if (e.delta < 0) outflow += -e.delta;
  }
  return { inflow, outflow, net: inflow - outflow };
}
