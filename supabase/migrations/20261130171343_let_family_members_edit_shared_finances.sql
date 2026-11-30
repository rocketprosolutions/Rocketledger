-- A family member (editor) shares the OWNER's finance_state row. The existing
-- RLS policy "owner finance state" only allows auth.uid() = user_id, so a
-- member's setFinanceState upsert (which writes the owner's user_id) was
-- silently blocked by RLS — the cloud never got the member's confirmations,
-- so on refresh the cloud load pulled the owner's row without them and the
-- confirmation reverted ("not saving changes" bug).

-- Let an active family member read/write the owner's finance_state row.
CREATE POLICY "family members edit shared finance state"
  ON public.finance_state
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.family_members fm
      WHERE fm.member_id = auth.uid()
        AND fm.owner_id = finance_state.user_id
        AND fm.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.family_members fm
      WHERE fm.member_id = auth.uid()
        AND fm.owner_id = finance_state.user_id
        AND fm.status = 'active'
    )
  );