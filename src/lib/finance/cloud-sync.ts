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

import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getFinanceState, setFinanceState } from "./finance.functions";
import type { FinanceState } from "./types";
import { hydrateState, emptyState, reconcileConfirmations } from "./hydrate";
import { isNewer } from "./sync-time";
import { hasUnpushedIntent } from "./sync-intent";
import { toast } from "sonner";

import {
  LOCAL_KEY,
  resolveOwnerRowId,
  hasLocalData,
  readOwner,
  writeOwner,
  clearLocal,
  readDirtyRaw,
  readDirty,
  writeDirty,
  readLastWrite,
  writeLastWrite,
} from "./sync-storage";

export { writeDirty } from "./sync-storage";

export function useCloudSync(
  state: FinanceState,
  setRawState: (updater: (prev: FinanceState) => FinanceState) => void,
): {
  loading: boolean;
  error: string | null;
  remoteLoaded: boolean;
  syncNow: () => Promise<boolean>;
} {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const fetchState = useServerFn(getFinanceState);
  const saveState = useServerFn(setFinanceState);
  // The exact state object that came FROM the cloud (load / realtime / poll /
  // merge). The save effect skips only that object, so an edit made while a
  // slow load is still in flight is never skipped — a boolean flag set when the
  // load STARTED used to swallow such an edit and then overwrite it with the
  // remote copy ("I entered it and it vanished").
  const adoptedStateRef = useRef<FinanceState | null>(null);
  // Ids whose delete has already been pushed to (or adopted from) the cloud.
  // A NEW id here means a delete the row has not seen yet, which is pushed
  // immediately instead of waiting out the save debounce.
  const pushedDeletesRef = useRef<Set<string>>(new Set());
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

  // Record the outcome of a save: remember the new row version (which is also
  // the merge base for the next write) and, when the server had to merge
  // another device's records in, adopt the merged blob right away so this
  // device doesn't keep showing a copy that is missing them.
  const applySaveResult = useCallback(
    (
      res: {
        updated_at?: string | null;
        merged?: boolean;
        data?: Partial<FinanceState> | null;
      } | null,
    ) => {
      if (!res) return;
      if (res.updated_at) {
        lastWrittenAt.current = res.updated_at;
        writeLastWrite(res.updated_at);
      }
      if (res.merged && res.data) {
        const reconciled = reconcileConfirmations(hydrateState(res.data));
        adoptedStateRef.current = reconciled;
        setRawState(() => reconciled);
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(reconciled));
          } catch {
            // quota
          }
        }
      }
    },
    [setRawState],
  );

  // Push a state blob to the cloud. The row version this device last saw rides
  // along so the server can merge instead of clobbering records another device
  // added since — the fix for "I added a transaction on my phone and the web
  // never got it" (a stale tab used to overwrite the whole blob).
  const pushState = useCallback(
    async (s: FinanceState) => {
      const res = (await saveState({
        data: { state: s, baseUpdatedAt: lastWrittenAt.current },
      })) as {
        updated_at?: string | null;
        merged?: boolean;
        data?: Partial<FinanceState> | null;
      } | null;
      applySaveResult(res);
      return res;
    },
    [saveState, applySaveResult],
  );

  // Immediately push the current local state to the cloud and clear the dirty
  // marker on success. Used by the mobile flush-on-hide path and by the
  // polling self-heal, so a dirty marker can never wedge a device out of sync.
  const savingRef = useRef(false);
  const flushSave = useCallback(async () => {
    if (!userId || savingRef.current) return;
    savingRef.current = true;
    try {
      await pushState(stateRef.current);
      writeDirty(false);
    } catch {
      // Stay dirty — the next tick or the next edit retries.
    } finally {
      savingRef.current = false;
    }
  }, [userId, pushState]);

  // Explicit user-initiated reconcile with the cloud. Pushes any pending local
  // edits first (so nothing is lost), then adopts the newest cloud copy. This
  // is the manual recovery path when a device has drifted — e.g. the mobile
  // ledger showing different rows than the web.
  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    await flushSave();
    writeDirty(false);
    try {
      const res = (await fetchState()) as
        | { data: Partial<FinanceState> | null; updated_at: string | null }
        | Partial<FinanceState>
        | null;
      const remote =
        res && typeof res === "object" && "data" in res
          ? ((res as any).data as Partial<FinanceState> | null)
          : (res as Partial<FinanceState> | null);
      const remoteAt =
        res && typeof res === "object" && "updated_at" in res
          ? ((res as any).updated_at as string | null)
          : null;
      if (!remote) return true;
      const reconciled = reconcileConfirmations(hydrateState(remote));
      adoptedStateRef.current = reconciled;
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
      return true;
    } catch {
      // best-effort — the periodic poll retries
      return false;
    }
  }, [userId, flushSave, fetchState]);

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
              if (newAt && lastWrittenAt.current && !isNewer(newAt, lastWrittenAt.current)) {
                return;
              }
              const remotePayload = (payload.new as any)?.data as Partial<FinanceState> | undefined;
              // A delete or unconfirm this device made that the row has not
              // recorded yet must not be overwritten by adopting this payload —
              // the poll flushes it within 15s and the merge then applies it.
              if (remotePayload && hasUnpushedIntent(stateRef.current, remotePayload)) return;
              try {
                const remote = remotePayload;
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
                  adoptedStateRef.current = reconciled;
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
    // Note: no "skip the next save" flag is set here. The save effect skips
    // only the exact state object that came from the cloud, so an edit made
    // while this (possibly slow, retrying) load is in flight still saves.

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
        const dirtyRaw = readDirtyRaw();
        const dirtyFresh = readDirty();
        // Use the live state, not the stale `state` captured when this effect
        // started — the user may have confirmed a transaction while the async
        // fetch (with retries) was in flight. Using the stale copy here would
        // overwrite that confirm and push the stale version to the cloud.
        const live = stateRef.current;
        // A remote strictly newer than our last successful write means another
        // device changed things after us. If our unsaved edit is STALE (older
        // than the TTL — the save clearly never landed and was abandoned), the
        // newer remote wins so this device cannot clobber it. A fresh edit
        // still wins, so nothing the user just did is lost.
        const remoteBeatsStaleLocal =
          !!remoteAt && isNewer(remoteAt, persistedWrite) && !dirtyFresh;
        // A delete or unconfirm this device made that the cloud row has not
        // recorded yet. Unlike an ordinary edit it cannot be recovered from a
        // merge — dropping it resurrects the record — so it outranks the remote
        // no matter how old the unsaved-changes marker is. This is the guard
        // for "I removed it on my phone and the web still shows it".
        const unpushed = hasUnpushedIntent(live, remote);
        if (
          remote &&
          localBelongsToUser &&
          ((dirtyRaw && hasLocalData(live) && !remoteBeatsStaleLocal) || unpushed)
        ) {
          // Local has unsaved changes (a refresh before the debounced cloud
          // save completed, or a prior save that failed). The remote is older
          // than local, so keep local as the source of truth and re-push it
          // instead of clobbering it with the stale remote (the cause of
          // "I made a change and refresh reverted it").
          const kept = hydrateState(live);
          adoptedStateRef.current = kept;
          setRawState(() => kept);
          try {
            await pushState(live);
            writeDirty(false);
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
          const remoteIsNewer = !persistedWrite || !remoteAt || isNewer(remoteAt, persistedWrite);
          if (remoteIsNewer || !hasLocalData(live)) {
            // Adopt the remote blob wholesale (last-writer-wins). No union
            // merge — a union would re-add a just-unconfirmed id and revert
            // it. reconcileConfirmations re-applies paid/received status for
            // whatever confirmed set the adopted blob carries.
            const hydrated = hydrateState(remote);
            const reconciled = reconcileConfirmations(hydrated);
            adoptedStateRef.current = reconciled;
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
            const kept = hydrateState(live);
            adoptedStateRef.current = kept;
            setRawState(() => kept);
            if (persistedWrite) lastWrittenAt.current = persistedWrite;
          }
        } else if (localBelongsToUser && hasLocalData(live)) {
          // No remote row yet, but the local cache genuinely belongs to this
          // user (they entered data on this device before cloud sync ran).
          // Push it up so other devices can load it on next sign-in.
          try {
            await pushState(live);
            writeDirty(false);
            writeOwner(userId);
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
          const fresh = emptyState();
          adoptedStateRef.current = fresh;
          setRawState(() => fresh);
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
          const hydratedFallback = hydrateState(fallback);
          adoptedStateRef.current = hydratedFallback;
          setRawState(() => hydratedFallback);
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
      // Local has unsaved changes: try to flush them first. If the flush
      // succeeds we are in sync and can compare against the remote; if it
      // fails we keep local and skip this tick. Without this self-heal a
      // marker left behind by a failed save would block every future pull,
      // which is how a phone silently stops receiving ledger changes.
      // Flush on ANY marker, not only a fresh one. A marker left behind by a
      // save that failed (phone offline, app killed mid-debounce) still
      // describes edits the cloud has not seen — most importantly a delete.
      // Ignoring it here is how a row deleted on the phone came back on the web.
      if (readDirtyRaw()) {
        await flushSave();
        if (readDirtyRaw()) return;
      }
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
        if (remoteAt && lastWrittenAt.current && !isNewer(remoteAt, lastWrittenAt.current)) return;
        // Last-writer-wins: adopt the genuinely-newer remote wholesale. No
        // union merge — a union would re-add a just-unconfirmed id.
        const hydrated = hydrateState(remote);
        const reconciled = reconcileConfirmations(hydrated);
        adoptedStateRef.current = reconciled;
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
    // Pull immediately when the installed app is brought back to the
    // foreground — a backgrounded PWA has its timers throttled, so without
    // this the ledger could sit stale for a while after unlocking the phone.
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      active = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteLoaded, userId]);

  // Mobile flush-on-hide: an installed PWA is routinely backgrounded or killed
  // before the 600ms debounced save fires. That leaves the unsaved-changes
  // marker set, which used to block every later remote adoption — the phone
  // would keep showing old ledger rows while the web moved on. Push the
  // pending edit the moment the app is hidden.
  useEffect(() => {
    if (!remoteLoaded || !userId) return;
    const flush = () => {
      if (readDirty()) void flushSave();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [remoteLoaded, userId, flushSave]);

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
    if (adoptedStateRef.current === state) {
      // This exact state object came from the cloud (load / realtime / poll /
      // merge), not from a user edit — don't echo it straight back. Matching
      // the object identity (instead of a boolean set when the load STARTED)
      // means an edit made while a slow load is still in flight is never
      // skipped and then overwritten by the remote copy.
      adoptedStateRef.current = null;
      return;
    }
    // A genuine user edit: mark dirty immediately so a refresh before the
    // debounced save completes keeps this data instead of reverting it.
    writeDirty(true);
    // A delete is the one edit that cannot be reconstructed: if the app is
    // backgrounded inside the debounce window, the record is gone locally but
    // still in the cloud, and every other device keeps showing it. Push a new
    // delete straight away instead of waiting out the debounce.
    const deletedIds = Object.keys(state.deletedIds ?? {});
    const urgent = deletedIds.some((id) => !pushedDeletesRef.current.has(id));
    for (const id of deletedIds) pushedDeletesRef.current.add(id);
    const t = setTimeout(
      async () => {
        try {
          await pushState(state);
          // Save confirmed in the cloud — local is no longer ahead of remote.
          writeDirty(false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Save failed";
          setError(msg);
          toast.error("Cloud save failed: " + msg);
          // Stay dirty so the next load re-pushes this data instead of
          // reverting to the stale remote.
        }
      },
      urgent ? 0 : 600,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, remoteLoaded, userId]);

  return { loading, error, remoteLoaded, syncNow };
}
