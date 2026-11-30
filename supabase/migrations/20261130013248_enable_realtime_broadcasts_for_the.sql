-- Enable realtime for finance_state so the app can subscribe to remote
-- changes and stay live across devices (e.g. web + mobile at the same time).
ALTER PUBLICATION supabase_realtime ADD TABLE public.finance_state;