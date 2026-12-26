// Local persistence helpers for cloud sync.
//
// Everything here is browser-only bookkeeping for the offline cache:
//   - which user the cached blob belongs to (so one user's finances are never
//     uploaded into another account),
//   - whether the cache holds edits that have not reached the cloud yet,
//   - the timestamp of our last successful cloud write (the stale-read guard
//     that stops a stale DB read from reverting a just-made change).
//
// Kept in its own module so the sync hook stays focused on the network flow.

import { supabase } from "@/integrations/supabase/client";
import type { FinanceState } from "./types";

export const LOCAL_KEY = "myfinance-pro-state-v1";
export const OWNER_KEY = "myfinance-pro-owner";
export const DIRTY_KEY = "myfinance-pro-dirty";
export const LASTWRITE_KEY = "myfinance-pro-lastwrite";

// How long an unsaved local edit is allowed to OUTRANK the cloud copy. A
// marker older than this means the save genuinely never landed (phone offline,
// app killed before the debounced save, expired session). Past that point we
// stop treating local as authoritative so a device can never wedge itself
// permanently out of sync — which is exactly what a boolean flag did.
const DIRTY_TTL_MS = 120_000;
// A persisted "last write" timestamp this far in the future is a device clock
// that drifted ahead of the server. Left alone it rejects every remote
// adoption forever, so it is discarded.
const FUTURE_SKEW_MS = 600_000;

// Resolve the effective owner id for the signed-in user (the row they can
// read/write — their own, or the owner's if they're an active family member).
// The finance_state row is keyed by the OWNER's user id, so a family member
// must subscribe to the owner's row, not their own — otherwise realtime
// updates never reach them.
export async function resolveOwnerRowId(): Promise<string | null> {
  const { data: authData } = await supabase.auth.getUser();
  const myId = authData.user?.id ?? null;
  if (!myId) return null;
  // Am I a member of someone else's family? If so, subscribe to the owner.
  const { data: memberRow } = await supabase
    .from("family_members")
    .select("owner_id")
    .eq("member_id", myId)
    .eq("status", "active")
    .maybeSingle();
  return (memberRow?.owner_id as string | undefined) ?? myId;
}

// Does the local state hold any real user data worth uploading?
export function hasLocalData(s: FinanceState): boolean {
  return (
    s.accounts.length > 0 ||
    s.income.length > 0 ||
    s.expenses.length > 0 ||
    s.bills.length > 0 ||
    s.debts.length > 0 ||
    s.goals.length > 0 ||
    s.budgets.length > 0 ||
    s.taxPayments.length > 0 ||
    s.transfers.length > 0 ||
    s.billPayments.length > 0 ||
    s.debtPayments.length > 0 ||
    s.savingsContributions.length > 0 ||
    (s.confirmedLedgerIds?.length ?? 0) > 0 ||
    s.demoMode === true
  );
}

export function readOwner(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function writeOwner(id: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OWNER_KEY, id);
  } catch {
    // ignore
  }
}

export function clearLocal() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LOCAL_KEY);
    localStorage.removeItem(OWNER_KEY);
    localStorage.removeItem(DIRTY_KEY);
    localStorage.removeItem(LASTWRITE_KEY);
  } catch {
    // ignore
  }
}

// "Dirty" means the local cache has changes that have NOT yet been confirmed
// saved to the cloud. Cloud saves are debounced (600ms), so a refresh during
// that window — or a failed save — leaves local data newer than the remote.
// On the next load we use this marker to keep the local data and re-push it
// instead of clobbering it with a stale remote copy (the cause of "I made a
// change and refresh reverted it").
//
// The marker stores WHEN the edit happened, not merely that one exists. A
// boolean marker that is never cleared — a save that failed while the phone
// was offline, or an app killed before the debounced save fired — blocks every
// later remote adoption forever, so the device silently stops syncing. The
// timestamp lets a stale marker expire so a device always recovers.
function readDirtyAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DIRTY_KEY);
    if (raw === null) return null;
    // Legacy value from older builds: "1" with no timestamp. Treat it as
    // ancient so it can never wedge a device out of sync.
    if (raw === "1") return 0;
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return null;
  }
}

/** Any unsaved-change marker at all, regardless of age. */
export function readDirtyRaw(): boolean {
  return readDirtyAt() !== null;
}

/** Unsaved changes recent enough to outrank the remote copy. */
export function readDirty(): boolean {
  const at = readDirtyAt();
  if (at === null) return false;
  return Date.now() - at < DIRTY_TTL_MS;
}

export function writeDirty(v: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (v) localStorage.setItem(DIRTY_KEY, String(Date.now()));
    else localStorage.removeItem(DIRTY_KEY);
  } catch {
    // ignore
  }
}

// The timestamp of our last successful cloud write, persisted so it survives
// a page reload. We compare any incoming remote blob against THIS (our own
// last write), not against the remote's own updated_at — comparing the remote
// against itself would always be equal and never reject a stale read. This
// is the stale-read guard that stops an unconfirm from reverting on refresh.
//
// A persisted value in the FUTURE (a device clock that drifted ahead of the
// server, or a leftover from when the client stamped updated_at) would reject
// every remote adoption forever, so it is discarded.
export function readLastWrite(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LASTWRITE_KEY);
    if (!raw) return null;
    const t = Date.parse(raw);
    if (!Number.isFinite(t)) return null;
    if (t > Date.now() + FUTURE_SKEW_MS) {
      localStorage.removeItem(LASTWRITE_KEY);
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function writeLastWrite(ts: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LASTWRITE_KEY, ts);
  } catch {
    // ignore
  }
}

/** Mirror the current state into the offline cache. */
export function writeLocalState(s: FinanceState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(s));
  } catch {
    // quota
  }
}
