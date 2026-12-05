CREATE OR REPLACE FUNCTION public.customer_coupons(_phone text,_customer_code text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT jsonb_build_object('name',c.name,'customer_code',c.customer_code,'coupons',coalesce((SELECT jsonb_agg(jsonb_build_object('id',q.id,'code',q.code,'meals_total',q.meals_total,'meals_used',q.meals_used,'expires_at',q.expires_at,'status',CASE WHEN q.expires_at<=now() THEN 'expired' ELSE q.status::text END,'plan_name',p.name)) FROM public.coupons q JOIN public.plans p ON p.id=q.plan_id WHERE q.customer_id=c.id),'[]'::jsonb)) FROM public.customers c WHERE c.phone=_phone AND c.customer_code=upper(trim(_customer_code)) $$;
REVOKE ALL ON FUNCTION public.customer_coupons(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_coupons(text,text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.staff_issue(_outlet uuid,_plan uuid,_name text,_phone text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE p public.plans; c public.customers; q public.coupons; BEGIN
IF NOT public.has_outlet_role(_outlet) THEN RAISE EXCEPTION 'Access denied'; END IF;
IF _phone !~ '^[6-9][0-9]{9}$' OR length(trim(_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter a valid name and phone number'; END IF;
SELECT * INTO p FROM public.plans WHERE id=_plan AND outlet_id=_outlet AND active FOR SHARE;
IF p.id IS NULL THEN RAISE EXCEPTION 'Plan unavailable'; END IF;
INSERT INTO public.customers(phone,name,created_by,updated_by) VALUES(_phone,trim(_name),auth.uid(),auth.uid()) ON CONFLICT(phone) DO UPDATE SET phone=excluded.phone RETURNING * INTO c;
INSERT INTO public.coupons(plan_id,outlet_id,customer_id,meals_total,price_inr,valid_days,expires_at,created_by,updated_by) VALUES(p.id,_outlet,c.id,p.meal_count,p.price_inr,p.valid_days,now()+make_interval(days=>p.valid_days),auth.uid(),auth.uid()) RETURNING * INTO q;
RETURN jsonb_build_object('customer_code',c.customer_code,'coupon_code',q.code,'name',c.name,'meals_total',q.meals_total,'expires_at',q.expires_at);
END $$;
REVOKE ALL ON FUNCTION public.staff_issue(uuid,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_issue(uuid,uuid,text,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.staff_redeem(_outlet uuid,_coupon uuid,_meal public.meal_type) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE q public.coupons; BEGIN
IF NOT public.has_outlet_role(_outlet) THEN RAISE EXCEPTION 'Access denied'; END IF;
UPDATE public.coupons SET meals_used=meals_used+1,status=CASE WHEN meals_used+1=meals_total THEN 'exhausted'::public.coupon_status ELSE status END,updated_by=auth.uid() WHERE id=_coupon AND outlet_id=_outlet AND status='active' AND meals_used<meals_total AND expires_at>now() RETURNING * INTO q;
IF q.id IS NULL THEN RAISE EXCEPTION 'Coupon is expired, exhausted or unavailable'; END IF;
INSERT INTO public.redemptions(coupon_id,outlet_id,staff_id,meal_type) VALUES(q.id,_outlet,auth.uid(),_meal);
RETURN jsonb_build_object('remaining',q.meals_total-q.meals_used);
END $$;
REVOKE ALL ON FUNCTION public.staff_redeem(uuid,uuid,public.meal_type) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_redeem(uuid,uuid,public.meal_type) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.staff_booking_action(_id uuid,_status public.booking_status) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE b public.bookings; sid uuid; BEGIN
SELECT slot_id INTO sid FROM public.bookings WHERE id=_id;
PERFORM 1 FROM public.slots WHERE id=sid FOR UPDATE;
SELECT * INTO b FROM public.bookings WHERE id=_id FOR UPDATE;
IF b.id IS NULL OR NOT public.has_outlet_role(b.outlet_id) THEN RAISE EXCEPTION 'Access denied'; END IF;
IF NOT ((b.status='booked' AND _status IN ('checked_in','no_show')) OR (b.status='checked_in' AND _status='left')) THEN RAISE EXCEPTION 'Invalid booking status change'; END IF;
IF _status='checked_in' AND public.seats_free_at(sid,b.arrival_time)<0 THEN RAISE EXCEPTION 'Hall is full'; END IF;
UPDATE public.bookings SET status=_status,checked_in_at=CASE WHEN _status='checked_in' THEN now() ELSE checked_in_at END,left_at=CASE WHEN _status='left' THEN now() ELSE left_at END,updated_by=auth.uid() WHERE id=b.id;
IF _status='no_show' THEN UPDATE public.customers SET no_show_count=no_show_count+1,updated_by=auth.uid() WHERE id=b.customer_id; END IF;
END $$;
REVOKE ALL ON FUNCTION public.staff_booking_action(uuid,public.booking_status) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_booking_action(uuid,public.booking_status) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.staff_walkin(_slot uuid,_delta int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE s public.slots; n int; BEGIN
SELECT * INTO s FROM public.slots WHERE id=_slot FOR UPDATE;
IF s.id IS NULL OR NOT public.has_outlet_role(s.outlet_id) THEN RAISE EXCEPTION 'Access denied'; END IF;
IF _delta IS NULL OR _delta NOT BETWEEN -20 AND 20 OR _delta=0 THEN RAISE EXCEPTION 'Invalid count'; END IF;
SELECT greatest(0,coalesce(sum(delta),0)) INTO n FROM public.walkin_events WHERE slot_id=s.id;
IF n+_delta<0 OR (_delta>0 AND public.seats_free_at(s.id,(now() AT TIME ZONE 'Asia/Kolkata')::time)<_delta) THEN RAISE EXCEPTION 'Walk-in count would exceed available seats or go below zero'; END IF;
INSERT INTO public.walkin_events(outlet_id,slot_id,delta,created_by) VALUES(s.outlet_id,s.id,_delta,auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.staff_walkin(uuid,int) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_walkin(uuid,int) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.process_no_shows() RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE n int; BEGIN
WITH changed AS (UPDATE public.bookings b SET status='no_show' FROM public.slots s WHERE b.slot_id=s.id AND b.status='booked' AND (s.date+b.arrival_time) AT TIME ZONE 'Asia/Kolkata' + interval '20 minutes'<=now() RETURNING b.customer_id), counts AS (SELECT customer_id,count(*)::int n FROM changed GROUP BY customer_id), updated AS (UPDATE public.customers c SET no_show_count=c.no_show_count+x.n FROM counts x WHERE c.id=x.customer_id RETURNING x.n) SELECT coalesce(sum(updated.n),0)::int INTO n FROM updated;
RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.process_no_shows() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.process_no_shows() TO service_role;
CREATE OR REPLACE FUNCTION public.owner_access(_outlet uuid,_user uuid,_role public.app_role,_remove boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
IF NOT public.has_outlet_role(_outlet,'owner') THEN RAISE EXCEPTION 'Owner access required'; END IF;
IF _user=auth.uid() AND _remove THEN RAISE EXCEPTION 'You cannot remove your own access'; END IF;
IF _remove THEN DELETE FROM public.user_roles WHERE outlet_id=_outlet AND user_id=_user AND role=_role;
ELSE INSERT INTO public.user_roles(outlet_id,user_id,role) VALUES(_outlet,_user,_role) ON CONFLICT DO NOTHING; END IF;
END $$;
REVOKE ALL ON FUNCTION public.owner_access(uuid,uuid,public.app_role,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_access(uuid,uuid,public.app_role,boolean) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.owner_outlet(_name text,_address text,_capacity int) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE o uuid; BEGIN
IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='owner') THEN RAISE EXCEPTION 'Owner access required'; END IF;
IF length(trim(_name)) NOT BETWEEN 1 AND 80 OR _capacity<=0 THEN RAISE EXCEPTION 'Enter an outlet name and positive capacity'; END IF;
INSERT INTO public.outlets(name,address,seat_capacity,created_by,updated_by) VALUES(trim(_name),_address,_capacity,auth.uid(),auth.uid()) RETURNING id INTO o;
INSERT INTO public.user_roles(user_id,role,outlet_id) VALUES(auth.uid(),'owner',o);
RETURN o;
END $$;
REVOKE ALL ON FUNCTION public.owner_outlet(text,text,int) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_outlet(text,text,int) TO authenticated,service_role;