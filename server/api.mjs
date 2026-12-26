// Local backend: runs inside `npm run dev`, stores data in data/db.json.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const FILE = path.resolve("data/db.json");
const rid = () => crypto.randomUUID();
const salted = (s, salt) => crypto.scryptSync(String(s), salt, 32).toString("hex");
const hashed = (s) => { const salt = crypto.randomBytes(8).toString("hex"); return { salt, hash: salted(s, salt) }; };
const same = (s, o) => salted(s, o.salt) === o.hash;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const ROLL = /^\d{2}U[A-Z]{2,4}\d{1,4}$/;
const fail = (m) => { throw new Error(m); };

const save = (db) => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(db)); };
function load() {
  let db;
  try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {
    db = { users: [{ id: rid(), roll: "26UIT001", ...hashed("student123") }], sessions: {}, staff: [{ id: rid(), name: "Management", role: "manager", ...hashed("246810") }], menu: [], orders: [], feedback: [], day: today() };
  }
  if (db.day !== today()) {
    for (const m of db.menu) if (m.outlet === "canteen") m.stock = m.daily_stock ?? m.stock; // KCET Canteen refills daily
    db.day = today();
    save(db);
  }
  return db;
}

const staffOf = (db, d) => db.staff.find((s) => same(d.pin ?? "", s)) ?? fail("Incorrect PIN");
const managerOf = (db, d) => { const s = staffOf(db, d); return s.role === "manager" ? s : fail("Only management can do this"); };
const menuItem = (db, id) => db.menu.find((m) => m.id === id) ?? fail("Item not found");

function place(db, items, roll, source, userId) {
  const lines = items.map(({ menu_item_id, quantity }) => {
    const m = menuItem(db, menu_item_id);
    if (!m.is_active || m.stock < quantity) fail(`${m.name} is not available`);
    m.stock -= quantity;
    return { menu_item_id, quantity, name: m.name, price: m.price };
  });
  const order = { id: rid(), user_id: userId, token_number: `#KCET-${1001 + db.orders.length}`, qr_secret: rid(), roll_number: roll, source, items: lines, status: "PAID", total_amount: lines.reduce((t, l) => t + l.price * l.quantity, 0), created_at: new Date().toISOString() };
  db.orders.push(order);
  return order;
}
function move(db, match, status, from, who) {
  const o = db.orders.find(match);
  if (!o || !from.includes(o.status)) fail("Order cannot be updated");
  o.status = status;
  if (who) o.handled_by = who;
  if (status === "COLLECTED") o.collected_at = new Date().toISOString();
  if (status === "CANCELLED") for (const l of o.items) { const m = db.menu.find((x) => x.id === l.menu_item_id); if (m) m.stock += l.quantity; }
  return o;
}
const NEW = ["PAID", "READY"];
// Tokens match on their digits, so "1001", "KCET-1001" and "#KCET-1001" are the same order.
const digits = (t) => String(t).replace(/\D/g, "");

