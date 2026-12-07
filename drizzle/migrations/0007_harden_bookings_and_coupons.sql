CREATE OR REPLACE FUNCTION public.gen_code(len int) RETURNS text LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i-1) % 31), 1), '')
  FROM (SELECT extensions.gen_random_bytes(len) AS b) r, generate_series(1, len) i
$$;

DROP POLICY IF EXISTS "Staff update outlet bookings" ON public.bookings;
REVOKE UPDATE ON public.bookings FROM authenticated, anon;

DROP FUNCTION IF EXISTS public.customer_book(uuid,time,int,text,text);
CREATE FUNCTION public.customer_book(_slot uuid, _arrival time, _party int, _name text, _phone text, _customer_code text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE s public.slots; c public.customers; b public.bookings; at_time timestamptz; free int; is_new boolean := false; BEGIN
IF _party IS NULL OR _party NOT BETWEEN 1 AND 20 OR _name IS NULL OR length(trim(_name)) NOT BETWEEN 1 AND 80 OR _phone IS NULL OR _phone !~ '^[6-9][0-9]{9}$' THEN RAISE EXCEPTION 'Enter a name, valid 10-digit phone number and party size from 1 to 20.'; END IF;
SELECT * INTO s FROM public.slots WHERE id=_slot FOR UPDATE;
IF s.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.outlets WHERE id=s.outlet_id AND active) THEN RAISE EXCEPTION 'This meal session is unavailable.'; END IF;
IF _arrival IS NULL OR _arrival<s.start_time OR _arrival>s.end_time-interval '30 minutes' OR mod(extract(epoch FROM (_arrival-s.start_time))::int,1800)<>0 THEN RAISE EXCEPTION 'Choose an available 30-minute arrival time.'; END IF;
at_time := (s.date+_arrival) AT TIME ZONE 'Asia/Kolkata';
IF s.date>(now() AT TIME ZONE 'Asia/Kolkata')::date+3 OR at_time<=now()+interval '30 minutes' THEN RAISE EXCEPTION 'Booking opens three days ahead and closes 30 minutes before arrival.'; END IF;
SELECT * INTO c FROM public.customers WHERE phone=_phone;
IF c.id IS NOT NULL THEN
  IF _customer_code IS NULL OR c.customer_code<>upper(trim(_customer_code)) THEN RAISE EXCEPTION 'This mobile number is already registered. Enter your customer ID to book.'; END IF;
END IF;
free:=public.seats_free_at(s.id,_arrival);
IF free<_party THEN RAISE EXCEPTION 'Not enough seats at this time. Please choose the next available arrival.'; END IF;
IF c.id IS NULL THEN INSERT INTO public.customers(phone,name) VALUES(_phone,trim(_name)) RETURNING * INTO c; is_new := true; END IF;
INSERT INTO public.bookings(outlet_id,slot_id,customer_id,arrival_time,party_size,code) VALUES(s.outlet_id,s.id,c.id,_arrival,_party,public.gen_code(12)) RETURNING * INTO b;
RETURN jsonb_build_object('code',b.code,'date',s.date,'meal_type',s.meal_type,'arrival_time',b.arrival_time,'party_size',b.party_size,'status',b.status,'customer_code',CASE WHEN is_new THEN c.customer_code END);
END $$;
REVOKE ALL ON FUNCTION public.customer_book(uuid,time,int,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_book(uuid,time,int,text,text,text) TO anon,authenticated,service_role;

DROP FUNCTION IF EXISTS public.customer_cancel(text);
CREATE FUNCTION public.customer_cancel(_code text, _phone text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE b public.bookings; s public.slots; sid uuid; BEGIN
SELECT bk.slot_id INTO sid FROM public.bookings bk JOIN public.customers cu ON cu.id=bk.customer_id WHERE bk.code=upper(trim(_code)) AND cu.phone=trim(_phone);
IF sid IS NULL THEN RAISE EXCEPTION 'Booking not found. Check your code and mobile number.'; END IF;
SELECT * INTO s FROM public.slots WHERE id=sid FOR UPDATE;
SELECT * INTO b FROM public.bookings WHERE code=upper(trim(_code)) FOR UPDATE;
IF b.status<>'booked' THEN RAISE EXCEPTION 'Only an upcoming booking can be cancelled.'; END IF;
IF (s.date+b.arrival_time) AT TIME ZONE 'Asia/Kolkata'<now()+interval '60 minutes' THEN RAISE EXCEPTION 'Cancellation closes 60 minutes before arrival.'; END IF;
UPDATE public.bookings SET status='cancelled',cancelled_at=now() WHERE id=b.id;
RETURN public.customer_booking(_code);
END $$;
REVOKE ALL ON FUNCTION public.customer_cancel(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_cancel(text,text) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.staff_issue(_outlet uuid,_plan uuid,_name text,_phone text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE p public.plans; c public.customers; q public.coupons; BEGIN
IF NOT public.has_outlet_role(_outlet,'owner'::public.app_role) THEN RAISE EXCEPTION 'Only the owner can issue coupon packs.'; END IF;
IF _phone !~ '^[6-9][0-9]{9}$' OR length(trim(_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Enter a valid name and phone number'; END IF;
SELECT * INTO p FROM public.plans WHERE id=_plan AND outlet_id=_outlet AND active FOR SHARE;
IF p.id IS NULL THEN RAISE EXCEPTION 'Plan unavailable'; END IF;
INSERT INTO public.customers(phone,name,created_by,updated_by) VALUES(_phone,trim(_name),auth.uid(),auth.uid()) ON CONFLICT(phone) DO UPDATE SET phone=excluded.phone RETURNING * INTO c;
INSERT INTO public.coupons(plan_id,outlet_id,customer_id,meals_total,price_inr,valid_days,expires_at,created_by,updated_by) VALUES(p.id,_outlet,c.id,p.meal_count,p.price_inr,p.valid_days,now()+make_interval(days=>p.valid_days),auth.uid(),auth.uid()) RETURNING * INTO q;
RETURN jsonb_build_object('customer_code',c.customer_code,'coupon_code',q.code,'name',c.name,'meals_total',q.meals_total,'expires_at',q.expires_at);
END $$;