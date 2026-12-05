import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

type DbError = { message: string };

type AuthClient = {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: DbError | null;
    }>;
    signInWithPassword: (credentials: {
      email: string;
      password: string;
    }) => Promise<{
      data: { user: { id: string } | null };
      error: DbError | null;
    }>;
    signOut: () => Promise<{ error: DbError | null }>;
  };
};

type RowsResult = { data: unknown[] | null; error: DbError | null };
type CountResult = { count: number | null; error: DbError | null };

type SelectBuilder = {
  (columns: string): {
    limit: (count: number) => PromiseLike<RowsResult>;
  };
  (columns: string, options: { count: "exact"; head: true }): {
    gte: (column: string, value: string) => PromiseLike<CountResult>;
  };
};

type TableClient = {
  from: (table: string) => { select: SelectBuilder };
};

type RpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: DbError | null }>;
};

const authClient = supabase as unknown as AuthClient;
const tableClient = supabase as unknown as TableClient;
const rpcClient = supabase as unknown as RpcClient;

type Access = "checking" | "staff" | "denied";
type ErrorKind = "not_found" | "no_meals" | "expired" | "not_authorised" | "other";

type RedeemSuccess = {
  code: string;
  customerName: string;
  mealsLeft: number | null;
  totalMeals: number | null;
  mealType: string;
  redeemedAt: string | null;
};

type RedeemFailure = { kind: ErrorKind; message: string };

const errorHeadings: Record<ErrorKind, string> = {
  not_found: "Coupon not found",
  no_meals: "No meals left",
  expired: "Coupon expired",
  not_authorised: "Not authorised",
  other: "Could not redeem coupon",
};

const mealLabels: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

// The redemption log is read directly for the counter total. The fallbacks keep
// the count working if the log uses a different table or timestamp column name.
const countSources = [
  { table: "coupon_redemptions", column: "redeemed_at" },
  { table: "coupon_redemptions", column: "created_at" },
  { table: "redemptions", column: "redeemed_at" },
  { table: "redemptions", column: "created_at" },
  { table: "meal_redemptions", column: "redeemed_at" },
  { table: "meal_redemptions", column: "created_at" },
];

