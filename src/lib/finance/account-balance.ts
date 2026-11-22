// Account balance history & reconciliation helpers.
// Pure state transitions used by the Accounts page via the store's exposed
// setState(). Keeping these out of store.tsx avoids bloating the provider.
//
// - addBalanceSnapshot: records a manual balance point for an account
//   (does NOT change currentBalance — just logs a snapshot).
// - reconcileAccount: sets a new currentBalance, logs the difference as a
//   reconciliation snapshot, and updates balanceAsOf.
// - adjustBalance: applies a delta to currentBalance (e.g. interest, fees)
//   and logs an adjustment snapshot.
//
// Snapshots are kept chronological and capped to a reasonable history window.

import type { FinanceState, Account, BalanceSnapshot } from "./types";
import { uid, nowISO, todayISO } from "./money";

const MAX_SNAPSHOTS = 240;

function sortSnaps(a: BalanceSnapshot, b: BalanceSnapshot): number {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
}

function withSnapshot(acc: Account, snap: BalanceSnapshot): Account {
  const history = [...(acc.balanceHistory ?? []), snap].sort(sortSnaps);
  return {
    ...acc,
    balanceHistory: history.slice(-MAX_SNAPSHOTS),
    updatedAt: nowISO(),
  };
}

function mkSnap(
  balance: number,
  source: BalanceSnapshot["source"],
  note?: string,
): BalanceSnapshot {
  return {
    id: uid(),
    date: todayISO(),
    balance,
    note: note ?? "",
    source,
    createdAt: nowISO(),
  };
}

export function addBalanceSnapshot(
  state: FinanceState,
  accountId: string,
  balance: number,
  note?: string,
): FinanceState {
  const snap = mkSnap(balance, "manual", note);
  return {
    ...state,
    accounts: state.accounts.map((a) => (a.id === accountId ? withSnapshot(a, snap) : a)),
  };
}

export function reconcileAccount(
  state: FinanceState,
  accountId: string,
  newBalance: number,
  note?: string,
): FinanceState {
  return {
    ...state,
    accounts: state.accounts.map((a) => {
      if (a.id !== accountId) return a;
      const diff = newBalance - a.currentBalance;
      const snap = mkSnap(
        newBalance,
        "reconciliation",
        note ??
          (diff !== 0
            ? `Reconciled (${diff >= 0 ? "+" : ""}${(diff / 100).toFixed(2)})`
            : "Reconciled"),
      );
      return {
        ...withSnapshot(a, snap),
        currentBalance: newBalance,
        balanceAsOf: todayISO(),
      };
    }),
  };
}

export function adjustBalance(
  state: FinanceState,
  accountId: string,
  delta: number,
  note?: string,
): FinanceState {
  return {
    ...state,
    accounts: state.accounts.map((a) => {
      if (a.id !== accountId) return a;
      const newBalance = a.currentBalance + delta;
      const snap = mkSnap(
        newBalance,
        "adjustment",
        note ?? `Adjustment (${delta >= 0 ? "+" : ""}${(delta / 100).toFixed(2)})`,
      );
      return {
        ...withSnapshot(a, snap),
        currentBalance: newBalance,
        balanceAsOf: todayISO(),
      };
    }),
  };
}

export function deleteSnapshot(
  state: FinanceState,
  accountId: string,
  snapId: string,
): FinanceState {
  return {
    ...state,
    accounts: state.accounts.map((a) =>
      a.id === accountId
        ? { ...a, balanceHistory: (a.balanceHistory ?? []).filter((s) => s.id !== snapId) }
        : a,
    ),
  };
}

// ---- Selectors ----

export interface BalancePoint {
  date: string;
  label: string;
  balance: number;
}

function monthLabel(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Per-account balance history points (snapshots + current), chronological. */
export function accountBalanceHistory(account: Account): BalancePoint[] {
  const snaps = (account.balanceHistory ?? []).slice().sort(sortSnaps);
  const pts: BalancePoint[] = snaps.map((s) => ({
    date: s.date,
    label: monthLabel(s.date),
    balance: s.balance,
  }));
  // Ensure the current balance is represented as the latest point.
  const last = pts[pts.length - 1];
  if (!last || last.balance !== account.currentBalance) {
    pts.push({
      date: account.balanceAsOf || todayISO(),
      label: monthLabel(account.balanceAsOf || todayISO()),
      balance: account.currentBalance,
    });
  }
  return pts;
}

/**
 * Net-worth trend across the last N months. For each month-end in the window,
 * estimate net worth by replaying account snapshots (most recent balance at
 * or before that month-end) plus debt balances. Falls back to current
 * balances when no snapshot history exists, so the trend still renders for
 * accounts the user hasn't reconciled.
 */
export function netWorthTrend(state: FinanceState, months: number): BalancePoint[] {
  const pts: BalancePoint[] = [];
  const today = new Date();
  const isAsset = (a: Account) =>
    ["checking", "savings", "cash", "investment", "retirement", "asset"].includes(a.type);

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i + 1, 0); // month-end
    const iso = d.toISOString().slice(0, 10);

    let assets = 0;
    let liabilities = 0;
    for (const a of state.accounts) {
      if (!a.active || !a.includeInNetWorth) continue;
      const hist = a.balanceHistory ?? [];
      // Most recent snapshot at or before this month-end.
      let bal: number | null = null;
      for (const s of hist.slice().sort(sortSnaps)) {
        if (s.date <= iso) bal = s.balance;
        else break;
      }
      if (bal === null) {
        // No snapshot that early — if the account existed by then, use opening;
        // otherwise skip (account didn't exist yet).
        if (a.createdAt.slice(0, 10) <= iso) bal = a.openingBalance;
        else continue;
      }
      if (isAsset(a)) assets += Math.max(0, bal);
      else liabilities += Math.abs(bal);
    }
    // Debts: approximate by current balance for months without payment history,
    // reduced by principal paid in months up to this point.
    let debtLiab = 0;
    for (const debt of state.debts) {
      const principalPaidBefore = state.debtPayments
        .filter((p) => p.debtId === debt.id && p.date <= iso)
        .reduce((s, p) => s + p.principal, 0);
      const approx = Math.max(0, debt.currentBalance + principalPaidBefore);
      debtLiab += approx;
    }
    liabilities += debtLiab;

    pts.push({
      date: iso,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      balance: assets - liabilities,
    });
  }
  return pts;
}
