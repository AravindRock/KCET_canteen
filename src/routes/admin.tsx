import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Lock,
  PlusCircle,
  QrCode,
  RefreshCw,
  Star,
  UtensilsCrossed,
  FileSpreadsheet,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/local-db";
import { CampusHero } from "@/components/canteen/CampusHero";
import { SalesReport } from "@/components/canteen/SalesReport";
import { StaffAccounts } from "@/components/canteen/StaffAccounts";
import { StaffBar } from "@/components/canteen/StaffBar";
import { AdminQrScanner } from "@/components/canteen/AdminQrScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupees, isActiveOrderStatus, isOrderHistoryStatus, type MenuCategory, CATEGORIES_BY_OUTLET } from "@/lib/canteen";
import {
  addMenuItemFn,
  removeMenuItemFn,
  setItemActiveFn,
  setDailyQuantityFn,
  getAdminDashboardFn,
  uploadMenuImageFn,
  markOrderReadyFn,
  markOrderCollectedFn,
  scanAndCollectOrderFn,
  updateMenuStockFn,
  verifyAdminPinFn,
} from "@/lib/canteen.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "KCET Canteen Management & Supplier Portal" },
      {
        name: "description",
        content:
          "Daily menu uploader, live stock management, anti-fraud QR scanner, and order queue for KCET Canteen staff.",
      },
      { property: "og:title", content: "KCET Canteen Management & Supplier Portal" },
      {
        property: "og:description",
        content:
          "Manage daily menu stock, mark orders ready for pickup, and scan student QR passes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPortalPage,
});

