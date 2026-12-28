import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Family sharing server functions.
//
// Model: an owner invites members by email. The member's finance_state is the
// OWNER's row — members read/write the shared ledger, not their own. A member
// is auto-linked to the owner when they sign in: any pending invitation whose
// email matches the signed-in user's email gets its member_id filled in and
// status set to 'active'.
//
// Editor members can invite further members into the SAME shared account
// (the owner's). They resolve the effective owner_id via their own
// membership row before any insert/update/delete so the new invitation lands
// under the real owner, not under the inviting member.
//
// RLS:
//  - owners can manage their own family_members rows
//  - active editor members can also manage rows scoped to the owner they belong to
//    (public.is_family_editor_of(owner_id) — it only ever answers about the caller)
//  - members can SELECT the row that points at them (by member_id)
//  - an invitee claims their pending row through public.claim_family_invitation(),
//    which only touches the pending row addressed to their own verified email
//  - members can read/write the owner's finance_state row (inline-subquery policy)

type AuthCtx = { supabase: any; userId: string; claims: any };

export interface FamilyMemberDTO {
  id: string;
  email: string;
  memberId: string | null;
  role: "viewer" | "editor";
  status: "pending" | "active" | "revoked";
  createdAt: string;
}

// Resolve the effective owner for the signed-in user: themselves, or the
// owner who invited them (if they have an active membership). Also links any
// pending invitation matching the caller's email on first sign-in.
export const resolveMembership = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as any as AuthCtx;
    const supabase = ctx.supabase;
    const userId = ctx.userId;
    const email = (ctx.claims?.email as string | undefined)?.toLowerCase().trim();

    // Link pending invitations by email (first sign-in / signup).
    //
    // This goes through a SECURITY DEFINER helper rather than a direct UPDATE:
    // the invitee does not own the row yet, so no RLS policy would let them
    // write it, and the claim silently did nothing — a brand-new invited
    // account opened empty. The helper only ever touches the pending row
    // addressed to the caller's own verified email and writes just
    // member_id/status/updated_at, so it cannot be used to promote a role.
    if (email) {
      const { error: claimError } = await supabase.rpc("claim_family_invitation");
      if (claimError) {
        console.warn("[resolveMembership] claim invitation:", claimError.message);
      }
    }

    // Is this user a member of someone else's family? (read their own row)
    const { data: memberRow } = await supabase
      .from("family_members")
      .select("owner_id, role, status")
      .eq("member_id", userId)
      .maybeSingle();

    if (memberRow && memberRow.status === "active") {
      return {
        role: "member" as const,
        ownerId: memberRow.owner_id as string,
        access: memberRow.role as "viewer" | "editor",
        email: email ?? null,
      };
    }

    return {
      role: "owner" as const,
      ownerId: userId,
      access: "editor" as const,
      email: email ?? null,
    };
  });

// Resolve the effective owner_id for the signed-in user. Owners are their own
// owner; members use the owner they belong to. Used by the management fns so
// editor members invite into the shared account, not their own (empty) one.
async function effectiveOwnerId(supabase: any, userId: string): Promise<string> {
  const { data: memberRow } = await supabase
    .from("family_members")
    .select("owner_id, status")
    .eq("member_id", userId)
    .maybeSingle();
  if (memberRow && memberRow.status === "active") return memberRow.owner_id as string;
  return userId;
}

export const listFamilyMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx.supabase, ctx.userId);
    const { data, error } = await ctx.supabase
      .from("family_members")
      .select("id, email, member_id, role, status, created_at")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as FamilyMemberDTO[];
  });

export const inviteFamilyMember = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().email(), role: z.enum(["viewer", "editor"]) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx.supabase, ctx.userId);
    const email = data.email.toLowerCase().trim();
    const { data: row, error } = await ctx.supabase
      .from("family_members")
      .insert({
        owner_id: ownerId,
        email,
        role: data.role,
        status: "pending",
      })
      .select("id, email, member_id, role, status, created_at")
      .single();
    if (error) {
      // unique violation -> already invited
      if (error.code === "23505") {
        throw new Error("That email has already been invited.");
      }
      throw error;
    }

    // Send the invitee an email invitation to create their RocketLedger
    // account and set a password. Best-effort: a duplicate (the user already
    // exists) is fine — the family_members row above still links them on
    // their next sign-in. Never let an email failure strand the invite.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      let emailRedirectTo: string | undefined;
      try {
        const { getRequest } = await import("@tanstack/react-start/server");
        const req = getRequest();
        if (req) emailRedirectTo = `${new URL(req.url).origin}/auth`;
      } catch {
        // no request context — let Cloud use its default site URL
      }
      const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
        emailRedirectTo,
      } as any);
      if (inviteError) {
        // "already exists" / "already invited" is fine — the pending row still
        // links them on sign-up. Log anything else but never throw over the row.
        console.warn("[inviteFamilyMember] invite email:", inviteError.message);
      }
    } catch (e) {
      console.warn("[inviteFamilyMember] could not send invite email:", e);
    }

    return row as FamilyMemberDTO;
  });

export const updateFamilyMember = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), role: z.enum(["viewer", "editor"]).optional() }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx.supabase, ctx.userId);
    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    if (data.role) patch["role"] = data.role;
    const { data: row, error } = await ctx.supabase
      .from("family_members")
      .update(patch)
      .eq("id", data.id)
      .eq("owner_id", ownerId)
      .select("id, email, member_id, role, status, created_at")
      .single();
    if (error) throw error;
    return row as FamilyMemberDTO;
  });

export const removeFamilyMember = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const ownerId = await effectiveOwnerId(ctx.supabase, ctx.userId);
    const { error } = await ctx.supabase
      .from("family_members")
      .delete()
      .eq("id", data.id)
      .eq("owner_id", ownerId);
    if (error) throw error;
    return { ok: true };
  });
