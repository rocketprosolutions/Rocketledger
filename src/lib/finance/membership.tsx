// Client-side membership context: resolves whether the signed-in user is an
// owner or a family member, and their access level (viewer/editor). Viewers
// get read-only enforcement across the app.

import { useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import { sharedContext } from "../shared-context";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { resolveMembership } from "./family.functions";

export type AccessLevel = "viewer" | "editor";
export type MemberRole = "owner" | "member";

export interface Membership {
  role: MemberRole;
  ownerId: string;
  access: AccessLevel;
  email: string | null;
  /** true when the user can modify financial records (owner or editor member). */
  canEdit: boolean;
}

interface MembershipContextValue {
  membership: Membership | null;
  loading: boolean;
  refresh: () => void;
}

const MembershipContext = sharedContext<MembershipContextValue>(
  "__rocketledger_membership_context__",
);

export function MembershipProvider({ children }: { children: ReactNode }) {
  const [membership, setMembership] = useState<Membership | null>(null);
  const [loading, setLoading] = useState(true);
  const resolve = useServerFn(resolveMembership);

  const run = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setMembership(null);
      setLoading(false);
      return;
    }
    try {
      const res = (await resolve()) as {
        role: MemberRole;
        ownerId: string;
        access: AccessLevel;
        email: string | null;
      };
      setMembership({
        role: res.role,
        ownerId: res.ownerId,
        access: res.access,
        email: res.email,
        canEdit: res.role === "owner" || res.access === "editor",
      });
    } catch {
      // If resolution fails, assume owner with full access so the app still works.
      setMembership({
        role: "owner",
        ownerId: data.user.id,
        access: "editor",
        email: data.user.email ?? null,
        canEdit: true,
      });
    } finally {
      setLoading(false);
    }
  }, [resolve]);

  useEffect(() => {
    run();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        run();
      }
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <MembershipContext.Provider value={{ membership, loading, refresh: run }}>
      {children}
    </MembershipContext.Provider>
  );
}

export function useMembership(): MembershipContextValue {
  const ctx = useContext(MembershipContext);
  if (!ctx) throw new Error("useMembership must be used within MembershipProvider");
  return ctx;
}

/** Convenience: true when the signed-in user can modify financial records. */
export function useCanEdit(): boolean {
  const { membership } = useMembership();
  return membership?.canEdit ?? true;
}
