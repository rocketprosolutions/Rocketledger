CREATE TABLE public.finance_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_state TO authenticated;
GRANT ALL ON public.finance_state TO service_role;
ALTER TABLE public.finance_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner finance state" ON public.finance_state
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);