import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { formatMealTime, todayInKolkata } from "@/lib/customer-mvp";

type MealType = Database["public"]["Enums"]["meal_type"];
type Availability = Database["public"]["Functions"]["customer_availability"]["Returns"][number];
type MenuItem = Pick<
  Database["public"]["Tables"]["menu_days"]["Row"],
  "id" | "meal_type" | "items" | "note" | "updated_at"
>;
type Announcement = Pick<
  Database["public"]["Tables"]["announcements"]["Row"],
  "id" | "title" | "body"
>;
type Booking = {
  code: string;
  date: string;
  meal_type: MealType;
  arrival_time: string;
  party_size: number;
  status: string;
  can_cancel?: boolean;
};

const mealNames: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

function formatUpdatedAt(timestamp: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(timestamp));
}

function formatDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function asBooking(value: Json | null): Booking | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  return value as unknown as Booking;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Annapurna Khanaval | Today's menu" },
      {
        name: "description",
        content:
          "Maharashtrian home-style meals, hall availability and digital meal coupons at Annapurna Khanaval.",
      },
      { property: "og:title", content: "Annapurna Khanaval | Today's menu" },
      {
        property: "og:description",
        content: "Today's Maharashtrian menu, seats and meal coupons.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

export function Index() {
  const [screen, setScreen] = useState<"home" | "book" | "lookup" | "confirmation">("home");
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [loadError, setLoadError] = useState("");
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [lookupCode, setLookupCode] = useState("");
  const [lookupBooking, setLookupBooking] = useState<Booking | null>(null);
  const [date, setDate] = useState(() => todayInKolkata());
  const [meal, setMeal] = useState<MealType>("lunch");
  const [slotId, setSlotId] = useState("");
  const [arrival, setArrival] = useState("");
  const [party, setParty] = useState("2");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadHome() {
      const today = todayInKolkata();
      const now = new Date().toISOString();
      const [menuResult, announcementResult, availabilityResult] = await Promise.all([
        supabase
          .from("menu_days")
          .select("id, meal_type, items, note, updated_at")
          .eq("date", today)
          .not("published_at", "is", null)
          .order("meal_type"),
        supabase
          .from("announcements")
          .select("id, title, body")
          .lte("published_at", now)
          .or(`expires_at.is.null,expires_at.gt.${now}`)
          .order("published_at", { ascending: false })
          .limit(1),
        supabase.rpc("customer_availability"),
      ]);
      if (!active) return;
      const firstError = menuResult.error ?? announcementResult.error ?? availabilityResult.error;
      if (firstError) setLoadError(firstError.message);
      setMenu(menuResult.data ?? []);
      setAnnouncements(announcementResult.data ?? []);
      setAvailability(availabilityResult.data ?? []);
    }
    void loadHome().catch((error: unknown) => {
      if (active) setLoadError(errorText(error));
    });
    return () => {
      active = false;
    };
  }, []);

  const availableSlots = useMemo(() => {
    const grouped = new Map<string, Availability[]>();
    for (const row of availability) {
      if (row.date !== date || row.meal_type !== meal) continue;
      const rows = grouped.get(row.slot_id) ?? [];
      rows.push(row);
      grouped.set(row.slot_id, rows);
    }
    return [...grouped.values()].map((rows) =>
      rows.sort((a, b) => a.arrival_time.localeCompare(b.arrival_time)),
    );
  }, [availability, date, meal]);
  const selectedSlot =
    availableSlots.find((rows) => rows[0]?.slot_id === slotId) ?? availableSlots[0];
  const selectedArrival =
    selectedSlot?.find((row) => row.arrival_time === arrival) ?? selectedSlot?.[0];

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedArrival) {
      setActionError("No meal sessions are available for this date.");
      return;
    }
    setBusy(true);
    setActionError("");
    const { data, error } = await supabase.rpc("customer_book", {
      _slot: selectedArrival.slot_id,
      _arrival: selectedArrival.arrival_time,
      _party: Number(party),
      _name: name,
      _phone: phone,
    });
    setBusy(false);
    if (error) {
      setActionError(error.message);
      return;
    }
    const confirmed = asBooking(data);
    if (!confirmed) {
      setActionError("Booking could not be confirmed. Please try again.");
      return;
    }
    setBooking(confirmed);
    setScreen("confirmation");
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setActionError("");
    setLookupBooking(null);
    const { data, error } = await supabase.rpc("customer_booking", {
      _code: lookupCode.trim().toUpperCase(),
    });
    setBusy(false);
    if (error) {
      setActionError(error.message);
      return;
    }
    const found = asBooking(data);
    if (!found) {
      setActionError("Booking not found. Check your code.");
      return;
    }
    setLookupBooking(found);
  }

  async function cancelBooking() {
    if (!lookupBooking) return;
    setBusy(true);
    setActionError("");
    const { data, error } = await supabase.rpc("customer_cancel", {
      _code: lookupBooking.code,
    });
    setBusy(false);
    if (error) {
      setActionError(error.message);
      return;
    }
    const updated = asBooking(data);
    if (updated) setLookupBooking(updated);
  }

  const latestAnnouncement = announcements[0];
  const homeSlots = useMemo(() => {
    const grouped = new Map<string, Availability[]>();
    for (const row of availability) {
      if (row.date !== todayInKolkata()) continue;
      const key = `${row.slot_id}`;
      const rows = grouped.get(key) ?? [];
      rows.push(row);
      grouped.set(key, rows);
    }
    return [...grouped.values()].map((rows) =>
      rows.sort((a, b) => a.arrival_time.localeCompare(b.arrival_time)),
    );
  }, [availability]);

  return (
    <main className="min-h-screen bg-[#fffaf2] px-4 py-6 text-[#2e251d] sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 border-b border-[#e6d9c8] pb-5">
          <p className="text-base font-semibold uppercase tracking-[0.16em] text-[#8c4d2e]">
            Annapurna Khanaval
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Good food, your way.
          </h1>
          <p className="mt-2 text-base text-[#62574d]">Maharashtrian meals made with care.</p>
        </header>

        <nav aria-label="Customer pages" className="mb-6 grid grid-cols-3 gap-2">
          {(
            [
              ["home", "Today"],
              ["book", "Book a table"],
              ["lookup", "Find booking"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setScreen(id);
                setActionError("");
              }}
              aria-current={screen === id ? "page" : undefined}
              className={`min-h-11 rounded-xl border px-2 text-base font-semibold ${
                screen === id
                  ? "border-[#8c4d2e] bg-[#8c4d2e] text-white"
                  : "border-[#d7c6b1] bg-white text-[#4c392a]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {loadError && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-300 bg-red-50 p-4 text-base text-red-900"
          >
            {loadError}
          </p>
        )}

        {screen === "home" && (
          <div className="space-y-6">
            {latestAnnouncement && dismissedAnnouncement !== latestAnnouncement.id && (
              <aside className="relative rounded-2xl border border-[#e2b875] bg-[#fff0d6] p-4 pr-14">
                <button
                  type="button"
                  aria-label="Dismiss announcement"
                  onClick={() => setDismissedAnnouncement(latestAnnouncement.id)}
                  className="absolute right-2 top-2 min-h-11 min-w-11 rounded-full text-xl"
                >
                  ×
                </button>
                <h2 className="text-lg font-bold">{latestAnnouncement.title}</h2>
                {latestAnnouncement.body && (
                  <p className="mt-1 text-base">{latestAnnouncement.body}</p>
                )}
              </aside>
            )}

            <section aria-labelledby="menu-heading">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-base font-semibold uppercase tracking-wide text-[#8c4d2e]">
                    {formatDate(todayInKolkata())}
                  </p>
                  <h2 id="menu-heading" className="text-2xl font-bold">
                    Today&apos;s menu
                  </h2>
                </div>
              </div>
              {menu.length === 0 ? (
                <p className="rounded-2xl border border-[#e6d9c8] bg-white p-5 text-base">
                  Today&apos;s menu has not been published yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {menu.map((item) => (
                    <article
                      key={item.id}
                      className="min-w-0 rounded-2xl border border-[#e6d9c8] bg-white p-4"
                    >
                      <h3 className="text-lg font-bold">{mealNames[item.meal_type]}</h3>
                      <ul className="mt-2 list-inside list-disc space-y-1 text-base">
                        {item.items.map((dish, index) => (
                          <li key={`${dish}-${index}`}>{dish}</li>
                        ))}
                      </ul>
                      {item.note && <p className="mt-3 text-base text-[#62574d]">{item.note}</p>}
                      <p className="mt-3 text-base text-[#75695e]">
                        Last updated {formatUpdatedAt(item.updated_at)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="hall-heading">
              <h2 id="hall-heading" className="mb-3 text-2xl font-bold">
                Hall status
              </h2>
              {homeSlots.length === 0 ? (
                <p className="rounded-2xl border border-[#e6d9c8] bg-white p-5 text-base">
                  Today&apos;s seat availability is not available yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {homeSlots.map((rows) => {
                    const first = rows[0];
                    if (!first) return null;
                    const nextFree = rows.find((row) => row.seats_free > 0);
                    return (
                      <article
                        key={first.slot_id}
                        className="rounded-2xl border border-[#e6d9c8] bg-white p-4"
                      >
                        {first.seats_free > 0 ? (
                          <p className="text-lg font-bold">
                            {mealNames[first.meal_type]} · {first.seats_free} of {first.capacity}{" "}
                            seats free
                          </p>
                        ) : (
                          <>
                            <p className="text-lg font-bold">
                              {mealNames[first.meal_type]} is full
                            </p>
                            <p className="mt-1 text-base text-[#62574d]">
                              {nextFree
                                ? `Next free ${formatMealTime(nextFree.arrival_time)}`
                                : "No seats are free in this session."}
                            </p>
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <footer className="border-t border-[#e6d9c8] pt-4">
              <Link
                to="/staff"
                className="inline-flex min-h-11 items-center text-base font-semibold text-[#8c4d2e] underline"
              >
                Staff
              </Link>
            </footer>
          </div>
        )}

        {screen === "book" && (
          <section
            aria-labelledby="book-heading"
            className="rounded-2xl border border-[#e6d9c8] bg-white p-4 sm:p-6"
          >
            <h2 id="book-heading" className="text-2xl font-bold">
              Book a meal
            </h2>
            <p className="mt-1 text-base text-[#62574d]">
              Choose a date and arrival time for your party.
            </p>
            <form onSubmit={submitBooking} className="mt-5 space-y-4">
              <label className="block text-base font-semibold">
                Date
                <select
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setSlotId("");
                    setArrival("");
                  }}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] bg-white px-3 text-base"
                >
                  {Array.from({ length: 4 }, (_, index) => {
                    const value = addDays(todayInKolkata(), index);
                    return (
                      <option key={value} value={value}>
                        {formatDate(value)}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="block text-base font-semibold">
                Meal
                <select
                  value={meal}
                  onChange={(event) => {
                    setMeal(event.target.value as MealType);
                    setSlotId("");
                    setArrival("");
                  }}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] bg-white px-3 text-base"
                >
                  {Object.entries(mealNames).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              {availableSlots.length === 0 ? (
                <p className="rounded-lg bg-[#fff4e5] p-3 text-base">
                  No sessions are listed for this date and meal.
                </p>
              ) : (
                <div>
                  <p className="mb-2 text-base font-semibold">Seats free by session</p>
                  <div className="space-y-2">
                    {availableSlots.map((rows) => {
                      const first = rows[0];
                      if (!first) return null;
                      return (
                        <button
                          key={first.slot_id}
                          type="button"
                          aria-pressed={(selectedSlot?.[0]?.slot_id ?? "") === first.slot_id}
                          onClick={() => {
                            setSlotId(first.slot_id);
                            setArrival("");
                          }}
                          className={`min-h-11 w-full rounded-lg border p-3 text-left text-base ${
                            (selectedSlot?.[0]?.slot_id ?? "") === first.slot_id
                              ? "border-[#8c4d2e] bg-[#fff4e5]"
                              : "border-[#d7c6b1] bg-white"
                          }`}
                        >
                          {formatMealTime(first.start_time)}–{formatMealTime(first.end_time)} ·{" "}
                          {first.seats_free} of {first.capacity} seats free
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedSlot && (
                <label className="block text-base font-semibold">
                  Arrival time
                  <select
                    value={selectedArrival?.arrival_time ?? ""}
                    onChange={(event) => setArrival(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] bg-white px-3 text-base"
                  >
                    {selectedSlot.map((row) => (
                      <option key={row.arrival_time} value={row.arrival_time}>
                        {formatMealTime(row.arrival_time)} · {row.seats_free} seats free
                        {!row.bookable ? " · booking closed" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block text-base font-semibold">
                Party size (1–20)
                <input
                  required
                  type="number"
                  min="1"
                  max="20"
                  value={party}
                  onChange={(event) => setParty(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] px-3 text-base"
                />
              </label>
              <label className="block text-base font-semibold">
                Your name
                <input
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] px-3 text-base"
                />
              </label>
              <label className="block text-base font-semibold">
                Indian mobile number
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  minLength={10}
                  maxLength={10}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                  autoComplete="tel"
                  placeholder="10-digit number"
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] px-3 text-base"
                />
              </label>
              {actionError && (
                <p role="alert" className="text-base text-red-800">
                  {actionError}
                </p>
              )}
              <button
                type="submit"
                disabled={busy || !selectedArrival}
                className="min-h-12 w-full rounded-xl bg-[#8c4d2e] px-4 text-base font-bold text-white disabled:opacity-60"
              >
                {busy ? "Booking…" : "Confirm booking"}
              </button>
            </form>
          </section>
        )}

        {screen === "confirmation" && booking && (
          <section
            aria-labelledby="confirmation-heading"
            className="rounded-2xl border border-[#e6d9c8] bg-white p-5 text-center sm:p-8"
          >
            <p className="text-base font-semibold uppercase tracking-wide text-[#8c4d2e]">
              Booking confirmed
            </p>
            <h2 id="confirmation-heading" className="mt-2 text-2xl font-bold">
              Your booking code
            </h2>
            <p
              className="my-5 break-all rounded-xl bg-[#fff4e5] px-3 py-5 font-mono text-4xl font-bold tracking-widest"
              aria-label={`Booking code ${booking.code}`}
            >
              {booking.code}
            </p>
            <dl className="space-y-2 text-left text-base">
              <div className="flex justify-between gap-3">
                <dt>Date</dt>
                <dd>{formatDate(booking.date)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Meal</dt>
                <dd>{mealNames[booking.meal_type]}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Arrival</dt>
                <dd>{formatMealTime(booking.arrival_time)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Party size</dt>
                <dd>{booking.party_size}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => setScreen("home")}
              className="mt-6 min-h-11 w-full rounded-xl border border-[#cdbda9] px-4 text-base font-semibold"
            >
              Back to today
            </button>
          </section>
        )}

        {screen === "lookup" && (
          <section
            aria-labelledby="lookup-heading"
            className="rounded-2xl border border-[#e6d9c8] bg-white p-4 sm:p-6"
          >
            <h2 id="lookup-heading" className="text-2xl font-bold">
              Find or cancel a booking
            </h2>
            <form onSubmit={lookup} className="mt-4 space-y-3">
              <label className="block text-base font-semibold">
                Booking code
                <input
                  required
                  minLength={6}
                  maxLength={12}
                  value={lookupCode}
                  onChange={(event) => setLookupCode(event.target.value.toUpperCase())}
                  className="mt-1 min-h-11 w-full rounded-lg border border-[#cdbda9] px-3 font-mono text-base uppercase"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 w-full rounded-xl bg-[#8c4d2e] px-4 text-base font-bold text-white disabled:opacity-60"
              >
                {busy ? "Looking up…" : "Look up booking"}
              </button>
            </form>
            {actionError && (
              <p role="alert" className="mt-4 text-base text-red-800">
                {actionError}
              </p>
            )}
            {lookupBooking && (
              <div className="mt-5 rounded-xl bg-[#fff4e5] p-4">
                <p className="break-all font-mono text-2xl font-bold">{lookupBooking.code}</p>
                <dl className="mt-3 space-y-2 text-base">
                  <div className="flex justify-between gap-3">
                    <dt>Date</dt>
                    <dd>{formatDate(lookupBooking.date)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Meal</dt>
                    <dd>{mealNames[lookupBooking.meal_type]}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Arrival</dt>
                    <dd>{formatMealTime(lookupBooking.arrival_time)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Party size</dt>
                    <dd>{lookupBooking.party_size}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>Status</dt>
                    <dd>{lookupBooking.status}</dd>
                  </div>
                </dl>
                {lookupBooking.can_cancel && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void cancelBooking()}
                    className="mt-4 min-h-11 w-full rounded-xl border border-red-700 px-4 text-base font-bold text-red-800 disabled:opacity-60"
                  >
                    Cancel booking
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
