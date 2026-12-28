import type { FinanceState } from "./types";
import { ledgerBalanceByAccount } from "./account-ledger-balance";

/**
 * Liquid cash only: checking + savings + cash (not investments/retirement).
 *
 * Balances come from the ledger (opening balances plus settled transactions),
 * not the stored `currentBalance`, so this agrees with the ledger's running
 * balance. `currentBalance` is only a fallback for accounts the ledger has no
 * rows for yet.
 *
 * This lives in its own module rather than in `selectors.ts` so that
 * `dashboard-cash.ts` can read it without importing `selectors.ts` — which now
 * imports the forecast engine, and the forecast engine imports
 * `dashboard-cash.ts`. Keeping the primitive here breaks that cycle.
 */
export function availableCash(state: FinanceState): number {
  const ledger = ledgerBalanceByAccount(state);
  return state.accounts
    .filter((a) => a.active && ["checking", "savings", "cash"].includes(a.type))
    .reduce((s, a) => s + (ledger.get(a.id) ?? a.currentBalance), 0);
}
