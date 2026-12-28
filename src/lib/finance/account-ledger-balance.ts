// Per-account balances derived from the ledger.
//
// `Account.currentBalance` is a stored field that only moves when you reconcile
// an account by hand. The ledger is the real source of truth: it replays opening
// balances plus every settled transaction. Reading `currentBalance` for the
// dashboard's Net Worth / Total Savings cards therefore reported $0 for accounts
// whose money had all arrived through the ledger — the cards disagreed with the
// Running Balance card sitting next to them.
//
// These helpers give every "what is this account worth?" question one answer:
// the ledger's running balance for that account, falling back to the stored
// `currentBalance` only when the ledger has no rows for it at all.

import type { FinanceState } from "./types";
import { buildLedger, withRunningBalances } from "./ledger";

/** Ledger running balance per account id, from a single ledger pass. */
export function ledgerBalanceByAccount(state: FinanceState): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of withRunningBalances(state, buildLedger(state))) {
    if (!e.accountId) continue;
    const rb = e.runningBalance;
    if (rb === null || rb === undefined) continue;
    out.set(e.accountId, rb);
  }
  return out;
}

/** One account's balance: ledger running balance, else stored currentBalance. */
export function accountLedgerBalance(state: FinanceState, accountId: string): number {
  const ledger = ledgerBalanceByAccount(state).get(accountId);
  if (ledger !== undefined) return ledger;
  return state.accounts.find((a) => a.id === accountId)?.currentBalance ?? 0;
}