const rpc = {
  register(db, { rollNo, password }) {
    const roll = String(rollNo).trim().toUpperCase();
    if (!ROLL.test(roll)) fail("Enter a valid Roll Number, e.g. 26UIT045");
    if (String(password).length < 6) fail("Password must be at least 6 characters");
    if (db.users.some((u) => u.roll === roll)) fail(`Roll Number ${roll} is already registered.`);
    db.users.push({ id: rid(), roll, ...hashed(password) });
    return { rollNumber: roll };
  },
  login(db, { roll, password }) {
    const u = db.users.find((x) => x.roll === String(roll).toUpperCase());
    if (!u || !same(password, u)) fail("Invalid login");
    const token = crypto.randomBytes(24).toString("hex");
    db.sessions[token] = u.id;
    return { token };
  },
  logout: (db, _d, _u, token) => { delete db.sessions[token]; },
  me: (_db, _d, user) => (user ? { id: user.id, roll: user.roll } : null),
  placeStudentOrder: (db, d, user) => place(db, d.items, (user ?? fail("Log in first")).roll, "student", user.id),
  placeKioskOrder: (db, d) => place(db, d.items, "KIOSK", "kiosk"),
  cancelStudentOrder: (db, d, user) => move(db, (o) => digits(o.token_number) === digits(d.token) && o.user_id === user?.id, "CANCELLED", ["PAID"]),
  cancelKioskOrder: (db, d) => move(db, (o) => digits(o.token_number) === digits(d.token) && o.qr_secret === d.secret, "CANCELLED", ["PAID"]),
  feedback: (db, d, user) => { db.feedback.push({ ...d.row, id: rid(), user_id: user?.id, created_at: new Date().toISOString() }); },
  verifyStaff: (db, d) => { const s = staffOf(db, d); return { name: s.name, role: s.role }; },
  dashboard: (db, d) => { staffOf(db, d); return { menu: db.menu, orders: [...db.orders].reverse(), feedback: [...db.feedback].reverse() }; },
  addMenuItem(db, d) {
    staffOf(db, d);
    const { pin, ...item } = d;
    const m = { emoji: "🍽️", ...item, id: rid(), is_active: true, daily_stock: item.stock, created_at: new Date().toISOString() };
    db.menu.push(m);
    return m;
  },
  updateStock: (db, d) => { staffOf(db, d); const m = menuItem(db, d.id); m.stock = Math.max(0, Number(d.stock)); return m; },
  setActive: (db, d) => { staffOf(db, d); const m = menuItem(db, d.id); m.is_active = !!d.active; return m; },
  setDaily(db, d) {
    staffOf(db, d);
    const m = menuItem(db, d.id), qty = Math.max(0, Number(d.qty));
    m.stock = Math.max(0, m.stock + qty - (m.daily_stock ?? m.stock));
    m.daily_stock = qty;
    return m;
  },
  removeItem: (db, d) => { staffOf(db, d); db.menu = db.menu.filter((m) => m.id !== d.id); },
  markReady: (db, d) => move(db, (o) => o.id === d.orderId, "READY", ["PAID"], staffOf(db, d).name),
  markCollected: (db, d) => move(db, (o) => o.id === d.orderId, "COLLECTED", NEW, staffOf(db, d).name),
  scan(db, d) {
    const who = staffOf(db, d).name;
    const o = db.orders.find((x) => digits(x.token_number) === digits(d.token));
    if (!o || (d.secret && d.secret !== o.qr_secret)) return { outcome: "invalid", message: "Unrecognized order QR or token." };
    if (o.status === "CANCELLED") return { outcome: "cancelled", message: "Order was cancelled", order: o };
    if (o.status === "COLLECTED") return { outcome: "already_collected", message: "Already collected", order: o };
    return { outcome: "collected", message: `Verified ${o.token_number}`, order: move(db, (x) => x.id === o.id, "COLLECTED", NEW, who) };
  },
  salesReport(db, d) {
    managerOf(db, d); // master PIN only
    const day = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const orders = db.orders.filter((o) => day(o.created_at) === d.date && o.status !== "CANCELLED");
    const sum = (l) => l.reduce((t, o) => t + o.total_amount, 0);
    const outlet = { canteen: 0, smart: 0 };
    for (const o of orders) for (const l of o.items) outlet[db.menu.find((m) => m.id === l.menu_item_id)?.outlet ?? "canteen"] += l.price * l.quantity;
    return {
      summary: [["Date", d.date], ["Orders", orders.length], ["Total sales (Rs)", sum(orders)], ["Collected (Rs)", sum(orders.filter((o) => o.status === "COLLECTED"))], ["KCET Canteen (Rs)", outlet.canteen], ["KCET Smart Canteen (Rs)", outlet.smart], ["Mobile orders (Rs)", sum(orders.filter((o) => o.source === "student"))], ["Kiosk orders (Rs)", sum(orders.filter((o) => o.source === "kiosk"))]],
      rows: [["Token", "Roll number", "Source", "Status", "Handled by", "Amount (Rs)"], ...orders.map((o) => [o.token_number, o.roll_number, o.source, o.status, o.handled_by ?? "", o.total_amount])],
    };
  },
  staffList: (db, d) => { managerOf(db, d); return db.staff.map(({ id, name, role }) => ({ id, name, role })); },
  staffAdd(db, d) {
    managerOf(db, d);
    if (String(d.newPin).length < 4 || db.staff.some((s) => same(d.newPin, s))) fail("Choose a different PIN (4+ characters)");
    db.staff.push({ id: rid(), name: String(d.name).trim() || fail("Enter a name"), role: "staff", ...hashed(d.newPin) });
  },
  staffUpdate(db, d) {
    managerOf(db, d);
    const s = db.staff.find((x) => x.id === d.id) ?? fail("Not found");
    if (d.name) s.name = String(d.name).trim();
    if (d.newPin) { if (db.staff.some((x) => x !== s && same(d.newPin, x))) fail("PIN already used"); Object.assign(s, hashed(d.newPin)); }
  },
  staffRemove: (db, d) => { managerOf(db, d); db.staff = db.staff.filter((s) => s.id !== d.id || s.role === "manager"); },
};

function query(db, { table, filters = [], sorts = [], limit }, user) {
  const sold = {};
  for (const o of db.orders) if (o.status !== "CANCELLED") for (const l of o.items) sold[l.menu_item_id] = (sold[l.menu_item_id] ?? 0) + l.quantity;
  let rows = table === "canteen_menu_items" ? db.menu.map((m) => ({ ...m, sold: sold[m.id] ?? 0 }))
    : table === "canteen_orders" ? db.orders.filter((o) => user && o.user_id === user.id)
    : table === "canteen_live_board" ? db.orders.map((o) => ({ ...o, qr_secret: undefined, order_id: o.id, updated_at: o.collected_at ?? o.created_at, item_count: o.items.reduce((n, l) => n + l.quantity, 0) })) : [];
  for (const f of filters) rows = rows.filter((r) => (f.op === "in" ? f.v.includes(r[f.k]) : r[f.k] === f.v));
  for (const [k, dir] of [...sorts].reverse()) rows.sort((a, b) => String(a[k]).localeCompare(String(b[k]), undefined, { numeric: true }) * dir);
  return rows.slice(0, limit ?? rows.length);
}

export function apiMiddleware(req, res, next) {
  if (!req.url?.startsWith("/api/")) return next();
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (o) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
    try {
      const db = load();
      const token = (req.headers.authorization ?? "").replace("Bearer ", "");
      const user = db.users.find((u) => u.id === db.sessions[token]) ?? null;
      const name = req.url.slice(5).split("?")[0], d = body ? JSON.parse(body) : {};
      if (name === "query") return send({ data: query(db, d, user) });
      if (!rpc[name]) return send({ error: "Unknown request" });
      const data = rpc[name](db, d, user, token) ?? null;
      save(db);
      send({ data });
    } catch (e) { send({ error: e.message }); }
  });
}
