DROP POLICY IF EXISTS "Admins read own bot links" ON public.telegram_admins;
DROP POLICY IF EXISTS "Admins remove own bot links" ON public.telegram_admins;
GRANT SELECT, INSERT, DELETE ON public.telegram_admins TO authenticated;
CREATE POLICY "Admins read bot admins" ON public.telegram_admins FOR SELECT TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'));
CREATE POLICY "Admins add bot admins by id" ON public.telegram_admins FOR INSERT TO authenticated
  WITH CHECK (public.has_role((select auth.uid()), 'admin') AND user_id IS NULL AND chat_id > 0);
CREATE POLICY "Admins remove bot admins" ON public.telegram_admins FOR DELETE TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'));