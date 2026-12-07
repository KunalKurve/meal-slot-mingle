DROP POLICY IF EXISTS "Anyone reads slots" ON public.slots;
REVOKE SELECT ON public.slots FROM anon;
CREATE POLICY "Staff read outlet slots" ON public.slots FOR SELECT TO authenticated USING (public.has_outlet_role(outlet_id));