// Ledger reconciliation helper: compares the computed running balance (from
// confirmed ledger entries) against an account's actual current balance and
// produces a guided adjustment. The user enters what the bank shows; we
// compute the difference and offer to apply it as a balance adjustment.

import type { FinanceState, Account } from "./types";
import { buildLedger, withRunningBalances } from "./ledger";

export interface ReconcileCandidate {
  account: Account;
  computed: number; // ledger running balance for this account
  actual: number; // account.currentBalance
  diff: number; // actual - computed
}

/** Per-account reconciliation candidates, only for active asset accounts. */
export function reconcileCandidates(state: FinanceState): ReconcileCandidate[] {
  const entries = withRunningBalances(state, buildLedger(state));
  const isAsset = (a: Account) =>
    ["checking", "savings", "cash", "investment", "retirement"].includes(a.type);
  return state.accounts
    .filter((a) => a.active && isAsset(a))
    .map((a) => {
      // Last running balance entry on this account.
      let computed = a.openingBalance;
      for (const e of entries) {
        if (e.accountId === a.id && e.runningBalance !== null && e.runningBalance !== undefined) {
          computed = e.runningBalance;
        }
      }
      const actual = a.currentBalance;
      return { account: a, computed, actual, diff: actual - computed };
    })
    .filter((c) => Math.abs(c.diff) >= 1); // only show accounts that are off
}
