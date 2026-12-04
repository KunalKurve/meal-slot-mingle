CREATE OR REPLACE FUNCTION public.customer_availability() RETURNS TABLE(slot_id uuid,outlet_id uuid,date date,meal_type public.meal_type,start_time time,end_time time,capacity int,arrival_time time,seats_free int,bookable boolean) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN
PERFORM public.ensure_slots(3);
RETURN QUERY SELECT s.id,s.outlet_id,s.date,s.meal_type,s.start_time,s.end_time,s.capacity,t.arrival::time,public.seats_free_at(s.id,t.arrival::time), (s.date + t.arrival::time) AT TIME ZONE 'Asia/Kolkata' > now() + interval '30 minutes'
FROM public.slots s JOIN public.outlets o ON o.id=s.outlet_id AND o.active
CROSS JOIN LATERAL generate_series(s.date+s.start_time,s.date+s.end_time-interval '30 minutes',interval '30 minutes') t(arrival)
WHERE s.date BETWEEN (now() AT TIME ZONE 'Asia/Kolkata')::date AND (now() AT TIME ZONE 'Asia/Kolkata')::date+3 ORDER BY s.date,s.start_time,t.arrival;
END $$;
REVOKE ALL ON FUNCTION public.customer_availability() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_availability() TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.customer_book(_slot uuid,_arrival time,_party int,_name text,_phone text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE s public.slots; c uuid; b public.bookings; at_time timestamptz; free int; BEGIN
IF _party IS NULL OR _party NOT BETWEEN 1 AND 20 OR _name IS NULL OR length(trim(_name)) NOT BETWEEN 1 AND 80 OR _phone IS NULL OR _phone !~ '^[6-9][0-9]{9}$' THEN RAISE EXCEPTION 'Enter a name, valid 10-digit phone number and party size from 1 to 20.'; END IF;
SELECT * INTO s FROM public.slots WHERE id=_slot FOR UPDATE;
IF s.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.outlets WHERE id=s.outlet_id AND active) THEN RAISE EXCEPTION 'This meal session is unavailable.'; END IF;
IF _arrival IS NULL OR _arrival<s.start_time OR _arrival>s.end_time-interval '30 minutes' OR mod(extract(epoch FROM (_arrival-s.start_time))::int,1800)<>0 THEN RAISE EXCEPTION 'Choose an available 30-minute arrival time.'; END IF;
at_time := (s.date+_arrival) AT TIME ZONE 'Asia/Kolkata';
IF s.date>(now() AT TIME ZONE 'Asia/Kolkata')::date+3 OR at_time<=now()+interval '30 minutes' THEN RAISE EXCEPTION 'Booking opens three days ahead and closes 30 minutes before arrival.'; END IF;
free:=public.seats_free_at(s.id,_arrival);
IF free<_party THEN RAISE EXCEPTION 'Not enough seats at this time. Please choose the next available arrival.'; END IF;
INSERT INTO public.customers(phone,name) VALUES(_phone,trim(_name)) ON CONFLICT(phone) DO UPDATE SET phone=excluded.phone RETURNING id INTO c;
INSERT INTO public.bookings(outlet_id,slot_id,customer_id,arrival_time,party_size,code) VALUES(s.outlet_id,s.id,c,_arrival,_party,public.gen_code(12)) RETURNING * INTO b;
RETURN jsonb_build_object('code',b.code,'date',s.date,'meal_type',s.meal_type,'arrival_time',b.arrival_time,'party_size',b.party_size,'status',b.status);
END $$;
REVOKE ALL ON FUNCTION public.customer_book(uuid,time,int,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_book(uuid,time,int,text,text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.customer_booking(_code text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT jsonb_build_object('code',b.code,'date',s.date,'meal_type',s.meal_type,'arrival_time',b.arrival_time,'party_size',b.party_size,'status',b.status,'can_cancel',b.status='booked' AND (s.date+b.arrival_time) AT TIME ZONE 'Asia/Kolkata'>=now()+interval '60 minutes') FROM public.bookings b JOIN public.slots s ON s.id=b.slot_id WHERE b.code=upper(trim(_code)) AND length(trim(_code)) BETWEEN 6 AND 12 $$;
REVOKE ALL ON FUNCTION public.customer_booking(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_booking(text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.customer_cancel(_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ DECLARE b public.bookings; s public.slots; sid uuid; BEGIN
SELECT slot_id INTO sid FROM public.bookings WHERE code=upper(trim(_code));
IF sid IS NULL THEN RAISE EXCEPTION 'Booking not found. Check your code.'; END IF;
SELECT * INTO s FROM public.slots WHERE id=sid FOR UPDATE;
SELECT * INTO b FROM public.bookings WHERE code=upper(trim(_code)) FOR UPDATE;
IF b.status<>'booked' THEN RAISE EXCEPTION 'Only an upcoming booking can be cancelled.'; END IF;
IF (s.date+b.arrival_time) AT TIME ZONE 'Asia/Kolkata'<now()+interval '60 minutes' THEN RAISE EXCEPTION 'Cancellation closes 60 minutes before arrival.'; END IF;
UPDATE public.bookings SET status='cancelled',cancelled_at=now() WHERE id=b.id;
RETURN public.customer_booking(_code);
END $$;
REVOKE ALL ON FUNCTION public.customer_cancel(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_cancel(text) TO anon,authenticated,service_role;