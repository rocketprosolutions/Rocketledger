import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
      .select("data")
      .eq("user_id", ownerId)
      .maybeSingle();
    if (error) throw error;
    return (data?.data ?? null) as any;
  });

export const setFinanceState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.any())
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx);
    const { data: row, error } = await ctx.supabase
      .from("finance_state")
      .upsert(
        { user_id: ownerId, data, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      )
      .select("updated_at")
      .single();
    if (error) throw error;
    return { updated_at: (row as any)?.updated_at ?? null } as any;
  });
