import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mergeFinanceState } from "./merge-state";

// Per-user finance state is stored as a single JSONB row in finance_state,
// RLS-isolated to the caller. These read/write that row using the auth-scoped
// supabase client that requireSupabaseAuth puts on the handler context.
//
// FAMILY SHARING: a member (invited by an owner) reads/writes the OWNER's
// finance_state row, not their own. We resolve the effective owner id by
// checking family_members for an active membership; otherwise the caller is
// their own owner.

type AuthCtx = { supabase: any; userId: string };

async function effectiveOwnerId(ctx: AuthCtx): Promise<string> {
  const { data } = await ctx.supabase
    .from("family_members")
    .select("owner_id")
    .eq("member_id", ctx.userId)
    .eq("status", "active")
    .maybeSingle();
  return (data?.owner_id as string | undefined) ?? ctx.userId;
}

export const getFinanceState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx);
    const { data, error } = await ctx.supabase
      .from("finance_state")
      .select("data, updated_at")
      .eq("user_id", ownerId)
      .maybeSingle();
    if (error) throw error;
    // Return the row's updated_at alongside the data so cloud-sync can
    // timestamp-guard remote adoptions against our own last write (the
    // fix for a stale DB read reverting a just-made confirm/unconfirm).
    return {
      data: (data?.data ?? null) as any,
      updated_at: (data?.updated_at as string | undefined) ?? null,
    } as any;
  });

export const setFinanceState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      state: z.any(),
      // The row version this device last read or wrote. When it no longer
      // matches the stored row, another device wrote in between and the write
      // is MERGED instead of blindly overwriting — otherwise a stale tab
      // silently deletes whatever the phone just added.
      baseUpdatedAt: z.string().nullish(),
    }),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx);

    const { data: existing, error: readErr } = await ctx.supabase
      .from("finance_state")
      .select("data, updated_at")
      .eq("user_id", ownerId)
      .maybeSingle();
    if (readErr) throw readErr;

    const stored = (existing as any)?.data ?? null;
    const storedAt = ((existing as any)?.updated_at as string | undefined) ?? null;
    const base = data.baseUpdatedAt ?? null;

    // Only merge when the stored row moved on since this device last saw it.
    // A matching version means this device is up to date and its blob is
    // authoritative, so the plain overwrite (the common case) stays cheap.
    let payload = data.state;
    let merged = false;
    if (stored && storedAt && base !== storedAt) {
      payload = mergeFinanceState(data.state, stored, base);
      merged = true;
    }

    // updated_at is set by a server-side trigger (now()), NOT the client.
    // Sending a client timestamp here would let a device whose clock drifts
    // ahead of the server stamp a future updated_at, which the stale-read
    // guard on other devices would then reject forever ("web not syncing to
    // mobile"). Omit it so the trigger owns the clock.
    const { data: row, error } = await ctx.supabase
      .from("finance_state")
      .upsert({ user_id: ownerId, data: payload }, { onConflict: "user_id" })
      .select("updated_at")
      .single();
    if (error) throw error;
    // When a merge happened the caller's local copy is missing the records that
    // were rescued from the stored row, so hand the merged blob back for the
    // client to adopt immediately.
    return {
      updated_at: (row as any)?.updated_at ?? null,
      merged,
      data: merged ? payload : null,
    } as any;
  });
