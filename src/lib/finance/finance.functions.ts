import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Per-user finance state is stored as a single JSONB row in finance_state,
// RLS-isolated to the caller. These read/write that row using the auth-scoped
// supabase client that requireSupabaseAuth puts on the handler context.
type AuthCtx = { supabase: any; userId: string };

export const getFinanceState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as any as AuthCtx;
    const { data, error } = await ctx.supabase.from("finance_state").select("data").maybeSingle();
    if (error) throw error;
    return (data?.data ?? null) as any;
  });

export const setFinanceState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.any())
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const { error } = await ctx.supabase
      .from("finance_state")
      .upsert(
        { user_id: ctx.userId, data, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) throw error;
    return data as any;
  });
