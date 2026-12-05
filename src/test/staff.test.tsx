import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock, rpcMock, getUserMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
  getUserMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: getUserMock },
    from: fromMock,
    rpc: rpcMock,
  },
}));

import { Staff } from "@/routes/staff";

let container: HTMLDivElement;
let root: Root;

async function renderPage() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<Staff />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function fillInput(label: string, value: string) {
  const input = [...container.querySelectorAll("label")]
    .find((element) => element.textContent?.includes(label))
    ?.querySelector("input");
  expect(input).toBeTruthy();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function submitCoupon(code: string) {
  await fillInput("Coupon code", code);
  await act(async () => {
    container
      .querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("staff counter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({
      data: { user: { id: "staff-1" } },
      error: null,
    });
    fromMock.mockImplementation((table: string) => {
      const query: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve(
            table === "user_roles"
              ? { data: [{ user_id: "staff-1" }], error: null }
              : { count: 3, error: null },
          ).then(resolve, reject),
      };
      for (const method of ["select", "eq", "not", "order", "lte", "gte", "or", "limit"]) {
        query[method] = () => query;
      }
      return query;
    });
    rpcMock.mockResolvedValue({
      data: {
        customer_name: "Asha",
        meals_left: 4,
        total_meals: 6,
        meal_type: "lunch",
      },
      error: null,
    });
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    container?.remove();
  });

  it("shows Not authorised without a coupon input for an unauthorised user", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: "guest-1" } },
      error: null,
    });
    fromMock.mockImplementation(() => {
      const query: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve({ data: [{ user_id: "staff-1" }], error: null }).then(
            resolve,
            reject,
          ),
      };
      for (const method of ["select", "eq", "not", "order", "lte", "gte", "or", "limit"]) {
        query[method] = () => query;
      }
      return query;
    });

    await renderPage();

    expect(container.textContent).toContain("Not authorised");
    expect(container.querySelector('input[inputmode="numeric"]')).toBeNull();
  });

  it("redeems a coupon and shows the remaining meals count", async () => {
    await renderPage();
    await submitCoupon("123456");

    expect(container.textContent).toContain("Coupon redeemed");
    expect(container.textContent).toContain("4 of 6 meals left");
    expect(rpcMock).toHaveBeenCalledWith("redeem_coupon", {
      _code: "123456",
      _meal_type: "lunch",
    });
  });

  it("shows the database message when the coupon has no meals left", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "Coupon has no meals left" },
    });

    await renderPage();
    await submitCoupon("123456");

    expect(container.textContent).toContain("No meals left");
    expect(container.textContent).toContain("Coupon has no meals left");
  });

  it("shows the database message when the coupon is expired", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "Coupon expired on 2026-12-01" },
    });

    await renderPage();
    await submitCoupon("123456");

    expect(container.textContent).toContain("Coupon expired");
    expect(container.textContent).toContain("Coupon expired on 2026-12-01");
  });
});
