ALTER TABLE public.shop_settings ADD COLUMN required_channels text NOT NULL DEFAULT '';

CREATE TABLE public.telegram_users (
  chat_id bigint PRIMARY KEY,
  first_name text NOT NULL DEFAULT '',
  username text NOT NULL DEFAULT '',
  referred_by bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (referred_by IS NULL OR referred_by <> chat_id)
);
CREATE INDEX telegram_users_referred_by_idx ON public.telegram_users (referred_by);
GRANT SELECT ON public.telegram_users TO authenticated;
GRANT ALL ON public.telegram_users TO service_role;
ALTER TABLE public.telegram_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read bot users" ON public.telegram_users FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE VIEW public.referral_stats WITH (security_invoker = true) AS
  SELECT u.chat_id, u.first_name, u.username, count(r.chat_id)::int AS invited
  FROM public.telegram_users u
  JOIN public.telegram_users r ON r.referred_by = u.chat_id
  GROUP BY u.chat_id, u.first_name, u.username;
GRANT SELECT ON public.referral_stats TO authenticated;
GRANT SELECT ON public.referral_stats TO service_role;