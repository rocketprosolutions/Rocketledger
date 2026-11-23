// Ledger notes & tags helpers.
//
// The ledger derives its entries from every other finance record, so there
// is no "ledger row" to CRUD. Notes and tags are stored on FinanceState keyed
// by the stable derived ledger entry id (e.g. "income-<id>", "bill-<id>"),
// so they persist across reloads and survive re-derivation.

import type { FinanceState } from "./types";

export function getLedgerNote(state: FinanceState, ledgerId: string): string {
  return state.ledgerNotes?.[ledgerId] ?? "";
}

export function getLedgerTags(state: FinanceState, ledgerId: string): string[] {
  return state.ledgerTags?.[ledgerId] ?? [];
}

/** All distinct tags currently in use across the ledger, sorted. */
export function allLedgerTags(state: FinanceState): string[] {
  const set = new Set<string>();
  for (const tags of Object.values(state.ledgerTags ?? {})) {
    for (const t of tags) if (t.trim()) set.add(t.trim());
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function setLedgerNote(state: FinanceState, ledgerId: string, note: string): FinanceState {
  const notes = { ...(state.ledgerNotes ?? {}) };
  if (note.trim()) {
    notes[ledgerId] = note.trim();
  } else {
    delete notes[ledgerId];
  }
  return { ...state, ledgerNotes: notes };
}

export function setLedgerTags(state: FinanceState, ledgerId: string, tags: string[]): FinanceState {
  const clean = tags
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    // de-duplicate, case-insensitive
    .filter((t, i, arr) => arr.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);
  const all = { ...(state.ledgerTags ?? {}) };
  if (clean.length) {
    all[ledgerId] = clean;
  } else {
    delete all[ledgerId];
  }
  return { ...state, ledgerTags: all };
}

export function addLedgerTag(state: FinanceState, ledgerId: string, tag: string): FinanceState {
  const existing = getLedgerTags(state, ledgerId);
  const t = tag.trim();
  if (!t) return state;
  if (existing.some((x) => x.toLowerCase() === t.toLowerCase())) return state;
  return setLedgerTags(state, ledgerId, [...existing, t]);
}

export function removeLedgerTag(state: FinanceState, ledgerId: string, tag: string): FinanceState {
  const existing = getLedgerTags(state, ledgerId);
  return setLedgerTags(
    state,
    ledgerId,
    existing.filter((x) => x !== tag),
  );
}
