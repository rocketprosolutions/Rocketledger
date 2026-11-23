// Ledger confirmation helpers.
//
// The ledger derives its entries from every other finance record, so there is
// no "ledger row" to CRUD. Instead we track a set of confirmed ledger entry
// ids on FinanceState. Only confirmed entries move the running balance; the
// running balance starts at 0 and grows as the user confirms each row.
//
// Opening-balance entries are auto-confirmed (they seed a real balance), and
// entries are identified by their derived ledger `id`, so confirming is stable
// across reloads and safe to re-run.

import type { FinanceState } from "./types";

export function isConfirmed(state: FinanceState, id: string): boolean {
  return (state.confirmedLedgerIds ?? []).includes(id);
}

export function confirmEntry(state: FinanceState, id: string): FinanceState {
  const set = new Set(state.confirmedLedgerIds ?? []);
  set.add(id);
  return { ...state, confirmedLedgerIds: [...set] };
}

export function unconfirmEntry(state: FinanceState, id: string): FinanceState {
  return {
    ...state,
    confirmedLedgerIds: (state.confirmedLedgerIds ?? []).filter((x) => x !== id),
  };
}

export function confirmAll(state: FinanceState, ids: string[]): FinanceState {
  const set = new Set([...(state.confirmedLedgerIds ?? []), ...ids]);
  return { ...state, confirmedLedgerIds: [...set] };
}

export function clearConfirmed(state: FinanceState): FinanceState {
  return { ...state, confirmedLedgerIds: [] };
}
