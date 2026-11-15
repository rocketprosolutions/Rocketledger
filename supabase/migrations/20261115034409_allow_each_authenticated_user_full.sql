-- Grant each authenticated user read/write access ONLY to objects they own
-- in the private "receipts" bucket. This is the one permitted write to the
-- storage schema (storage.objects RLS policies).
CREATE POLICY "owner receipts bucket access" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'receipts' AND owner_id = (select auth.uid()::text))
  WITH CHECK (bucket_id = 'receipts' AND owner_id = (select auth.uid()::text));