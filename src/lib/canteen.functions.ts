import {
  CANTEEN_CATEGORIES,
  emailToRollNo,
  isValidRollNumber,
  normalizeRollNumber,
  normalizeToken,
  parseOrderScanInput,
  rollNoToEmail,
  type CanteenFeedback,
  type CanteenOrder,
  type MenuItem,
} from "./canteen";



import { call } from "@/lib/local-db";

type In<T> = { data: T };
const rpc = (name: string) => async ({ data }: In<any>): Promise<any> => call(name, data);

export const registerStudentFn = rpc("register");
export const placeStudentOrderFn = rpc("placeStudentOrder");
export const placeKioskOrderFn = rpc("placeKioskOrder");
export const cancelStudentOrderFn = async ({ data }: In<{ token: string }>) => call("cancelStudentOrder", { token: normalizeToken(data.token) });
export const cancelKioskOrderFn = async ({ data }: In<{ token: string; secret: string }>) => call("cancelKioskOrder", { ...data, token: normalizeToken(data.token) });
export const verifyAdminPinFn = rpc("verifyStaff");
export const getAdminDashboardFn = async ({ data }: In<{ pin: string }>) =>
  (await call("dashboard", data)) as { menu: MenuItem[]; orders: CanteenOrder[]; feedback: CanteenFeedback[] };
export const addMenuItemFn = rpc("addMenuItem");
export const updateMenuStockFn = rpc("updateStock");
export const setItemActiveFn = rpc("setActive");
export const setDailyQuantityFn = rpc("setDaily");
export const removeMenuItemFn = rpc("removeItem");
export const markOrderReadyFn = rpc("markReady");
export const markOrderCollectedFn = rpc("markCollected");
export const listStaffFn = rpc("staffList");
export const addStaffFn = rpc("staffAdd");
export const updateStaffFn = rpc("staffUpdate");
export const removeStaffFn = rpc("staffRemove");
export async function scanAndCollectOrderFn({ data }: In<{ pin: string; rawInput: string }>) {
  const parsed = parseOrderScanInput(data.rawInput);
  if (!parsed) return { outcome: "invalid" as const, message: "Unrecognized order QR or token." };
  return call("scan", { pin: data.pin, token: parsed.token, secret: parsed.secret });
}
export async function uploadMenuImageFn({ data }: In<FormData>) {
  const file = data.get("image") as File;
  if (!file.type.startsWith("image/") || file.size > 500_000) throw new Error("Choose an image under 500 KB");
  const path = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(file); });
  return { path };
}
export const getMenuPhotoUrlsFn = async (_: In<{ paths: string[] }>): Promise<{ path: string; signedUrl: string }[]> => [];