function AdminPortalPage() {
  const queryClient = useQueryClient();
  const verifyPin = useServerFn(verifyAdminPinFn);
  const getDashboard = useServerFn(getAdminDashboardFn);
  const uploadMenuImage = useServerFn(uploadMenuImageFn);
  const addMenuItem = useServerFn(addMenuItemFn);
  const updateStock = useServerFn(updateMenuStockFn);
  const markReady = useServerFn(markOrderReadyFn);
  const markCollected = useServerFn(markOrderCollectedFn);
  const scanCollect = useServerFn(scanAndCollectOrderFn);
  const [newOutlet, setNewOutlet] = useState<"canteen" | "smart">("canteen");
  const [newKeywords, setNewKeywords] = useState("");

  const [pinInput, setPinInput] = useState("");
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [tab, setTab] = useState<"queue" | "history" | "scanner" | "menu" | "feedback" | "reports" | "staff">("queue");
  const [menuOpen, setMenuOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<MenuCategory>("Lunch");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("50");
  const [newImage, setNewImage] = useState<File | null>(null);
  const [newImagePreview, setNewImagePreview] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [newVeg, setNewVeg] = useState(true);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      if (newImagePreview) URL.revokeObjectURL(newImagePreview);
    };
  }, [newImagePreview]);

  const {
    data: dashboard,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["admin-dashboard", unlockedPin],
    enabled: Boolean(unlockedPin),
    queryFn: async () => {
      if (!unlockedPin) throw new Error("Locked");
      return getDashboard({ data: { pin: unlockedPin } });
    },
  });

  useEffect(() => {
    if (!unlockedPin) return;
    const channel = db.channel(`admin-orders-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_live_board" }, () => { void refetch(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_menu_items" }, () => { void refetch(); })
      .subscribe();
    return () => { void db.removeChannel(channel); };
  }, [unlockedPin, refetch]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinBusy(true);
    try {
      await verifyPin({ data: { pin: pinInput } });
      setUnlockedPin(pinInput.trim());
      setPinInput("");
      toast.success("Management Portal unlocked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Wrong PIN");
    } finally {
      setPinBusy(false);
    }
  };

  const handleImageSelect = (file: File | null) => {
    if (file && (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)) {
      toast.error("Choose an image smaller than 5 MB");
      if (imageInputRef.current) imageInputRef.current.value = "";
      return;
    }
    setNewImage(file);
    setNewImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedPin) return;
    const price = Number(newPrice);
    const stock = Number(newStock);
    if (
      !newName.trim() ||
      !Number.isInteger(price) ||
      price <= 0 ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      toast.error("Enter a valid dish name, positive price, and stock quantity");
      return;
    }
    if (!newImage) {
      toast.error("Choose a food photo to upload");
      return;
    }

    setAddingItem(true);
    try {
      const uploadData = new FormData();
      uploadData.append("pin", unlockedPin);
      uploadData.append("image", newImage);
      const { path } = await uploadMenuImage({ data: uploadData });

      await addMenuItem({
        data: {
          pin: unlockedPin,
          name: newName.trim(),
          category: newCategory,
          outlet: newOutlet,
          keywords: newKeywords.trim(),
          price,
          stock,
          image_url: path,
          is_veg: newVeg,
        },
      });
      toast.success(`Added ${newName.trim()} to ${newCategory}`);
      setNewName("");
      setNewPrice("");
      setNewImage(null);
      setNewImagePreview(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      await Promise.all([
        refetch(),
        queryClient.invalidateQueries({ queryKey: ["canteen-menu"] }),
        queryClient.invalidateQueries({ queryKey: ["kiosk-menu"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add dish");
    } finally {
      setAddingItem(false);
    }
  };

  const handleSaveStock = async (id: string, stock: number) => {
    if (!unlockedPin || !Number.isInteger(stock) || stock < 0) {
      toast.error("Stock must be 0 or greater");
      return;
    }
    try {
      await updateStock({ data: { pin: unlockedPin, id, stock } });
      toast.success("Live stock updated");
      await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["canteen-menu"] })]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update stock");
    }
  };

  const handleMarkReady = async (orderId: string, token: string) => {
    if (!unlockedPin) return;
    try {
      await markReady({ data: { pin: unlockedPin, orderId } });
      toast.success(`${token} is now READY FOR PICKUP on Kiosk TV!`);
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order");
    }
  };

  const handleMarkCollected = async (orderId: string, token: string) => {
    if (!unlockedPin) return;
    try {
      await markCollected({ data: { pin: unlockedPin, orderId } });
      toast.success(`${token} collected`);
      await refetch();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not collect order"); }
  };
  const queueOrders = (dashboard?.orders ?? []).filter((order) =>
    tab === "history" ? isOrderHistoryStatus(order.status) : isActiveOrderStatus(order.status));

  const avgRating =
    dashboard && dashboard.feedback.length > 0
      ? (
          dashboard.feedback.reduce((sum, f) => sum + f.rating, 0) / dashboard.feedback.length
        ).toFixed(1)
      : null;

  return (
    <div className="min-h-screen bg-background pb-40">
      <CampusHero activePortal="admin" compact />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!unlockedPin ? (
          <div className="mx-auto mt-8 max-w-sm rounded-2xl border border-border bg-card p-6 shadow-md">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-purple text-brand-purple-foreground">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold">Management PIN</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the KCET Canteen staff PIN to manage menu stock, orders, and QR pickup.
            </p>
            <form onSubmit={handleUnlock} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-pin">Staff PIN</Label>
                <Input
                  id="admin-pin"
                  type="password"
                  placeholder="Enter staff PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="font-mono tracking-widest uppercase"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={pinBusy}
                className="w-full bg-brand-purple font-bold text-brand-purple-foreground hover:bg-brand-purple/90"
              >
                {pinBusy ? "Verifying..." : "Unlock Management Portal"}
              </Button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative">
                <Button type="button" variant="outline" className="rounded-xl font-bold" onClick={() => setMenuOpen(!menuOpen)}>
                  ☰ {({ queue: "Active Order Queue", history: "History", scanner: "QR Scanner", menu: "Daily Menu & Stock", feedback: "Student Feedback", reports: "Sales & Export", staff: "Staff accounts" } as Record<string, string>)[tab]}
                </Button>
                <div className={`${menuOpen ? "flex" : "hidden"} absolute left-0 z-20 mt-2 w-72 flex-col gap-1 rounded-2xl border border-border bg-card p-2 shadow-lg`}>
                {(
                  [
                    { id: "queue", label: "Active Order Queue", icon: CheckCircle2 },
                    { id: "history", label: "Completed & Cancelled History", icon: CheckCircle2 },
                    { id: "scanner", label: "QR Scanner", icon: QrCode },
                    { id: "menu", label: "Daily Menu & Stock", icon: UtensilsCrossed },
                    { id: "feedback", label: "Student Feedback", icon: Star },
                    { id: "reports", label: "Sales & Export (master PIN)", icon: FileSpreadsheet },
                    { id: "staff", label: "Staff accounts (master PIN)", icon: Users },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <Button
                    key={id}
                    type="button"
                    variant={tab === id ? "default" : "outline"}
                    onClick={() => { setTab(id); setMenuOpen(false); }}
                    className="justify-start rounded-xl font-bold"
                  >
                    <Icon className="mr-1.5 h-4 w-4" />
                    {label}
                  </Button>
                ))}
              </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                <RefreshCw className={`mr-1.5 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>

            {(tab === "queue" || tab === "history") && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {queueOrders.length === 0 ? (
                  <div className="col-span-full rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                    {tab === "history" ? "No completed or cancelled orders yet." : "No active orders."}
                  </div>
                ) : (
                  queueOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xl font-bold">{order.token_number}</span>{order.handled_by && <span className="ml-2 text-xs text-muted-foreground">by {order.handled_by}</span>}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              order.status === "READY"
                                ? "bg-status-ready text-brand-orange-foreground"
                                : order.status === "COLLECTED"
                                  ? "bg-muted text-muted-foreground"
                                  : "bg-status-preparing text-foreground"
                            }`}
                          >
                            {order.status}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {order.roll_number} · {order.source.toUpperCase()}
                        </p>
                        <ul className="mt-3 space-y-1 text-sm">
                          {order.items.map((item) => (
                            <li key={item.menu_item_id} className="flex justify-between">
                              <span>
                                {item.name} × {item.quantity}
                              </span>
                              <span>{formatRupees(item.price * item.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                        <span className="font-display text-lg font-extrabold">
                          {formatRupees(order.total_amount)}
                        </span>
                        <div className="flex flex-wrap justify-end gap-2">
                        {order.status === "PAID" && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleMarkReady(order.id, order.token_number)}
                            className="bg-status-ready font-bold text-brand-orange-foreground hover:bg-status-ready/90"
                          >
                            Mark Ready
                          </Button>
                        )}
                        {isActiveOrderStatus(order.status) && (
                          <Button size="sm" variant="outline" onClick={() => void handleMarkCollected(order.id, order.token_number)}>Mark Collected</Button>
                        )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "scanner" && (
              <AdminQrScanner
                onVerify={async (rawInput) => {
                  const res = await scanCollect({ data: { pin: unlockedPin, rawInput } });
                  if (res.outcome === "collected") {
                    toast.success(res.message);
                    void refetch();
                  } else if (res.outcome === "already_collected") {
                    toast.error(res.message);
                  } else {
                    toast.warning(res.message);
                  }
                  return res;
                }}
              />
            )}

            {tab === "menu" && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleAddItem}
                  className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-4"
                >
                  <div className="flex items-center gap-2">
                    <PlusCircle className="h-5 w-5 text-brand-orange" />
                    <h3 className="font-display text-lg font-extrabold">Add Daily Menu Item</h3>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dish-outlet">Sold at</Label>
                    <select id="dish-outlet" value={newOutlet} onChange={(e) => { const o = e.target.value as "canteen" | "smart"; setNewOutlet(o); setNewCategory(CATEGORIES_BY_OUTLET[o][0]!); }} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                      <option value="canteen">KCET Canteen (refills daily)</option>
                      <option value="smart">KCET Smart Canteen (stock stays)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dish-keys">Brand or search words (optional)</Label>
                    <Input id="dish-keys" value={newKeywords} onChange={(e) => setNewKeywords(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dish-cat">Category</Label>
                    <select
                      id="dish-cat"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as MenuCategory)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {CATEGORIES_BY_OUTLET[newOutlet].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dish-name">Dish Name</Label>
                    <Input
                      id="dish-name"
                      placeholder="e.g., Paneer Roll"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="dish-price">Price (₹)</Label>
                      <Input
                        id="dish-price"
                        type="number"
                        min={1}
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dish-stock">Stock Qty</Label>
                      <Input
                        id="dish-stock"
                        type="number"
                        min={0}
                        value={newStock}
                        onChange={(e) => setNewStock(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dish-image">Food Photo</Label>
                    {newImagePreview && (
                      <img
                        src={newImagePreview}
                        alt="Selected food preview"
                        className="h-36 w-full rounded-xl border border-border object-cover"
                      />
                    )}
                    <Input
                      ref={imageInputRef}
                      id="dish-image"
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)}
                      disabled={addingItem}
                      required
                    />
                    <p className="text-xs text-muted-foreground">Upload an image up to 5 MB.</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={newVeg}
                      onChange={(e) => setNewVeg(e.target.checked)}
                    />
                    Vegetarian
                  </label>
                  <Button type="submit" className="w-full font-bold" disabled={addingItem}>
                    {addingItem ? "Uploading..." : "Add to Today's Menu"}
                  </Button>
                </form>

                <div className="space-y-3 lg:col-span-8">
                  <h3 className="font-display text-lg font-extrabold">Live Stock Control</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(dashboard?.menu ?? []).map((item) => {
                      const draft = stockDrafts[item.id] ?? String(item.stock);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-foreground">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.category} · {formatRupees(item.price)} · {item.outlet === "smart" ? "KCET Smart Canteen" : "KCET Canteen"}
                            </p>
                            <div className="flex flex-wrap gap-x-3 text-xs font-bold">
                              <button type="button" onClick={async () => { await setItemActiveFn({ data: { pin: unlockedPin, id: item.id, active: !item.is_active } }); void refetch(); }}>{item.is_active ? "Mark not available" : "Mark available (hidden now)"}</button>
                              {item.outlet === "canteen" && <button type="button" onClick={async () => { const v = window.prompt("Quantity per day", String(item.daily_stock ?? item.stock)); if (v === null) return; await setDailyQuantityFn({ data: { pin: unlockedPin, id: item.id, qty: Number(v) } }); void refetch(); }}>Per day: {item.daily_stock ?? item.stock}</button>}
                              <button type="button" className="text-destructive" onClick={async () => { if (!window.confirm(`Remove ${item.name}?`)) return; await removeMenuItemFn({ data: { pin: unlockedPin, id: item.id } }); void refetch(); }}>Remove item</button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={0}
                              value={draft}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              className="h-9 w-20 font-mono text-center"
                              aria-label={`Stock for ${item.name}`}
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void handleSaveStock(item.id, Number(draft))}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === "reports" && <SalesReport />}
            {tab === "staff" && unlockedPin && <StaffAccounts pin={unlockedPin} />}
            {tab === "feedback" && (
              <div className="space-y-4">
                {avgRating && (
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5">
                    <Star className="h-5 w-5 fill-brand-orange text-brand-orange" />
                    <span className="font-display text-lg font-extrabold">{avgRating} / 5</span>
                    <span className="text-sm text-muted-foreground">
                      ({dashboard?.feedback.length} student reviews)
                    </span>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(dashboard?.feedback ?? []).length === 0 ? (
                    <div className="col-span-full rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                      No student feedback yet.
                    </div>
                  ) : (
                    (dashboard?.feedback ?? []).map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm font-bold text-foreground">
                            {fb.roll_number}
                          </span>
                          <span className="font-mono text-xs font-bold text-brand-orange">
                            {"★".repeat(fb.rating)}
                            {"☆".repeat(5 - fb.rating)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-foreground">{fb.comment}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {fb.order_token ? `${fb.order_token} · ` : ""}
                          {new Date(fb.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {unlockedPin && dashboard && <StaffBar onScan={() => { setTab("scanner"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
      </main>
    </div>
  );
}
