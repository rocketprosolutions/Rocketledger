import type { FinanceState } from "./types";
import { availableCash } from "./selectors";
import { lastConfirmedBalance } from "./ledger";

/**
 * The single "cash on hand" figure the dashboard, forecast, and cash-runway
 * cards all share. It prefers the official ledger's confirmed running balance
 * (the "true" cash position that only moves as the user confirms each
 * transaction) and falls back to the raw sum of liquid account balances when
 * the ledger has no confirmed entries yet. Sourcing every cash-based figure
 * from here keeps the dashboard numbers consistent and linked.
 */
export function dashboardCash(state: FinanceState): number {
  const ledgerBalance = lastConfirmedBalance(state);
  const hasConfirmed = (state.confirmedLedgerIds ?? []).length > 0 || state.accounts.length > 0;
  return hasConfirmed && ledgerBalance !== 0 ? ledgerBalance : availableCash(state);
}
