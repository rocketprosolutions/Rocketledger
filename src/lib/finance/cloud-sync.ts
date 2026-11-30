// Cloud sync hook for the finance store.
// Loads the per-user finance_state row when a user signs in and persists
// changes (debounced) to the Cloud database via the getFinanceState /
// setFinanceState server functions. Re-runs whenever the signed-in user
// changes (sign-in / sign-out), so data loads on the published domain right
// after authentication — not only on a hard reload while already signed in.
//
// DATA ISOLATION: the local cache is tagged with the user id it belongs to.
// When the signed-in user changes to someone the local data does NOT belong
// to (e.g. a brand-new signup on a browser that previously held another
// user's data, or demo data), the local data is discarded and a fresh empty
// state is loaded from the cloud. Local data is only uploaded to the cloud
// when it genuinely belongs to the current user — this prevents one user's
// finances from leaking into a new account.
//
// LAST-WRITER-WINS + STALE-READ GUARD: the whole finance_state blob is
// last-writer-wins keyed by updated_at. To stop a stale DB read (replica
// lag) or a realtime echo from reverting a just-made confirm/unconfirm, we
// persist the timestamp of OUR last successful write to localStorage and
// only adopt a remote blob that is STRICTLY NEWER than it. When the remote
// is not newer (stale or an echo of our own write) and local has data, we
// KEEP LOCAL — this is what makes an unconfirm stick. We deliberately do
// NOT union local + remote confirmed ids: a union can only ever ADD ids, so
// it would re-add an id the user just unconfirmed and revert it.

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getFinanceState, setFinanceState } from "./finance.functions";
import type { FinanceState } from "./types";
import { hydrateState, emptyState, reconcileConfirmations } from "./hydrate";
import { toast } from "sonner";

const LOCAL_KEY = "myfinance-pro-state-v1";
const OWNER_KEY = "myfinance-pro-owner";
const DIRTY_KEY = "myfinance-pro-dirty";
const LASTWRITE_KEY = "myfinance-pro-lastwrite";

// Resolve the effective owner id for the signed-in user (the row they can
// read/write — their own, or the owner's if they're an active family member).
// The finance_state row is keyed by the OWNER's user id, so a family member
// must subscribe to the owner's row, not their own — otherwise realtime
// updates never reach them.
async function resolveOwnerRowId(): Promise<string | null> {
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
function hasLocalData(s: FinanceState): boolean {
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
    s.demoMode === true
  );
}

function readOwner(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function writeOwner(id: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OWNER_KEY, id);
  } catch {
    // ignore
  }
}

