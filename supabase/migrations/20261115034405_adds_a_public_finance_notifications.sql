-- Persistent per-user financial notifications/alerts (bills due, budget over,
-- cash shortfalls, goal off-track). RLS-isolated to the caller, matching the
-- existing finance tables. Acknowledged records stay for audit history.
CREATE TABLE IF NOT EXISTS public.finance_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  ref_type text,
  ref_id text,
  amount bigint,
  due_date date,
  acknowledged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_notifications TO authenticated;
GRANT ALL ON public.finance_notifications TO service_role;
ALTER TABLE public.finance_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner finance notifications" ON public.finance_notifications
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);