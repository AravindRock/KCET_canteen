import { describe, expect, it } from "vitest";
import {
  encodeOrderQrPayload,
  isOrderCancellable,
  isActiveOrderStatus,
  isOrderHistoryStatus,
  filterAndSortMenuItems,
  parseOrderScanInput,
  rollNoToEmail,
  shouldShowPriceSort,
  type MenuItem,
} from "@/lib/canteen";

const sampleMenu: MenuItem[] = [
  {
    id: "1",
    name: "Chicken Roll",
    category: "Snacks",
    price: 60,
    stock: 45,
    emoji: "🌯",
    image_url: null,
    badge: null,
    is_veg: false,
    is_active: true,
  },
  {
    id: "2",
    name: "Filter Coffee",
    category: "Snacks",
    price: 15,
    stock: 150,
    emoji: "☕",
    image_url: null,
    badge: null,
    is_veg: true,
    is_active: true,
  },
  {
    id: "3",
    name: "Samosa (2 pcs)",
    category: "Snacks",
    price: 20,
    stock: 120,
    emoji: "🥟",
    image_url: null,
    badge: null,
    is_veg: true,
    is_active: true,
  },
  {
    id: "4",
    name: "Chicken Biryani",
    category: "Lunch",
    price: 110,
    stock: 100,
    emoji: "🍗",
    image_url: null,
    badge: "Bestseller",
    is_veg: false,
    is_active: true,
  },
  {
    id: "5",
    name: "Curd Rice",
    category: "Lunch",
    price: 40,
    stock: 70,
    emoji: "🥣",
    image_url: null,
    badge: null,
    is_veg: true,
    is_active: true,
  },
];

describe("KCET Canteen core rules", () => {
  it("maps Roll Number to @kcet.edu.in email under the hood", () => {
    expect(rollNoToEmail("23CS045")).toBe("23cs045@kcet.edu.in");
    expect(rollNoToEmail("  22ec108 ")).toBe("22ec108@kcet.edu.in");
  });

  it("shows price sorting ONLY for Snacks and hides it for Breakfast, Lunch, and Dinner", () => {
    expect(shouldShowPriceSort("Snacks")).toBe(true);
    expect(shouldShowPriceSort("Breakfast")).toBe(false);
    expect(shouldShowPriceSort("Lunch")).toBe(false);
  });

  it("sorts Snacks Low to High and High to Low, while leaving Lunch in default order", () => {
    const asc = filterAndSortMenuItems(sampleMenu, "Snacks", "price_asc");
    expect(asc.map((i) => i.price)).toEqual([15, 20, 60]);

    const desc = filterAndSortMenuItems(sampleMenu, "Snacks", "price_desc");
    expect(desc.map((i) => i.price)).toEqual([60, 20, 15]);

    const lunch = filterAndSortMenuItems(sampleMenu, "Lunch", "price_asc");
    expect(lunch.map((i) => i.price)).toEqual([110, 40]);
  });

  it("does not inject default items when management has not uploaded a menu", () => {
    expect(filterAndSortMenuItems([], "Lunch", "default")).toEqual([]);
    expect(filterAndSortMenuItems([], "Snacks", "price_asc")).toEqual([]);
  });

  it("parses both District QR JSON { token, secret } and manual token fallbacks", () => {
    const payload = encodeOrderQrPayload("#KCET-101", "abc123secret");
    expect(parseOrderScanInput(payload)).toEqual({ token: "#KCET-101", secret: "abc123secret" });
    expect(parseOrderScanInput("101")).toEqual({ token: "#KCET-101" });
    expect(parseOrderScanInput("kcet-105")).toEqual({ token: "#KCET-105" });
  });
});


describe("order cancellation and queue rules", () => {
  it("allows cancelling PAID only, never READY, COLLECTED, or CANCELLED", () => {
    expect(isOrderCancellable("PAID")).toBe(true);
    expect(isOrderCancellable("READY")).toBe(false);
    expect(isOrderCancellable("COLLECTED")).toBe(false);
    expect(isOrderCancellable("CANCELLED")).toBe(false);
  });
  it("keeps only PAID and READY in the active queue", () => {
    expect(["PAID", "READY", "COLLECTED", "CANCELLED"].filter((status) =>
      isActiveOrderStatus(status as import("@/lib/canteen").OrderStatus))).toEqual(["PAID", "READY"]);
  });
  it("moves COLLECTED and CANCELLED into history", () => {
    expect(isOrderHistoryStatus("PAID")).toBe(false);
    expect(isOrderHistoryStatus("READY")).toBe(false);
    expect(isOrderHistoryStatus("COLLECTED")).toBe(true);
    expect(isOrderHistoryStatus("CANCELLED")).toBe(true);
  });
});
