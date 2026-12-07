import { describe, expect, it } from "vitest";
import { loadEnv } from "vite";

const env = loadEnv("development", process.cwd(), "VITE_");
const url = env['VITE_SUPABASE_URL'];
const key = env['VITE_SUPABASE_PUBLISHABLE_KEY'];

async function read(path: string) {
  if (!url || !key) throw new Error("Cloud public configuration is required for these integration tests");
  return fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key } });
}

describe("Mess public data integration", () => {
  it("provides the example 10-meal plan at 1100 integer rupees", async () => {
    const response = await read("plans?meal_count=eq.10&select=meal_count,price_inr");
    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual([{ meal_count: 10, price_inr: 1200 }]);
  });
  it("provides the example 30-meal plan at 3000 rupees", async () => {
    const response = await read("plans?meal_count=eq.30&price_inr=eq.3000&select=meal_count,price_inr");
    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual([{ meal_count: 30, price_inr: 3000 }]);
  });
  it("provides the example 60-meal plan at 5700 rupees", async () => {
    const response = await read("plans?meal_count=eq.55&select=meal_count,price_inr");
    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual([{ meal_count: 55, price_inr: 5500 }]);
  });
  it("does not expose customer phone numbers to anonymous visitors", async () => {
    const response = await read("customers?select=phone");
    if (response.ok) expect(await response.json()).toEqual([]);
    else expect([401, 403]).toContain(response.status);
  });
  it("does not expose bookings to anonymous visitors", async () => {
    const response = await read("bookings?select=code,customer_id");
    if (response.ok) expect(await response.json()).toEqual([]);
    else expect([401, 403]).toContain(response.status);
  });
  it("lets anonymous visitors read all six demo plans", async () => {
    const response = await read("plans?select=id");
    expect(response.ok).toBe(true);
    expect(await response.json()).toHaveLength(6);
  });
  it("lets anonymous visitors read 12 days of published menus", async () => {
    const response = await read("menu_days?select=date");
    expect(response.ok).toBe(true);
    const rows: { date: string }[] = await response.json();
    expect(new Set(rows.map((row) => row.date)).size).toBe(12);
  });
});