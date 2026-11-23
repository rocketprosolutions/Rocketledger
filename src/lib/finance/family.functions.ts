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
// RLS:
//  - owners can manage their own family_members rows
//  - members can SELECT the row that points at them (by member_id)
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
    if (email) {
      await supabase
        .from("family_members")
        .update({ member_id: userId, status: "active", updated_at: new Date().toISOString() })
        .eq("email", email)
        .eq("status", "pending")
        .is("member_id", null);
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

export const listFamilyMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as any as AuthCtx;
    const { data, error } = await ctx.supabase
      .from("family_members")
      .select("id, email, member_id, role, status, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as FamilyMemberDTO[];
  });

export const inviteFamilyMember = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().email(), role: z.enum(["viewer", "editor"]) }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const email = data.email.toLowerCase().trim();
    const { data: row, error } = await ctx.supabase
      .from("family_members")
      .insert({
        owner_id: ctx.userId,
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
    return row as FamilyMemberDTO;
  });

export const updateFamilyMember = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string(), role: z.enum(["viewer", "editor"]).optional() }))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const ctx = context as any as AuthCtx;
    const patch: Record<string, any> = { updated_at: new Date().toISOString() };
    if (data.role) patch["role"] = data.role;
    const { data: row, error } = await ctx.supabase
      .from("family_members")
      .update(patch)
      .eq("id", data.id)
      .eq("owner_id", ctx.userId)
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
    const { error } = await ctx.supabase
      .from("family_members")
      .delete()
      .eq("id", data.id)
      .eq("owner_id", ctx.userId);
    if (error) throw error;
    return { ok: true };
  });
