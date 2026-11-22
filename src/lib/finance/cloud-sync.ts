// Cloud sync hook for the finance store.
// Loads the per-user finance_state row on mount and persists changes (debounced)
// to the Cloud database via the getFinanceState/setFinanceState server functions.
// Routes live behind the _authenticated gate, so a session always exists here.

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
  const fetchState = useServerFn(getFinanceState);
  const saveState = useServerFn(setFinanceState);
  const skipNextSave = useRef(true);
  const initialUploadDone = useRef(false);

  // Load remote state once on mount.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (!active || !data.user) {
          setLoading(false);
          return;
        }
        const remote = (await fetchState()) as Partial<FinanceState> | null;
        if (!active) return;
        if (remote) {
          // Remote has data — adopt it as the source of truth.
          setState(() => hydrateState(remote));
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(LOCAL_KEY, JSON.stringify(hydrateState(remote)));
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
            if (active) {
              initialUploadDone.current = true;
              // The initial upload already wrote the current state; the next
              // persist-effect tick (triggered by setRemoteLoaded) should skip,
              // but the first real edit after that must save. Reset the flag
              // after the adoption tick is consumed.
              skipNextSave.current = true;
            }
          } catch (err) {
            if (active) {
              const msg = err instanceof Error ? err.message : "Initial upload failed";
              setError(msg);
              toast.error("Could not upload your data to the cloud: " + msg);
            }
          }
        }
        setRemoteLoaded(true);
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
  }, []);

  // Persist to Cloud (debounced) + mirror locally. Skip the save triggered by
  // the remote load itself to avoid a redundant write.
  useEffect(() => {
    if (!remoteLoaded) return;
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
  }, [state, remoteLoaded]);

  return { loading, error, remoteLoaded };
}
