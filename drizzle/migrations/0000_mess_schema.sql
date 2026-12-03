
create type public.app_role as enum ('owner','staff');
create type public.meal_type as enum ('breakfast','lunch','dinner');
create type public.booking_status as enum ('booked','checked_in','left','no_show','cancelled');
create type public.coupon_status as enum ('active','exhausted','expired','void');

create or replace function public.gen_code(len int) returns text language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random()*31)::int, 1), '')
  from generate_series(1, len)
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- outlets
create table public.outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null, address text not null default '',
  seat_capacity int not null default 60 check (seat_capacity > 0),
  timezone text not null default 'Asia/Kolkata',
  active boolean not null default true,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select on public.outlets to anon, authenticated;
grant insert, update on public.outlets to authenticated;
grant all on public.outlets to service_role;
alter table public.outlets enable row level security;

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, role, outlet_id)
);
create index on public.user_roles(user_id); create index on public.user_roles(outlet_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_outlet_role(_outlet uuid, _role public.app_role default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles
    where user_id = auth.uid() and outlet_id = _outlet and (_role is null or role = _role or role = 'owner'))
$$;
create or replace function public.is_any_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid())
$$;
revoke execute on function public.has_outlet_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_any_staff() from public, anon;
grant execute on function public.has_outlet_role(uuid, public.app_role), public.is_any_staff() to authenticated, service_role;

create policy "Read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_outlet_role(outlet_id, 'owner'));
create policy "Anyone reads active outlets" on public.outlets for select to anon, authenticated using (active or false);
create policy "Owner updates outlet" on public.outlets for update to authenticated using (public.has_outlet_role(id,'owner'));

create table public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '', created_at timestamptz not null default now()
);
grant select, insert, update on public.staff_profiles to authenticated;
grant all on public.staff_profiles to service_role;
alter table public.staff_profiles enable row level security;
create policy "Staff see own profile" on public.staff_profiles for select to authenticated using (user_id = auth.uid() or public.is_any_staff());
create policy "Staff edit own profile" on public.staff_profiles for update to authenticated using (user_id = auth.uid());
create policy "Staff insert own profile" on public.staff_profiles for insert to authenticated with check (user_id = auth.uid());

-- customers (outlet-agnostic)
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^[6-9][0-9]{9}$'),
  name text not null,
  customer_code text not null unique default public.gen_code(6),
  no_show_count int not null default 0,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
grant select, insert, update on public.customers to authenticated;
grant all on public.customers to service_role;
alter table public.customers enable row level security;
create policy "Staff read customers" on public.customers for select to authenticated using (public.is_any_staff());
create policy "Staff add customers" on public.customers for insert to authenticated with check (public.is_any_staff());
create policy "Staff edit customers" on public.customers for update to authenticated using (public.is_any_staff());

-- slot templates + slots
create table public.slot_templates (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  meal_type public.meal_type not null,
  start_time time not null, end_time time not null check (end_time > start_time),
  capacity int not null check (capacity > 0),
  active boolean not null default true,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (outlet_id, meal_type)
);
create index on public.slot_templates(outlet_id);
grant select on public.slot_templates to anon, authenticated;
grant insert, update, delete on public.slot_templates to authenticated;
grant all on public.slot_templates to service_role;
alter table public.slot_templates enable row level security;
create policy "Anyone reads templates" on public.slot_templates for select to anon, authenticated using (true);
create policy "Owner manages templates" on public.slot_templates for all to authenticated
  using (public.has_outlet_role(outlet_id,'owner')) with check (public.has_outlet_role(outlet_id,'owner'));

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  date date not null, meal_type public.meal_type not null,
  start_time time not null, end_time time not null, capacity int not null check (capacity > 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (outlet_id, date, meal_type)
);
create index on public.slots(outlet_id, date);
grant select on public.slots to anon, authenticated;
grant insert, update on public.slots to authenticated;
grant all on public.slots to service_role;
alter table public.slots enable row level security;
create policy "Anyone reads slots" on public.slots for select to anon, authenticated using (true);
create policy "Owner manages slots" on public.slots for all to authenticated
  using (public.has_outlet_role(outlet_id,'owner')) with check (public.has_outlet_role(outlet_id,'owner'));

create or replace function public.ensure_slots(_days int default 3) returns void
language sql security definer set search_path = public as $$
  insert into public.slots (outlet_id, date, meal_type, start_time, end_time, capacity)
  select t.outlet_id, d::date, t.meal_type, t.start_time, t.end_time, t.capacity
  from public.slot_templates t join public.outlets o on o.id = t.outlet_id and o.active
  cross join generate_series((now() at time zone 'Asia/Kolkata')::date, (now() at time zone 'Asia/Kolkata')::date + _days, interval '1 day') d
  where t.active
  on conflict (outlet_id, date, meal_type) do nothing
$$;
grant execute on function public.ensure_slots(int) to anon, authenticated, service_role;

