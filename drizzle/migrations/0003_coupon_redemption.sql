CREATE OR REPLACE FUNCTION public.redeem_coupon(_code text,_meal_type public.meal_type) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE c public.coupons; n text; BEGIN
IF _code IS NULL OR length(trim(_code)) NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'Enter a coupon code.'; END IF;
SELECT * INTO c FROM public.coupons WHERE code=upper(trim(_code)) FOR UPDATE;
IF c.id IS NULL THEN RAISE EXCEPTION 'Coupon not found. Check the code.'; END IF;
IF NOT public.has_outlet_role(c.outlet_id) THEN RAISE EXCEPTION 'Not authorised to redeem at this outlet.'; END IF;
IF c.status<>'active' THEN RAISE EXCEPTION 'This coupon is not active. Ask a manager.'; END IF;
IF c.meals_used>=c.meals_total THEN RAISE EXCEPTION 'No meals left on this coupon.'; END IF;
IF c.expires_at IS NOT NULL AND c.expires_at<now() THEN RAISE EXCEPTION 'This coupon expired and cannot be redeemed.'; END IF;
UPDATE public.coupons SET meals_used=meals_used+1,status=CASE WHEN meals_used+1>=meals_total THEN 'exhausted'::public.coupon_status ELSE status END WHERE id=c.id RETURNING * INTO c;
INSERT INTO public.redemptions(coupon_id,outlet_id,staff_id,meal_type) VALUES(c.id,c.outlet_id,auth.uid(),_meal_type);
SELECT cu.name INTO n FROM public.customers cu WHERE cu.id=c.customer_id;
RETURN jsonb_build_object('customer_name',n,'meals_remaining',c.meals_total-c.meals_used,'meal_type',_meal_type,'redeemed_at',now());
END $$;
REVOKE ALL ON FUNCTION public.redeem_coupon(text,public.meal_type) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.redeem_coupon(text,public.meal_type) TO authenticated,service_role;
