DROP POLICY IF EXISTS "Staff add customers" ON public.customers;
DROP POLICY IF EXISTS "Staff edit customers" ON public.customers;
REVOKE INSERT, UPDATE, DELETE ON public.customers FROM authenticated, anon;
DROP POLICY IF EXISTS "Staff add walkins" ON public.walkin_events;
REVOKE INSERT, UPDATE, DELETE ON public.walkin_events FROM authenticated, anon;
REVOKE UPDATE, INSERT, DELETE ON public.bookings FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.seats_free_at(uuid, time) FROM public, anon, authenticated;
DROP POLICY IF EXISTS "Anyone reads announcements" ON public.announcements;
CREATE POLICY "Anyone reads current announcements" ON public.announcements FOR SELECT TO anon, authenticated
USING (published_at <= now() AND (expires_at IS NULL OR expires_at > now()));
DROP POLICY IF EXISTS "Anyone reads templates" ON public.slot_templates;
CREATE POLICY "Anyone reads active templates" ON public.slot_templates FOR SELECT TO anon, authenticated USING (active);