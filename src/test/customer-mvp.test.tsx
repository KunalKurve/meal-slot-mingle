import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock, rpcMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock, rpc: rpcMock },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ to, children, ...rest }: any) => (
      <a href={typeof to === "string" ? to : "#"} {...rest}>
        {children}
      </a>
    ),
    useRouter: () => ({ navigate: vi.fn(), state: { location: { pathname: "/" } } }),
  };
});


import { Index } from "@/routes/index";
import { formatMealTime, todayInKolkata } from "@/lib/customer-mvp";

let container: HTMLDivElement;
let root: Root;

function availability(seatsFree = 14) {
  return [
    {
      slot_id: "slot-1",
      outlet_id: "outlet-1",
      date: todayInKolkata(),
      meal_type: "lunch",
      start_time: "13:00:00",
      end_time: "15:00:00",
      capacity: 60,
      arrival_time: "13:00:00",
      seats_free: seatsFree,
      bookable: true,
    },
    {
      slot_id: "slot-1",
      outlet_id: "outlet-1",
      date: todayInKolkata(),
      meal_type: "lunch",
      start_time: "13:00:00",
      end_time: "15:00:00",
      capacity: 60,
      arrival_time: "13:30:00",
      seats_free: 8,
      bookable: true,
    },
  ];
}

async function renderPage() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<Index />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function clickButton(label: string) {
  const button = [...container.querySelectorAll("button")].find(
    (element) => element.textContent?.trim() === label,
  );
  expect(button).toBeTruthy();
  await act(async () => {
    button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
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

describe("customer MVP", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fromMock.mockImplementation((table: string) => {
      const data =
        table === "menu_days"
          ? [
              {
                id: "menu-1",
                meal_type: "lunch",
                items: ["pithla bhakri", "varan bhaat", "misal pav"],
                note: "Freshly made",
                updated_at: "2026-12-04T08:30:00.000Z",
              },
            ]
          : [];
      const query: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve({ data, error: null }).then(resolve, reject),
      };
      for (const method of ["select", "eq", "not", "order", "lte", "or", "limit"]) {
        query[method] = () => query;
      }
      return query;
    });
    rpcMock.mockImplementation((name: string) => {
      if (name === "customer_availability") {
        return Promise.resolve({ data: availability(), error: null });
      }
      return Promise.resolve({
        data: {
          code: "MEAL123456",
          date: todayInKolkata(),
          meal_type: "lunch",
          arrival_time: "13:00:00",
          party_size: 2,
          status: "booked",
        },
        error: null,
      });
    });
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    container?.remove();
  });

  it("formats meal times in 12-hour form", () => {
    expect(formatMealTime("15:30:00")).toBe("3:30 pm");
    expect(formatMealTime("00:00:00")).toBe("12:00 am");
  });

  it("shows today's menu and database-provided hall availability", async () => {
    await renderPage();

    expect(container.textContent).toContain("pithla bhakri");
    expect(container.textContent).toContain("varan bhaat");
    expect(container.textContent).toContain("misal pav");
    expect(container.textContent).toContain("Lunch · 14 of 60 seats free");
  });

  it("submits a booking through the customer_book RPC and shows its code", async () => {
    await renderPage();
    await clickButton("Book a table");
    await fillInput("Your name", "Asha");
    await fillInput("Indian mobile number", "9876543210");

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain("MEAL123456");
    expect(rpcMock).toHaveBeenCalledWith("customer_book", {
      _slot: "slot-1",
      _arrival: "13:00:00",
      _party: 2,
      _name: "Asha",
      _phone: "9876543210",
    });
  });

  it("shows a booking error from Postgres without changing its text", async () => {
    rpcMock.mockImplementation((name: string) =>
      Promise.resolve(
        name === "customer_availability"
          ? { data: availability(), error: null }
          : {
              data: null,
              error: {
                message: "Booking opens three days ahead and closes 30 minutes before arrival.",
              },
            },
      ),
    );
    await renderPage();
    await clickButton("Book a table");
    await fillInput("Your name", "Asha");
    await fillInput("Indian mobile number", "9876543210");

    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain(
      "Booking opens three days ahead and closes 30 minutes before arrival.",
    );
  });

  it("looks up a booking and only offers cancellation while allowed", async () => {
    rpcMock.mockImplementation((name: string) => {
      if (name === "customer_availability") {
        return Promise.resolve({ data: availability(), error: null });
      }
      return Promise.resolve({
        data: {
          code: "MEAL123456",
          date: todayInKolkata(),
          meal_type: "lunch",
          arrival_time: "13:00:00",
          party_size: 2,
          status: name === "customer_cancel" ? "cancelled" : "booked",
          can_cancel: name === "customer_booking",
        },
        error: null,
      });
    });
    await renderPage();
    await clickButton("Find booking");
    await fillInput("Booking code", "meal123456");
    await act(async () => {
      container
        .querySelector("form")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain("MEAL123456");
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent?.trim() === "Cancel booking",
      ),
    ).toBe(true);

    await clickButton("Cancel booking");
    expect(container.textContent).toContain("cancelled");
    expect(rpcMock).toHaveBeenCalledWith("customer_booking", { _code: "MEAL123456" });
    expect(rpcMock).toHaveBeenCalledWith("customer_cancel", { _code: "MEAL123456" });
  });

  it("shows full status and the next free arrival from availability", async () => {
    rpcMock.mockImplementation((name: string) =>
      Promise.resolve({
        data: name === "customer_availability" ? availability(0) : null,
        error: null,
      }),
    );
    await renderPage();

    expect(container.textContent).toContain("Lunch is full");
    expect(container.textContent).toContain("Next free 1:30 pm");
  });
});
