CREATE OR REPLACE FUNCTION public.staff_issue(_outlet uuid, _plan uuid, _name text, _phone text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$ DECLARE p public.plans; c public.customers; q public.coupons; is_new boolean := false; BEGIN
IF NOT public.has_outlet_role(_outlet,'owner'::public.app_role) THEN RAISE EXCEPTION 'Only the owner can issue coupon packs.'; END IF;
IF _phone !~ '^[6-9][0-9]{9}$' OR length(trim(_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter a valid name and phone number'; END IF;
SELECT * INTO p FROM public.plans WHERE id=_plan AND outlet_id=_outlet AND active FOR SHARE;
IF p.id IS NULL THEN RAISE EXCEPTION 'Plan unavailable'; END IF;
SELECT * INTO c FROM public.customers WHERE phone=_phone FOR UPDATE;
IF c.id IS NULL THEN
  INSERT INTO public.customers(phone,name,created_by,updated_by) VALUES(_phone,trim(_name),auth.uid(),auth.uid()) RETURNING * INTO c;
  is_new := true;
END IF;
INSERT INTO public.coupons(plan_id,outlet_id,customer_id,meals_total,price_inr,valid_days,expires_at,created_by,updated_by) VALUES(p.id,_outlet,c.id,p.meal_count,p.price_inr,p.valid_days,now()+make_interval(days=>p.valid_days),auth.uid(),auth.uid()) RETURNING * INTO q;
RETURN jsonb_build_object('customer_code',CASE WHEN is_new THEN c.customer_code ELSE NULL END,'existing_customer',NOT is_new,'coupon_code',q.code,'name',CASE WHEN is_new THEN c.name ELSE trim(_name) END,'meals_total',q.meals_total,'expires_at',q.expires_at);
END $function$;