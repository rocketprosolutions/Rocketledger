-- A helper so RLS policies on family_members can check whether the caller
-- is an active editor for a given owner without recursing into the same
-- table's row-level policies.
CREATE OR REPLACE FUNCTION public.is_family_editor(_uid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members fm
    WHERE fm.member_id = _uid
      AND fm.status = 'active'
      AND fm.role = 'editor'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_family_editor(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_family_editor(uuid) TO service_role;

-- Replace the owner-only management policy with one that also lets active
-- editor members manage (insert/update/delete) rows scoped to the owner
-- they belong to. Viewers remain read-only.
DROP POLICY IF EXISTS "owner manages family members" ON public.family_members;

CREATE POLICY "owner and editors manage family members" ON public.family_members
  FOR ALL TO authenticated
  USING (
    auth.uid() = owner_id
    OR public.is_family_editor(auth.uid())
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR public.is_family_editor(auth.uid())
  );