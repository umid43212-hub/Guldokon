ALTER TABLE public.telegram_link_codes ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.telegram_admins ALTER COLUMN user_id DROP NOT NULL;