function clearLocal() {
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
// On the next load we use this flag to keep the local data and re-push it
// instead of clobbering it with a stale remote copy (the cause of "I made a
// change and refresh reverted it").
function readDirty(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(DIRTY_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeDirty(v: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (v) localStorage.setItem(DIRTY_KEY, "1");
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
function readLastWrite(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(LASTWRITE_KEY);
  } catch {
    return null;
  }
}

function writeLastWrite(ts: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LASTWRITE_KEY, ts);
  } catch {
    // ignore
  }
}

export function useCloudSync(
  state: FinanceState,
  setRawState: (updater: (prev: FinanceState) => FinanceState) => void,
): { loading: boolean; error: string | null; remoteLoaded: boolean } {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const fetchState = useServerFn(getFinanceState);
  const saveState = useServerFn(setFinanceState);
  const skipNextSave = useRef(true);
  // Always-current snapshot of state. The load effect and realtime handler
  // are async / long-lived and capture `state` in a stale closure: if the
  // user confirms a transaction WHILE the initial cloud load (or a realtime
  // adoption) is in flight, the captured `state` predates that confirm. Using
  // it to hydrate or re-push would overwrite the just-confirmed transaction
  // (the "I confirmed it then refreshed and it reset" bug). stateRef.current
  // always reflects the latest committed state.
  const stateRef = useRef(state);
  stateRef.current = state;

  // Track the signed-in user and react to sign-in / sign-out. The sync load
  // below depends on `userId`, so it re-runs when authentication changes —
  // not only on the initial mount (which often happens before sign-in).
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      // Genuine sign-out: clear local data so a later signup starts clean
      // and this device doesn't leak the previous user's finances.
      if (event === "SIGNED_OUT") {
        clearLocal();
        setRawState(() => emptyState());
      }
      setUserId(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Realtime subscription: rebroadcast remote changes so the same account
  // open on another device updates live instead of needing a reload. We track
  // the latest updated_at timestamp we wrote so we can ignore the echo of our
  // own save and avoid clobbering concurrent local edits with a stale remote.
  const lastWrittenAt = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      lastWrittenAt.current = null;
      return;
    }
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      try {
        const ownerRowId = await resolveOwnerRowId();
        if (!active || !ownerRowId) return;
        channel = supabase
          .channel(`finance_state:${ownerRowId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "finance_state",
              filter: `user_id=eq.${ownerRowId}`,
            },
            (payload) => {
              if (!active) return;
              // If local has unsaved changes (dirty), local is AHEAD of the
              // remote — adopting a realtime payload here would overwrite the
              // user's uncommitted edits with stale remote data. Skip until
              // the debounced save confirms and clears the dirty flag.
              if (readDirty()) return;
              const newAt = (payload.new as any)?.updated_at as string | undefined;
              // Only adopt a remote that is STRICTLY newer than our last
              // write. A stale DB read can deliver a row older than what we
              // just saved (e.g. an unconfirm) — adopting it would revert our
              // own change. Only adopt when another device genuinely wrote a
              // newer row. This is what stops "I unconfirmed it then it
              // reverted back" on mobile.
              if (newAt && lastWrittenAt.current && newAt <= lastWrittenAt.current) {
                return;
              }
              try {
                const remote = (payload.new as any)?.data as Partial<FinanceState> | undefined;
                if (remote) {
                  // Last-writer-wins: adopt the genuinely-newer remote blob
                  // wholesale. We do NOT union confirmed ids — a union can
                  // only ever ADD ids, so it would re-add an id the user just
                  // unconfirmed on this device and revert the unconfirm. The
                  // timestamp guard above is what protects local edits; once
                  // it passes, the remote is the new source of truth.
                  const hydrated = hydrateState(remote);
                  const reconciled = reconcileConfirmations(hydrated);
                  // Skip the local-save that adopting remote state would trigger.
                  skipNextSave.current = true;
                  setRawState(() => reconciled);
                  if (newAt) {
                    lastWrittenAt.current = newAt;
                    writeLastWrite(newAt);
                  }
                  if (typeof window !== "undefined") {
                    try {
                      localStorage.setItem(LOCAL_KEY, JSON.stringify(reconciled));
                    } catch {
                      // quota
                    }
                  }
                }
              } catch {
                // ignore malformed payload
              }
            },
          )
          .subscribe();
      } catch {
        // Realtime subscription is best-effort. A transient auth error right
        // after sign-in must NOT throw an unhandled rejection that bubbles to
        // the root error boundary ("Something went wrong"). The load path
        // above still hydrates state; realtime just won't live-update until
        // the next reload.
      }
    })();
    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Load remote state whenever the signed-in user changes.
  useEffect(() => {
    // userId === null before auth resolves (initial mount) OR after a
    // genuine sign-out (handled above). Don't wipe local data on initial
    // mount — auth hasn't resolved yet and wiping here destroys unsaved
    // changes the user made before refreshing. Only act once we have a user.
    if (!userId) {
      setRemoteLoaded(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    // Skip the save triggered by adopting remote state / initial upload.
    skipNextSave.current = true;

    // Does the local cache belong to THIS user? If the local data was written
    // by a different user (or is untagged leftover), it must not be uploaded
    // into this account — discard it so the new user starts fresh.
    const owner = readOwner();
    const localBelongsToUser = owner === userId;

    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      // The first call right after sign-in can race the session token
      // propagation (the server fn fires before the bearer is fully
      // attached) — retry a couple of times so a transient 401 doesn't
      // strand a family member on an empty state.
      let remote: Partial<FinanceState> | null = null;
      let remoteAt: string | null = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = (await fetchState()) as
            | { data: Partial<FinanceState> | null; updated_at: string | null }
            | Partial<FinanceState>
            | null;
          // getFinanceState now returns { data, updated_at }; unwrap it.
          // Fall back to treating a bare object as the data for back-compat.
          if (res && typeof res === "object" && "data" in res) {
            remote = (res as any).data as Partial<FinanceState> | null;
            remoteAt = (res as any).updated_at ?? null;
          } else {
            remote = res as Partial<FinanceState> | null;
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < 2) await delay(800 * (attempt + 1));
        }
      }
      // Seed lastWrittenAt from OUR OWN last write (persisted), NOT from the
      // remote's updated_at. Comparing the remote against itself would always
      // be equal and never reject a stale read. Using our persisted last-write
      // means a stale DB read (older than what we just saved) is rejected and
      // local is kept — the fix for an unconfirm reverting on refresh. Fall
      // back to the remote's timestamp only when we have no recorded write
      // (first-ever load on this device).
      const persistedWrite = readLastWrite();
      lastWrittenAt.current = persistedWrite ?? remoteAt ?? null;
      if (!active) return;
      try {
        if (lastErr) throw lastErr;
        const dirty = readDirty();
        // Use the live state, not the stale `state` captured when this effect
        // started — the user may have confirmed a transaction while the async
        // fetch (with retries) was in flight. Using the stale copy here would
        // overwrite that confirm and push the stale version to the cloud.
        const live = stateRef.current;
        if (remote && localBelongsToUser && dirty && hasLocalData(live)) {
          // Local has unsaved changes (a refresh before the debounced cloud
          // save completed, or a prior save that failed). The remote is older
          // than local, so keep local as the source of truth and re-push it
          // instead of clobbering it with the stale remote (the cause of
          // "I made a change and refresh reverted it").
          setRawState(() => hydrateState(live));
          try {
            const res = (await saveState({ data: live })) as { updated_at?: string } | null;
            writeDirty(false);
            if (res?.updated_at) {
              lastWrittenAt.current = res.updated_at;
              writeLastWrite(res.updated_at);
            }
          } catch (err) {
            if (active) {
              const msg = err instanceof Error ? err.message : "Save failed";
              setError(msg);
              toast.error("Could not re-save your latest changes: " + msg);
            }
          }
          writeOwner(userId);
        } else if (remote) {
          // Decide whether the remote is genuinely newer than what this device
          // last wrote. We compare against the PERSISTED last-write (our own
          // last save), NOT the remote's own updated_at. A stale DB read
          // (replica lag) returns an older row; adopting it would revert a
          // just-made unconfirm. Only adopt when the remote is strictly newer
          // (another device wrote after our last save) OR when local has no
          // data to keep.
          const remoteIsNewer = !persistedWrite || !remoteAt || remoteAt > persistedWrite;
          if (remoteIsNewer || !hasLocalData(live)) {
            // Adopt the remote blob wholesale (last-writer-wins). No union
            // merge — a union would re-add a just-unconfirmed id and revert
            // it. reconcileConfirmations re-applies paid/received status for
            // whatever confirmed set the adopted blob carries.
            const hydrated = hydrateState(remote);
            const reconciled = reconcileConfirmations(hydrated);
            setRawState(() => reconciled);
            if (typeof window !== "undefined") {
              try {
                localStorage.setItem(LOCAL_KEY, JSON.stringify(reconciled));
              } catch {
                // quota
              }
            }
            writeDirty(false);
            writeOwner(userId);
            if (remoteAt) {
              lastWrittenAt.current = remoteAt;
              writeLastWrite(remoteAt);
            }
          } else {
            // Remote is stale or an echo of our own last write, and local has
            // data — keep local as the source of truth so a stale remote read
            // can NEVER revert a just-made confirm/unconfirm. This is the
            // branch that makes unconfirm stick across a refresh.
            setRawState(() => hydrateState(live));
            if (persistedWrite) lastWrittenAt.current = persistedWrite;
          }
        } else if (localBelongsToUser && hasLocalData(live)) {
          // No remote row yet, but the local cache genuinely belongs to this
          // user (they entered data on this device before cloud sync ran).
          // Push it up so other devices can load it on next sign-in.
          try {
            const res = (await saveState({ data: live })) as { updated_at?: string } | null;
            writeDirty(false);
            writeOwner(userId);
            if (res?.updated_at) {
              lastWrittenAt.current = res.updated_at;
              writeLastWrite(res.updated_at);
            }
          } catch (err) {
            if (active) {
              const msg = err instanceof Error ? err.message : "Initial upload failed";
              setError(msg);
              toast.error("Could not upload your data to the cloud: " + msg);
            }
          }
        } else {
          // Brand-new account (or local data belongs to someone else): start
          // with a clean, empty state. Never upload another user's data.
          setRawState(() => emptyState());
          clearLocal();
          writeOwner(userId);
        }
        if (active) setRemoteLoaded(true);
      } catch (err) {
        // A persistent failure (after retries) must NOT crash the app into
        // the error boundary. Fall back to local/empty state so the UI
        // still renders, and surface a non-fatal toast so the user can
        // retry by reloading.
        if (active) {
          const msg = err instanceof Error ? err.message : "Load failed";
          setError(msg);
          const fallback = localBelongsToUser ? stateRef.current : emptyState();
          setRawState(() => hydrateState(fallback));
          toast.error("Couldn't load your cloud data — showing local data. Reload to retry.");
          setRemoteLoaded(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Polling fallback: on mobile the realtime WebSocket can be unreliable
  // (backgrounded apps, aggressive battery savers, flaky networks). Poll the
  // remote row every 15s so changes made on another device (or on the web)
  // still sync to the installed PWA even when the realtime channel drops.
  useEffect(() => {
    if (!remoteLoaded || !userId) return;
    let active = true;
    const tick = async () => {
      if (!active) return;
      // Don't poll-pull if local has unsaved changes — that would clobber them.
      if (readDirty()) return;
      try {
        const res = (await fetchState()) as
          | { data: Partial<FinanceState> | null; updated_at: string | null }
          | Partial<FinanceState>
          | null;
        const remote =
          res && typeof res === "object" && "data" in res
            ? ((res as any).data as Partial<FinanceState> | null)
            : (res as Partial<FinanceState> | null);
        if (!active || !remote) return;
        const remoteAt =
          res && typeof res === "object" && "updated_at" in res
            ? ((res as any).updated_at as string | undefined)
            : undefined;
        // Don't adopt a remote row that isn't strictly newer than our last
        // write — it's a stale DB read (older than what we just saved) and
        // adopting it would revert our own unconfirm/confirm. This is the
        // fix for "I unconfirmed it and it reverted back" on mobile.
        if (remoteAt && lastWrittenAt.current && remoteAt <= lastWrittenAt.current) return;
        // Last-writer-wins: adopt the genuinely-newer remote wholesale. No
        // union merge — a union would re-add a just-unconfirmed id.
        const hydrated = hydrateState(remote);
        const reconciled = reconcileConfirmations(hydrated);
        skipNextSave.current = true;
        setRawState(() => reconciled);
        if (remoteAt) {
          lastWrittenAt.current = remoteAt;
          writeLastWrite(remoteAt);
        }
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(reconciled));
          } catch {
            // quota
          }
        }
      } catch {
        // best-effort — a transient failure just skips this tick
      }
    };
    const interval = setInterval(tick, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteLoaded, userId]);

  // Persist to Cloud (debounced) + mirror locally. Skip the save triggered by
  // the remote load itself to avoid a redundant write.
  useEffect(() => {
    if (!remoteLoaded || !userId) return;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
        writeOwner(userId);
      } catch {
        // quota
      }
    }
    if (skipNextSave.current) {
      skipNextSave.current = false;
      // Do NOT clear dirty here. The load effect's re-push branch (branch 1)
      // sets skipNextSave=true AND keeps dirty=true until its own save
      // confirms. If we cleared dirty here, a failed re-push (or a second
      // refresh during the re-push) would fall through to branch 2 on the
      // next load and adopt the stale remote — reverting the user's change.
      // Dirty is cleared explicitly by branch 2 (adopt remote, already in
      // sync) or by a confirmed save (line below), never by this skip path.
      return;
    }
    // A genuine user edit: mark dirty immediately so a refresh before the
    // debounced save completes keeps this data instead of reverting it.
    writeDirty(true);
    const t = setTimeout(async () => {
      try {
        const res = (await saveState({ data: state })) as { updated_at?: string } | null;
        if (res?.updated_at) {
          lastWrittenAt.current = res.updated_at;
          writeLastWrite(res.updated_at);
        }
        // Save confirmed in the cloud — local is no longer ahead of remote.
        writeDirty(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Save failed";
        setError(msg);
        toast.error("Cloud save failed: " + msg);
        // Stay dirty so the next load re-pushes this data instead of
        // reverting to the stale remote.
      }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, remoteLoaded, userId]);

  return { loading, error, remoteLoaded };
}
