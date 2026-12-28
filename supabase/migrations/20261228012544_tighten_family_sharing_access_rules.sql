-- Tighten the family-sharing helpers.
--
-- `is_family_editor(_uid uuid)` was SECURITY DEFINER and callable by any
-- signed-in user through /rest/v1/rpc/is_family_editor, so anyone could probe
-- whether an arbitrary user id is an active editor. It also ignored the owner,
-- so an editor of one family could manage every family's rows.
--
-- Replace it with `is_family_editor_of(_owner uuid)`, which only ever answers
-- about the CALLER (member_id = auth.uid()) and only for the owner being
-- checked, so the RPC endpoint reveals nothing the caller does not already
-- know and the policy can no longer cross family boundaries.

CREATE OR REPLACE FUNCTION public.is_family_editor_of(_owner uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.family_members fm
     WHERE fm.member_id = auth.uid()
       AND fm.owner_id = _owner
       AND fm.status = 'active'
       AND fm.role = 'editor'
  );
$$;

REVOKE ALL ON FUNCTION public.is_family_editor_of(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_family_editor_of(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_family_editor_of(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_family_editor_of(uuid) TO service_role;

DROP POLICY IF EXISTS "owner and editors manage family members" ON public.family_members;

CREATE POLICY "owner and editors manage family members" ON public.family_members
  FOR ALL TO authenticated
  USING (auth.uid() = owner_id OR public.is_family_editor_of(owner_id))
  WITH CHECK (auth.uid() = owner_id OR public.is_family_editor_of(owner_id));

-- The old uid-taking helper is no longer referenced by any policy.
DROP FUNCTION IF EXISTS public.is_family_editor(uuid);

-- An invited person could not link themselves: the only UPDATE path on
-- family_members required being the owner or an existing editor, so a pending
-- invitation stayed unclaimed and the new account opened empty. Give the
-- invitee a narrow, self-scoped way to claim it — the helper only ever touches
-- the pending row addressed to the caller's own verified email, and writes only
-- member_id / status / updated_at, so a viewer cannot promote themselves.
CREATE OR REPLACE FUNCTION public.claim_family_invitation()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.family_members
     SET member_id = auth.uid(),
         status = 'active',
         updated_at = now()
   WHERE member_id IS NULL
     AND status = 'pending'
     AND auth.uid() IS NOT NULL
     AND lower(email) = lower(coalesce(auth.email(), ''));
$$;

REVOKE ALL ON FUNCTION public.claim_family_invitation() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_family_invitation() FROM anon;
GRANT EXECUTE ON FUNCTION public.claim_family_invitation() TO authenticated;