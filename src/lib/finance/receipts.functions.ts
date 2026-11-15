// Receipt upload: signed-URL upload to the private "receipts" Cloud storage
// bucket, keyed by the signed-in user's id. Returns a public object path
// the expense record stores; a signed URL is fetched on demand to view.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type AuthCtx = { supabase: any; userId: string };

const BUCKET = "receipts";

// Create a signed upload URL for a new receipt object. The browser uploads
// the file directly; this only authorizes the path for the caller.
export const createReceiptUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      contentType: z.string().min(1).max(200),
      ext: z
        .string()
        .min(1)
        .max(10)
        .regex(/^[a-zA-Z0-9]+$/),
    }),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const path = `${ctx.userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${data.ext}`;
    const { data: up, error } = await ctx.supabase.storage
      .from(BUCKET)
      .createSignedUploadUrl(path, { upsert: false });
    if (error) throw error;
    return { path, token: up.token, signedUrl: up.signedUrl } as {
      path: string;
      token?: string;
      signedUrl?: string;
    };
  });

// Resolve a stored object path to a short-lived signed read URL so the
// expense detail can display the receipt image without a public bucket.
export const getReceiptSignedUrl = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ path: z.string().min(1).max(500) }))
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const { data: url, error } = await ctx.supabase.storage
      .from(BUCKET)
      .createSignedUrl(data.path, 60); // 60s signed URL
    if (error) throw error;
    return { url: url.signedUrl as string | null };
  });

// Delete a receipt object when an expense is removed or its receipt cleared.
export const deleteReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ path: z.string().min(1).max(500) }))
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const { error } = await ctx.supabase.storage.from(BUCKET).remove([data.path]);
    if (error) throw error;
    return { ok: true };
  });
