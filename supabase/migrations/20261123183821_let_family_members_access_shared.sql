CREATE POLICY "family member access finance state" ON public.finance_state
  FOR ALL TO authenticated
  USING (
    user_id = (
      SELECT owner_id FROM public.family_members
      WHERE member_id = auth.uid() AND status = 'active'
    )
  )
  WITH CHECK (
    user_id = (
      SELECT owner_id FROM public.family_members
      WHERE member_id = auth.uid() AND status = 'active'
    )
  );