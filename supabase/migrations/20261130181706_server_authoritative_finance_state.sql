-- Make finance_state.updated_at SERVER-AUTHORITATIVE so web and mobile
-- compare against the same monotonic clock. Previously setFinanceState
-- wrote a client-generated new Date().toISOString(); when a device's
-- clock drifted ahead of the server, its persisted last-write timestamp
-- ended up newer than a genuinely-newer write from another device, so the
-- stale-read guard rejected the other device's update forever (web changes
-- not syncing to mobile until a full reload). A trigger overrides whatever
-- the client sent with the server's now() on every write.

CREATE OR REPLACE FUNCTION public.touch_finance_state_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS finance_state_touch_updated_at ON public.finance_state;

CREATE TRIGGER finance_state_touch_updated_at
BEFORE INSERT OR UPDATE ON public.finance_state
FOR EACH ROW
EXECUTE FUNCTION public.touch_finance_state_updated_at();

-- Backfill any rows whose updated_at predates the trigger so the guard
-- has a sane baseline to compare against.
UPDATE public.finance_state SET updated_at = now() WHERE updated_at IS NULL;