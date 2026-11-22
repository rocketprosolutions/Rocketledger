// Cloud sync hook for the finance store.
// Loads the per-user finance_state row when a user signs in and persists
// changes (debounced) to the Cloud database via the getFinanceState /
// setFinanceState server functions. Re-runs whenever the signed-in user
// changes (sign-in / sign-out), so data loads on the published domain right
// after authentication — not only on a hard reload while already signed in.

import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getFinanceState, setFinanceState } from "./finance.functions";
import type { FinanceState } from "./types";
import { hydrateState } from "./hydrate";
import { toast } from "sonner";

const LOCAL_KEY = "myfinance-pro-state-v1";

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

export function useCloudSync(
  state: FinanceState,
  setState: (updater: (prev: FinanceState) => FinanceState) => void,
): { loading: boolean; error: string | null; remoteLoaded: boolean } {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const fetchState = useServerFn(getFinanceState);
  const saveState = useServerFn(setFinanceState);
  const skipNextSave = useRef(true);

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
      setUserId(session?.user?.id ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Load remote state whenever the signed-in user changes.
  useEffect(() => {
    if (!userId) {
      // Not signed in: stop syncing until a user appears.
      setRemoteLoaded(false);
      skipNextSave.current = true;
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    // Skip the save triggered by adopting remote state / initial upload.
    skipNextSave.current = true;
    (async () => {
      try {
        const remote = (await fetchState()) as Partial<FinanceState> | null;
        if (!active) return;
        if (remote) {
          // Remote has data — adopt it as the source of truth.
          const hydrated = hydrateState(remote);
          setState(() => hydrated);
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(LOCAL_KEY, JSON.stringify(hydrated));
            } catch {
              // quota
            }
          }
        } else if (hasLocalData(state)) {
          // No remote row yet, but the user already has local data (entered it
          // before cloud sync ran, or on this device). Push it up now so the
          // other domain / device can load it on next sign-in.
          try {
            await saveState({ data: state });
          } catch (err) {
            if (active) {
              const msg = err instanceof Error ? err.message : "Initial upload failed";
              setError(msg);
              toast.error("Could not upload your data to the cloud: " + msg);
            }
          }
        }
        if (active) setRemoteLoaded(true);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Load failed");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Persist to Cloud (debounced) + mirror locally. Skip the save triggered by
  // the remote load itself to avoid a redundant write.
  useEffect(() => {
    if (!remoteLoaded || !userId) return;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
      } catch {
        // quota
      }
    }
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const t = setTimeout(async () => {
      try {
        await saveState({ data: state });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Save failed";
        setError(msg);
        toast.error("Cloud save failed: " + msg);
      }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, remoteLoaded, userId]);

  return { loading, error, remoteLoaded };
}
