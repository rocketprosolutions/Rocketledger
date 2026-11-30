-- Security advisor: pin the search_path on the trigger function so a
-- hostile caller can't shadow public tables. It only touches NEW.updated_at.
ALTER FUNCTION public.touch_finance_state_updated_at()
SET search_path = public;