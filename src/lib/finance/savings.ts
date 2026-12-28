import type { FinanceState } from "./types";
import { ledgerBalanceByAccount } from "./account-ledger-balance";

/**
 * Total savings = real money held in savings-type accounts PLUS goal
 * allocations that are NOT already sitting in a savings account (so a goal
 * linked to a savings account isn't counted twice).
 */
export function totalSavings(state: FinanceState): number {
  const savingsAccountIds = new Set(
    state.accounts.filter((a) => a.type === "savings").map((a) => a.id),
  );
  // Ledger balance, not the stored currentBalance: savings money that arrived
  // through a transfer or contribution only shows up in the ledger.
  const ledger = ledgerBalanceByAccount(state);
  const savingsAccounts = state.accounts
    .filter((a) => a.active && a.type === "savings")
    .reduce((s, a) => s + Math.max(0, ledger.get(a.id) ?? a.currentBalance), 0);
  const goalAlloc = state.goals
    .filter((g) => !g.accountId || !savingsAccountIds.has(g.accountId))
    .reduce((s, g) => s + g.heldAmount, 0);
  return savingsAccounts + goalAlloc;
}