function startOfTodayKolkata(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T00:00:00+05:30`;
}

function formatTime(value: string): string {
  const timeOnly = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  const hours = timeOnly?.[1] ?? "0";
  const minutes = timeOnly?.[2] ?? "00";
  const date = timeOnly
    ? new Date(`2000-01-01T${hours.padStart(2, "0")}:${minutes}:00+05:30`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  return candidate as Record<string, unknown>;
}

function readString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return null;
}

function readNumber(record: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function parseRedemption(value: unknown): RedeemSuccess | null {
  const record = asRecord(value);
  if (!record) return null;
  return {
    code: "",
    customerName:
      readString(record, ["customer_name", "customerName", "customer", "name", "full_name"]) ??
      "Customer",
    mealsLeft: readNumber(record, [
      "meals_left",
      "mealsLeft",
      "meals_remaining",
      "mealsRemaining",
      "remaining_meals",
      "remaining",
      "balance",
    ]),
    totalMeals: readNumber(record, [
      "total_meals",
      "totalMeals",
      "meals_total",
      "total",
      "purchased_meals",
    ]),
    mealType: readString(record, ["meal_type", "mealType", "meal"]) ?? "lunch",
    redeemedAt: readString(record, [
      "redeemed_at",
      "redeemedAt",
      "redemption_time",
      "created_at",
      "redeemed_on",
      "timestamp",
    ]),
  };
}

function thrownMessage(error: unknown): string | null {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return null;
}

function classifyError(message: string): ErrorKind {
  const text = message.toLowerCase();
  if (
    text.includes("not authori") ||
    text.includes("unauthori") ||
    text.includes("permission") ||
    text.includes("forbidden") ||
    text.includes("denied") ||
    text.includes("not allowed") ||
    text.includes("insufficient privilege")
  ) {
    return "not_authorised";
  }
  if (text.includes("expired") || text.includes("expiry")) return "expired";
  if (
    text.includes("no meals") ||
    text.includes("no meal") ||
    text.includes("0 meals") ||
    text.includes("zero meals") ||
    text.includes("meals left") ||
    text.includes("meals remaining") ||
    text.includes("balance") ||
    text.includes("exhausted")
  ) {
    return "no_meals";
  }
  if (
    text.includes("not found") ||
    text.includes("not recognised") ||
    text.includes("not recognized") ||
    text.includes("could not find") ||
    text.includes("unknown coupon") ||
    text.includes("invalid") ||
    text.includes("does not exist")
  ) {
    return "not_found";
  }
  return "other";
}

function mealsLeftText(mealsLeft: number | null, totalMeals: number | null): string {
  if (mealsLeft !== null && totalMeals !== null) {
    return `${mealsLeft} of ${totalMeals} meals left`;
  }
  if (mealsLeft !== null) return `${mealsLeft} meals left`;
  return "Meal deducted";
}

async function fetchTodayCount(): Promise<number | null> {
  const since = startOfTodayKolkata();
  for (const source of countSources) {
    try {
      const { count, error } = await tableClient
        .from(source.table)
        .select("*", { count: "exact", head: true })
        .gte(source.column, since);
      if (!error) return count ?? 0;
    } catch {
      // Try the next known log shape.
    }
  }
  return null;
}

export const Route = createFileRoute("/staff")({
  head: () => ({
    meta: [
      { title: "Staff counter | Annapurna Khanaval" },
      {
        name: "description",
        content: "Redeem a prepaid meal coupon at the counter.",
      },
    ],
  }),
  component: Staff,
});

export function Staff() {
  const [access, setAccess] = useState<Access>("checking");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RedeemSuccess | null>(null);
  const [failure, setFailure] = useState<RedeemFailure | null>(null);
  const [todayCount, setTodayCount] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef(true);

  async function checkAccess() {
    const { data, error } = await authClient.auth.getUser();
    if (!activeRef.current) return;
    if (error || !data.user) {
      setAccess("denied");
      return;
    }
    const userId = data.user.id;
    const { data: rows, error: roleError } = await tableClient
      .from("user_roles")
      .select("*")
      .limit(1000);
    if (!activeRef.current) return;
    if (roleError) {
      setAccess("denied");
      return;
    }
    const allowed = (rows ?? []).some((row) => {
      if (!row || typeof row !== "object") return false;
      const record = row as Record<string, unknown>;
      return ["user_id", "profile_id", "id"].some((key) => record[key] === userId);
    });
    setAccess(allowed ? "staff" : "denied");
  }

  useEffect(() => {
    activeRef.current = true;
    void checkAccess().catch(() => {
      if (activeRef.current) setAccess("denied");
    });
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (access !== "staff") return;
    let active = true;
    void fetchTodayCount().then((count) => {
      if (active) setTodayCount(count);
    });
    return () => {
      active = false;
    };
  }, [access]);

  async function redeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setFailure(null);
    setResult(null);
    const { data, error } = await rpcClient.rpc("redeem_coupon", {
      _code: value,
      _meal_type: "lunch",
    });
    setBusy(false);
    if (error) {
      setFailure({ kind: classifyError(error.message), message: error.message });
      return;
    }
    const parsed = parseRedemption(data);
    setResult(
      parsed
        ? { ...parsed, code: value }
        : {
            code: value,
            customerName: "Customer",
            mealsLeft: null,
            totalMeals: null,
            mealType: "lunch",
            redeemedAt: null,
          },
    );
    setCode("");
    void fetchTodayCount().then(setTodayCount);
  }

  function reset() {
    setResult(null);
    setFailure(null);
    setCode("");
    inputRef.current?.focus();
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSigningIn(true);
    setSignInError(null);
    try {
      const { error } = await authClient.auth.signInWithPassword({ email, password });
      if (error) {
        setSignInError(error.message);
        return;
      }
      setAccess("checking");
      try {
        await checkAccess();
      } catch {
        setAccess("denied");
      }
    } catch (error) {
      setSignInError(thrownMessage(error) ?? "Sign-in failed. Check your connection.");
    } finally {
      setSigningIn(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    setSignOutError(null);
    try {
      const { error } = await authClient.auth.signOut();
      if (error) {
        setSignOutError(error.message);
        return;
      }
      setAccess("denied");
      setResult(null);
      setFailure(null);
      setCode("");
      setTodayCount(null);
      setEmail("");
      setPassword("");
      setSignInError(null);
    } catch (error) {
      setSignOutError(thrownMessage(error) ?? "Sign-out failed. Check your connection.");
    } finally {
      setSigningOut(false);
    }
  }

  if (access === "checking") {
    return (
      <main className="min-h-screen bg-[#fffaf2] px-4 py-6 text-[#2e251d]">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-2xl font-bold">Staff counter</h1>
          <p className="mt-3 text-base">Checking access…</p>
        </div>
      </main>
    );
  }

  if (access === "denied") {
    return (
      <main className="min-h-screen bg-[#fffaf2] px-4 py-6 text-[#2e251d]">
        <div className="mx-auto w-full max-w-md">
          <h1 className="text-2xl font-bold">Staff counter</h1>
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-base font-semibold text-red-900"
          >
            Not authorised
          </p>
          <form onSubmit={signIn} className="mt-4 space-y-4">
            <label className="block text-base font-semibold">
              Email
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border-2 border-[#cdbda9] bg-white px-3 text-base"
              />
            </label>
            <label className="block text-base font-semibold">
              Password
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border-2 border-[#cdbda9] bg-white px-3 text-base"
              />
            </label>
            {signInError && (
              <p
                role="alert"
                className="break-words rounded-xl border border-red-300 bg-red-50 p-4 text-base font-semibold text-red-900"
              >
                {signInError}
              </p>
            )}
            <button
              type="submit"
              disabled={signingIn}
              className="min-h-12 w-full rounded-xl bg-[#8c4d2e] px-4 text-base font-bold text-white disabled:opacity-60"
            >
              {signingIn ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf2] px-4 py-6 text-[#2e251d]">
      <div className="mx-auto w-full max-w-md">
        <header className="border-b border-[#e6d9c8] pb-4">
          <p className="text-base font-semibold uppercase tracking-[0.16em] text-[#8c4d2e]">
            Annapurna Khanaval
          </p>
          <h1 className="mt-2 text-2xl font-bold">Staff counter</h1>
          <p className="mt-3 text-base font-semibold">
            Today&apos;s redemptions:{" "}
            <span className="font-bold">{todayCount === null ? "—" : todayCount}</span>
          </p>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="mt-3 min-h-11 rounded-xl border border-[#cdbda9] bg-white px-4 text-base font-semibold disabled:opacity-60"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {signOutError && (
            <p
              role="alert"
              className="mt-3 break-words rounded-xl border border-red-300 bg-red-50 p-4 text-base font-semibold text-red-900"
            >
              {signOutError}
            </p>
          )}
        </header>

        <section className="mt-5 rounded-2xl border border-[#e6d9c8] bg-white p-4">
          <h2 className="text-lg font-bold">Redeem lunch coupon</h2>
          <p className="mt-1 text-base text-[#62574d]">
            Enter the coupon code. One lunch meal will be deducted.
          </p>
          <form onSubmit={redeem} className="mt-4 space-y-4">
            <label className="block text-base font-semibold">
              Coupon code
              <input
                ref={inputRef}
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={16}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                className="mt-1 min-h-16 w-full rounded-xl border-2 border-[#cdbda9] bg-white px-3 text-center font-mono text-3xl font-bold tracking-[0.2em]"
                aria-describedby="coupon-hint"
              />
            </label>
            <p id="coupon-hint" className="text-base text-[#62574d]">
              Numeric code only.
            </p>
            <button
              type="submit"
              disabled={busy || code.length === 0}
              className="min-h-12 w-full rounded-xl bg-[#8c4d2e] px-4 text-base font-bold text-white disabled:opacity-60"
            >
              {busy ? "Redeeming…" : "Redeem lunch"}
            </button>
          </form>
        </section>

        {failure && (
          <section
            role="alert"
            aria-labelledby="redeem-error-heading"
            className="mt-4 rounded-2xl border border-red-300 bg-red-50 p-4"
          >
            <h2 id="redeem-error-heading" className="text-lg font-bold text-red-900">
              {errorHeadings[failure.kind]}
            </h2>
            <p className="mt-1 break-words text-base text-red-900">{failure.message}</p>
          </section>
        )}

        {result && (
          <section
            aria-live="polite"
            aria-labelledby="redeem-success-heading"
            className="mt-4 rounded-2xl border border-green-300 bg-green-50 p-4"
          >
            <h2 id="redeem-success-heading" className="text-lg font-bold text-green-900">
              Coupon redeemed
            </h2>
            <p className="mt-2 break-words text-2xl font-bold">{result.customerName}</p>
            <p className="mt-1 text-base font-semibold">
              {mealsLeftText(result.mealsLeft, result.totalMeals)}
            </p>
            <dl className="mt-3 space-y-2 text-base">
              <div className="flex justify-between gap-3">
                <dt>Meal</dt>
                <dd>{mealLabels[result.mealType.toLowerCase()] ?? result.mealType}</dd>
              </div>
              {result.redeemedAt && (
                <div className="flex justify-between gap-3">
                  <dt>Redeemed at</dt>
                  <dd>{formatTime(result.redeemedAt)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt>Coupon</dt>
                <dd className="break-all font-mono">{result.code}</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={reset}
              className="mt-4 min-h-11 w-full rounded-xl border border-[#cdbda9] bg-white px-4 text-base font-semibold"
            >
              Redeem another coupon
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
