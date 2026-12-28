import type { FinanceState } from "./types";
// From ./cash, not ./selectors: selectors now imports the forecast engine,
// which imports this module — going through selectors would close a cycle.
import { availableCash } from "./cash";
import { lastConfirmedBalance } from "./ledger";

/**
 * The single "cash on hand" figure the dashboard, forecast, and cash-runway
 * cards all share. It prefers the official ledger's running balance (the "true"
 * cash position, which moves as money actually moves — paid bills, received
 * income, recorded expenses) and falls back to the raw sum of liquid account
 * balances when the ledger has nothing settled yet. Sourcing every cash-based
 * figure from here keeps the dashboard numbers consistent and linked.
 */
export function dashboardCash(state: FinanceState): number {
  const ledgerBalance = lastConfirmedBalance(state);
  const hasLedger = state.accounts.length > 0;
  return hasLedger && ledgerBalance !== 0 ? ledgerBalance : availableCash(state);
}
