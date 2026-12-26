export const CANTEEN_CATEGORIES = ["Morning", "Breakfast", "Lunch", "Snacks"] as const;

export type CanteenCategory = (typeof CANTEEN_CATEGORIES)[number];
export const SMART_CATEGORIES = ["Chips", "Juice", "Soda", "Ice Cream", "Biscuits", "Cookies", "Coffee", "Other"] as const;
export type SmartCategory = (typeof SMART_CATEGORIES)[number];
export type MenuCategory = CanteenCategory | SmartCategory;
export type Outlet = "canteen" | "smart";
export const CATEGORIES_BY_OUTLET: Record<Outlet, readonly MenuCategory[]> = { canteen: CANTEEN_CATEGORIES, smart: SMART_CATEGORIES };

export type SnacksSortMode = "default" | "price_asc" | "price_desc";

export type OrderStatus = "PAID" | "READY" | "COLLECTED" | "CANCELLED";

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  stock: number;
  emoji: string;
  image_url: string | null;
  badge: string | null;
  is_veg: boolean;
  outlet?: "canteen" | "smart";
  daily_stock?: number;
  keywords?: string;
  sold?: number;
  is_active: boolean;
  created_at?: string;
}

export interface OrderLineItem {
  menu_item_id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CompactOrderLineItem {
  id: string;
  qty: number;
}

export interface CanteenOrder {
  handled_by?: string | null;
  id: string;
  token_number: string;
  qr_secret: string;
  roll_number: string;
  source: "student" | "kiosk";
  items: OrderLineItem[];
  items_json?: CompactOrderLineItem[];
  total_amount: number;
  status: OrderStatus;
  collected_at?: string | null;
  created_at: string;
}

export interface LiveBoardEntry {
  order_id: string;
  token_number: string;
  status: OrderStatus;
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface CanteenFeedback {
  id: string;
  roll_number: string;
  order_token: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

export const CATEGORY_META: Record<
  MenuCategory,
  { emoji: string; hours: string; shortLabel: string }
> = {
  Morning: { emoji: "🌅", hours: "7:30 – 10:30 AM", shortLabel: "Morning" },
  Breakfast: { emoji: "🍳", hours: "7:30 – 10:30 AM", shortLabel: "Breakfast" },
  Lunch: { emoji: "🍛", hours: "12:00 – 2:30 PM", shortLabel: "Lunch" },
  Snacks: { emoji: "☕", hours: "3:00 – 6:00 PM", shortLabel: "Snacks" },
  Chips: { emoji: "🥔", hours: "", shortLabel: "Chips" },
  Juice: { emoji: "🧃", hours: "", shortLabel: "Juice" },
  Soda: { emoji: "🥤", hours: "", shortLabel: "Soda" },
  "Ice Cream": { emoji: "🍦", hours: "", shortLabel: "Ice Cream" },
  Biscuits: { emoji: "🍪", hours: "", shortLabel: "Biscuits" },
  Cookies: { emoji: "🍪", hours: "", shortLabel: "Cookies" },
  Coffee: { emoji: "☕", hours: "", shortLabel: "Coffee" },
  Other: { emoji: "🛍️", hours: "", shortLabel: "Other" },
};

export function normalizeRollNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidRollNumber(raw: string): boolean {
  return /^\d{2}U[A-Z]{2,4}\d{1,4}$/.test(normalizeRollNumber(raw));
}

export function rollNoToEmail(rollNo: string): string {
  return `${normalizeRollNumber(rollNo).toLowerCase()}@kcet.edu.in`;
}

export function emailToRollNo(email: string | undefined | null): string {
  if (!email) return "STUDENT";
  const local = email.split("@")[0] ?? "STUDENT";
  return local.toUpperCase();
}

export function isOrderCancellable(status: OrderStatus): boolean {
  return status === "PAID";
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status === "PAID" || status === "READY";
}

export function isOrderHistoryStatus(status: OrderStatus): boolean {
  return status === "COLLECTED" || status === "CANCELLED";
}

export function shouldShowPriceSort(category: MenuCategory): boolean {
  return category === "Snacks";
}

export function filterAndSortMenuItems(
  items: readonly MenuItem[],
  category: MenuCategory,
  snacksSort: SnacksSortMode,
): MenuItem[] {
  const filtered = items.filter((item) => item.is_active && item.category === category);
  if (!shouldShowPriceSort(category) || snacksSort === "default") {
    return filtered;
  }
  return [...filtered].sort((a, b) =>
    snacksSort === "price_asc" ? a.price - b.price : b.price - a.price,
  );
}

export function encodeOrderQrPayload(token: string, secret: string): string {
  return JSON.stringify({ token, secret });
}

export function parseOrderScanInput(raw: string): { token: string; secret?: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (
        parsed &&
        typeof parsed === "object" &&
        "token" in parsed &&
        typeof (parsed as { token: unknown }).token === "string"
      ) {
        const token = normalizeToken((parsed as { token: string }).token);
        const secretVal =
          "secret" in parsed && typeof (parsed as { secret: unknown }).secret === "string"
            ? (parsed as { secret: string }).secret.trim()
            : undefined;
        return secretVal ? { token, secret: secretVal } : { token };
      }
    } catch {
      return null;
    }
  }

  const token = normalizeToken(trimmed);
  return token ? { token } : null;
}

export function normalizeToken(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!clean) return "";
  if (clean.startsWith("#KCET-")) return clean;
  if (clean.startsWith("KCET-")) return `#${clean}`;
  if (/^\d+$/.test(clean)) return `#KCET-${clean}`;
  return clean.startsWith("#") ? clean : `#${clean}`;
}

export function formatRupees(amount: number): string {
  return `₹${amount}`;
}
