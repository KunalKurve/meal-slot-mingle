import { describe, expect, it } from "vitest";
import { loadEnv } from "vite";

const env = loadEnv("development", process.cwd(), "VITE_");
const url = env["VITE_SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const hasConfig = Boolean(url && key);

async function read(path: string) {
  return fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key as string } });
}

describe.skipIf(!hasConfig)("Public data and anonymous access", () => {
  it("serves the four token plans", async () => {
    const r = await read("plans?select=meal_count,price_inr&order=meal_count");
    expect(r.ok).toBe(true);
    expect(await r.json()).toEqual([
      { meal_count: 10, price_inr: 1200 },
      { meal_count: 20, price_inr: 2000 },
      { meal_count: 30, price_inr: 3000 },
      { meal_count: 40, price_inr: 4000 },
    ]);
  });

  it("serves 12 published menu rows across 4 days", async () => {
    const r = await read("menu_days?select=date");
    expect(r.ok).toBe(true);
    const rows: { date: string }[] = await r.json();
    expect(rows).toHaveLength(12);
    expect(new Set(rows.map((x) => x.date)).size).toBe(4);
  });

  it("hides customer phone numbers from anonymous visitors", async () => {
    const r = await read("customers?select=phone");
    if (r.ok) expect(await r.json()).toEqual([]);
    else expect([401, 403]).toContain(r.status);
  });

  it("hides bookings from anonymous visitors", async () => {
    const r = await read("bookings?select=code,customer_id");
    if (r.ok) expect(await r.json()).toEqual([]);
    else expect([401, 403]).toContain(r.status);
  });

  it("hides coupons from anonymous visitors", async () => {
    const r = await read("coupons?select=code,meals_used");
    if (r.ok) expect(await r.json()).toEqual([]);
    else expect([401, 403]).toContain(r.status);
  });
});