-- bookings
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  slot_id uuid not null references public.slots(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  arrival_time time not null,
  party_size int not null check (party_size between 1 and 20),
  code text not null unique default public.gen_code(6),
  status public.booking_status not null default 'booked',
  checked_in_at timestamptz, left_at timestamptz, cancelled_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.bookings(slot_id); create index on public.bookings(customer_id); create index on public.bookings(outlet_id, status);
grant select, update on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "Staff read outlet bookings" on public.bookings for select to authenticated using (public.has_outlet_role(outlet_id));
create policy "Staff update outlet bookings" on public.bookings for update to authenticated using (public.has_outlet_role(outlet_id));

-- walk-ins: +/- events per slot
create table public.walkin_events (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  slot_id uuid not null references public.slots(id) on delete cascade,
  delta int not null check (delta <> 0 and delta between -20 and 20),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.walkin_events(slot_id); create index on public.walkin_events(outlet_id);
grant select, insert on public.walkin_events to authenticated;
grant all on public.walkin_events to service_role;
alter table public.walkin_events enable row level security;
create policy "Staff read walkins" on public.walkin_events for select to authenticated using (public.has_outlet_role(outlet_id));
create policy "Staff add walkins" on public.walkin_events for insert to authenticated with check (public.has_outlet_role(outlet_id));

-- menu
create table public.menu_days (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  date date not null, meal_type public.meal_type not null,
  items text[] not null default '{}', note text,
  published_at timestamptz, created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (outlet_id, date, meal_type)
);
create index on public.menu_days(outlet_id, date);
grant select on public.menu_days to anon, authenticated;
grant insert, update, delete on public.menu_days to authenticated;
grant all on public.menu_days to service_role;
alter table public.menu_days enable row level security;
create policy "Anyone reads published menu" on public.menu_days for select to anon, authenticated using (published_at is not null or public.has_outlet_role(outlet_id));
create policy "Owner manages menu" on public.menu_days for all to authenticated
  using (public.has_outlet_role(outlet_id,'owner')) with check (public.has_outlet_role(outlet_id,'owner'));

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  title text not null, body text not null default '',
  published_at timestamptz not null default now(), expires_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.announcements(outlet_id, published_at desc);
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "Anyone reads announcements" on public.announcements for select to anon, authenticated using (true);
create policy "Owner manages announcements" on public.announcements for all to authenticated
  using (public.has_outlet_role(outlet_id,'owner')) with check (public.has_outlet_role(outlet_id,'owner'));

-- plans, coupons, redemptions
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  name text not null, meal_count int not null check (meal_count > 0),
  price_inr int not null check (price_inr >= 0), valid_days int not null check (valid_days > 0),
  active boolean not null default true,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.plans(outlet_id);
grant select on public.plans to anon, authenticated;
grant insert, update on public.plans to authenticated;
grant all on public.plans to service_role;
alter table public.plans enable row level security;
create policy "Anyone reads plans" on public.plans for select to anon, authenticated using (active or public.has_outlet_role(outlet_id));
create policy "Owner manages plans" on public.plans for all to authenticated
  using (public.has_outlet_role(outlet_id,'owner')) with check (public.has_outlet_role(outlet_id,'owner'));

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  code text not null unique default lpad((floor(random()*10000))::int::text, 4, '0'),
  meals_total int not null check (meals_total > 0),
  meals_used int not null default 0 check (meals_used >= 0 and meals_used <= meals_total),
  price_inr int not null check (price_inr >= 0),
  valid_days int not null,
  purchased_at timestamptz not null default now(), expires_at timestamptz not null,
  status public.coupon_status not null default 'active',
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.coupons(customer_id); create index on public.coupons(outlet_id); create index on public.coupons(plan_id);
grant select on public.coupons to authenticated;
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;
create policy "Staff read outlet coupons" on public.coupons for select to authenticated using (public.has_outlet_role(outlet_id));

create table public.redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  staff_id uuid, meal_type public.meal_type not null,
  redeemed_at timestamptz not null default now()
);
create index on public.redemptions(coupon_id); create index on public.redemptions(outlet_id, redeemed_at);
grant select on public.redemptions to authenticated;
grant all on public.redemptions to service_role;
alter table public.redemptions enable row level security;
create policy "Staff read outlet redemptions" on public.redemptions for select to authenticated using (public.has_outlet_role(outlet_id));

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['outlets','customers','slot_templates','slots','bookings','menu_days','announcements','plans','coupons'] loop
    execute format('create trigger touch_%1$s before update on public.%1$I for each row execute function public.touch_updated_at()', t);
  end loop; end $$;

-- public availability (no names/phones): seats free right now / at a time
create or replace function public.seats_free_at(_slot uuid, _at time) returns int
language sql stable security definer set search_path = public as $$
  select s.capacity
    - coalesce((select sum(b.party_size) from public.bookings b
        where b.slot_id = s.id and b.status in ('booked','checked_in')
          and _at >= b.arrival_time and _at < b.arrival_time + interval '30 minutes'), 0)::int
    - greatest(coalesce((select sum(w.delta) from public.walkin_events w where w.slot_id = s.id), 0), 0)::int
  from public.slots s where s.id = _slot
$$;
grant execute on function public.seats_free_at(uuid, time) to anon, authenticated, service_role;
