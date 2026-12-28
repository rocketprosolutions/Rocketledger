import type { FinanceState } from "./types";
// From ./cash, not ./selectors: selectors now imports the forecast engine,
// which imports this module — going through selectors would close a cycle.
import { availableCash } from "./cash";
import { lastConfirmedBalance } from "./ledger";

/**
 * The single "cash on hand" figure the dashboard, forecast, and cash-runway
 * cards all share. It is the official ledger's running balance (the "true"
 * cash position, which moves as money actually moves — paid bills, received
 * income, recorded expenses), falling back to the raw sum of liquid account
 * balances only when there are no accounts at all.
 *
 * It used to fall back whenever the ledger balance happened to be exactly
 * zero, which silently swapped in `currentBalance` — a stale, manually
 * maintained field — so a genuinely zeroed-out ledger read as a positive
 * balance and disagreed with the ledger page. The ledger is now authoritative
 * whenever accounts exist (every account seeds an opening-balance row).
 */
export function dashboardCash(state: FinanceState): number {
  if (state.accounts.length === 0) return availableCash(state);
  return lastConfirmedBalance(state);
}
