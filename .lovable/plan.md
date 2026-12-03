# Mess app MVP — plan

## Screens
Customer (no login): Home (hall status line, announcement banner, today's menu, "last updated"), Book a seat (slot, party size, name, phone → booking code), My booking (code lookup, cancel), My coupons (open with phone + personal customer ID; shows remaining meals, expiry, QR + ID on screen — nothing printed).
Staff (login): Counter (scan/type code → name, balance, expiry → Redeem; today's bookings with Check in / Left / No-show; walk-in +/−; flagged-customer badge).
Owner (login): Dashboard (seats free per slot with bar, bookings vs walk-ins, redeemed, meals served, no-shows, coupon revenue this month), Menu editor + history by date, Slot templates & capacity, Plans, Announcements (WhatsApp share), Staff & outlets.

## Data model (Lovable Cloud / Postgres)
outlets, customers (outlet-agnostic phone, name, unique short customer_id given at first purchase, no_show_count), user_roles (user_id, role, outlet_id) + staff_profiles, menu_days, announcements, plans, coupons (snapshots meal_count/price/valid_days at purchase), redemptions, slot_templates (outlet_id, meal_type, start, end, capacity, active), slots (generated per date from templates), bookings, walkins (slot_id, count). All outlet tables have outlet_id; every write has created_by/updated_by + timestamps.

## Rules enforced in the database
- Seats turn over during a meal: a booking picks an arrival time in 30-min steps inside the meal block (e.g. lunch 12:00, 12:30 … 3:00). Each party holds seats for about 30 min; staff tap "Left" (or walk-in −) to free seats sooner. When the chosen time is full, the app shows the next 30-min time with free seats.
- Coupon lookup needs phone AND customer ID together; phone alone reveals nothing. Customer ID stays saved on the customer's phone after first open, and the counter shows/scans it.
- Seats free per slot = capacity − active bookings − walk-ins counted for that slot (also used by the booking capacity check).
- Booking: security-definer function locks the slot row (SELECT … FOR UPDATE), checks capacity and the 3-day / 30-min windows, inserts. Cancel function enforces 60-min rule.
- Redemption: single UPDATE … WHERE meals_used < meals_total AND expires_at > now() RETURNING; logs redemption in same transaction.
- No-show: scheduled job every 5 min marks booked→no_show 20 min after slot start, increments customer count; flag at ≥3.
- RLS: staff/owner limited to their outlet via has_outlet_role(); public reads only menu, announcements, slot availability (aggregate view, no names/phones).

## Build order
a) schema + seed (1 outlet, 3 templates, 12 menu days, 6 plans, 25 customers, 40 bookings, no-shows) → b) home + hall status + booking → c) coupons + counter → d) dashboard + menu editor → e) polish, empty/error states, PWA manifest, Must-have mapping table. Pause after each.

## Technical details
TanStack Start + React + TS + Tailwind (the project's stack, Vite-based). Lovable Cloud for Postgres/auth/RLS. Manifest-only PWA (installable, no offline). QR via a tiny library; scanning via browser camera API with typed-code fallback.
