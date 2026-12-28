// Saved ledger filter views.
//
// The ledger has six independent filters (account, confirmation, type, search,
// from, to) plus the view mode. Rebuilding the same combination every visit is
// the most repetitive thing about the page — "Bills, unconfirmed, this month"
// is three clicks and a date range. A saved view stores that combination under
// a name so it can be re-applied in one tap.
//
// Stored on FinanceState (like dashboardCards) so the views follow the user to
// the cloud and to their phone, instead of living in one browser's storage.
import type { SavedLedgerView } from "./types";

// The shape itself lives on FinanceState (types.ts) so the cloud merge can
// reconcile saved views per id like any other record; these aliases just name
// the pieces the ledger page works with.
export type { SavedLedgerView };
export type SavedViewMode = SavedLedgerView["view"];
export type SavedConfirmFilter = SavedLedgerView["confirm"];

/** The filter set the page is currently showing — what "Save view" captures. */
export type LedgerFilterSnapshot = Omit<SavedLedgerView, "id" | "name" | "createdAt">;

export function getSavedViews(state: { savedLedgerViews?: SavedLedgerView[] }): SavedLedgerView[] {
  return state.savedLedgerViews ?? [];
}

/**
 * Add a view, replacing any existing view with the same name (case-insensitive)
 * so repeatedly saving "Bills" updates it instead of piling up duplicates.
 */
export function saveLedgerView(
  state: { savedLedgerViews?: SavedLedgerView[] },
  name: string,
  snapshot: LedgerFilterSnapshot,
): SavedLedgerView[] {
  const trimmed = name.trim();
  if (!trimmed) return getSavedViews(state);
  const existing = getSavedViews(state);
  const match = existing.find((v) => v.name.toLowerCase() === trimmed.toLowerCase());
  if (match) {
    return existing.map((v) =>
      v.id === match.id
        ? { ...v, ...snapshot, name: trimmed, createdAt: new Date().toISOString() }
        : v,
    );
  }
  const view: SavedLedgerView = {
    id: `lv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    ...snapshot,
    createdAt: new Date().toISOString(),
  };
  return [...existing, view];
}

export function removeLedgerView(
  state: { savedLedgerViews?: SavedLedgerView[] },
  id: string,
): SavedLedgerView[] {
  return getSavedViews(state).filter((v) => v.id !== id);
}

/** True when the snapshot carries no narrowing at all. */
export function isUnfiltered(snapshot: LedgerFilterSnapshot): boolean {
  return (
    snapshot.account === "all" &&
    snapshot.types.length === 0 &&
    snapshot.confirm === "all" &&
    !snapshot.search.trim() &&
    !snapshot.from &&
    !snapshot.to
  );
}

/**
 * A one-line human summary of what a view narrows to — used as the chip's
 * tooltip so a name like "Bills" can't hide a stale date range.
 */
export function describeSavedView(
  view: SavedLedgerView,
  accounts: { id: string; name: string }[],
): string {
  const parts: string[] = [];
  if (view.account !== "all") {
    const acct = accounts.find((a) => a.id === view.account);
    parts.push(acct ? acct.name : "Unknown account");
  }
  if (view.types.length) {
    parts.push(view.types.length === 1 ? view.types[0]! : `${view.types.length} types`);
  }
  if (view.confirm !== "all") parts.push(view.confirm);
  if (view.search.trim()) parts.push(`“${view.search.trim()}”`);
  if (view.from || view.to) parts.push(`${view.from || "…"} → ${view.to || "…"}`);
  return parts.length ? parts.join(" · ") : "No filters — every entry";
}

/** The saved views that still point at an account that no longer exists. */
export function staleAccountViews(
  state: { savedLedgerViews?: SavedLedgerView[] },
  accounts: { id: string }[],
): SavedLedgerView[] {
  const ids = new Set(accounts.map((a) => a.id));
  return getSavedViews(state).filter((v) => v.account !== "all" && !ids.has(v.account));
}
