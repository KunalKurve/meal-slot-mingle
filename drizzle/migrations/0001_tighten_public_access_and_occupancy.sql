drop policy "Anyone reads published menu" on public.menu_days;
create policy "Anyone reads published menu" on public.menu_days for select to anon, authenticated using (published_at is not null and published_at <= now());
create policy "Staff read unpublished outlet menu" on public.menu_days for select to authenticated using (public.has_outlet_role(outlet_id));
drop policy "Anyone reads plans" on public.plans;
create policy "Anyone reads plans" on public.plans for select to anon, authenticated using (active);
create policy "Owner reads inactive plans" on public.plans for select to authenticated using (public.has_outlet_role(outlet_id,'owner'));
create or replace function public.ensure_slots(_days int default 3) returns void language plpgsql security definer set search_path = '' as $$
begin
 if _days < 0 or _days > 3 then raise exception 'Slots can only be generated up to three days ahead'; end if;
 insert into public.slots (outlet_id,date,meal_type,start_time,end_time,capacity)
 select t.outlet_id,d::date,t.meal_type,t.start_time,t.end_time,t.capacity from public.slot_templates t join public.outlets o on o.id=t.outlet_id and o.active cross join generate_series((now() at time zone 'Asia/Kolkata')::date,(now() at time zone 'Asia/Kolkata')::date + _days,interval '1 day') d where t.active on conflict (outlet_id,date,meal_type) do nothing;
end $$;
create or replace function public.seats_free_at(_slot uuid,_at time) returns int language sql stable security definer set search_path = '' as $$
 select greatest(0,s.capacity - coalesce((select sum(b.party_size) from public.bookings b where b.slot_id=s.id and (b.status='checked_in' or (b.status='booked' and _at>=b.arrival_time and _at<b.arrival_time+interval '30 minutes'))),0)::int - greatest(coalesce((select sum(w.delta) from public.walkin_events w where w.slot_id=s.id),0),0)::int) from public.slots s where s.id=_slot
$$;
create unique index slots_id_outlet_unique on public.slots(id,outlet_id);
alter table public.bookings add constraint bookings_slot_outlet_fk foreign key(slot_id,outlet_id) references public.slots(id,outlet_id);
alter table public.walkin_events add constraint walkins_slot_outlet_fk foreign key(slot_id,outlet_id) references public.slots(id,outlet_id);
alter table public.staff_profiles drop constraint staff_profiles_user_id_fkey;
revoke all on function public.gen_code(int) from public,anon;
grant execute on function public.gen_code(int) to authenticated,service_role;
