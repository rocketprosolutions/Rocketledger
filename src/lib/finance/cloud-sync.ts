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

const LOCAL_KEY = "myfinance-pro-state-v1";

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
          setState(() => hydrateState(remote));
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(LOCAL_KEY, JSON.stringify(hydrateState(remote)));
            } catch {
              // quota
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
        setError(err instanceof Error ? err.message : "Save failed");
      }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, remoteLoaded]);

  return { loading, error, remoteLoaded };
}
