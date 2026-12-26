import { useEffect, useState } from "react";
import { OutletTabs } from "@/components/canteen/OutletTabs";
import { KioskExit } from "@/components/canteen/KioskExit";
import { StaffGate } from "@/components/canteen/StaffGate";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame, CheckCircle2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/local-db";
import { CampusHero } from "@/components/canteen/CampusHero";
import { QrTicketModal } from "@/components/canteen/QrTicketModal";
import { CartDrawer } from "@/components/canteen/CartDrawer";
import { Button } from "@/components/ui/button";
import { MenuItemImage } from "@/components/canteen/MenuItemImage";
import {
  CATEGORIES_BY_OUTLET,
  type MenuCategory,
  type Outlet,
  CATEGORY_META,
  formatRupees,
  filterAndSortMenuItems,
  type SnacksSortMode,
  type CanteenCategory,
  type CanteenOrder,
  type LiveBoardEntry,
  type MenuItem,
} from "@/lib/canteen";
import { cancelKioskOrderFn, placeKioskOrderFn } from "@/lib/canteen.functions";
import { resolveMenuItemImages } from "@/lib/menu-images";

export const Route = createFileRoute("/kiosk")({
  head: () => ({
    meta: [
      { title: "KCET Canteen Kiosk & Live Takeaway Display" },
      {
        name: "description",
        content:
          "Touch-friendly self-order canteen kiosk and live takeaway order board for Kamaraj College of Engineering and Technology, Virudhunagar.",
      },
      { property: "og:title", content: "KCET Canteen Kiosk & Live Takeaway Display" },
      {
        property: "og:description",
        content: "Tap to quick-order without login and watch live Preparing & Ready pickup tokens.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <StaffGate>
      <CanteenKioskPage />
    </StaffGate>
  ),
});

function CanteenKioskPage() {
  // Block the browser back button: leaving the kiosk goes through the staff PIN.
  useEffect(() => {
    history.pushState(null, "", location.href);
    const stay = () => history.pushState(null, "", location.href);
    window.addEventListener("popstate", stay);
    return () => window.removeEventListener("popstate", stay);
  }, []);
  const queryClient = useQueryClient();
  const placeKioskOrder = useServerFn(placeKioskOrderFn);
  const cancelKioskOrder = useServerFn(cancelKioskOrderFn);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [snacksSort, setSnacksSort] = useState<SnacksSortMode>("default");

  const [outlet, setOutlet] = useState<Outlet>("canteen");
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory | "All">("All");
  const [activeTicket, setActiveTicket] = useState<CanteenOrder | null>(null);

  const { data: menuItems = [] } = useQuery({
    queryKey: ["kiosk-menu"],
    queryFn: async () => {
      const { data, error } = await db
        .from("canteen_menu_items")
        .select("*")
        .eq("is_active", true)
        .order("category")
        .order("created_at");
      if (error) throw new Error(error.message);
      return resolveMenuItemImages((data ?? []) as unknown as MenuItem[]);
    },
  });

  const { data: boardEntries = [] } = useQuery({
    queryKey: ["kiosk-live-board"],
    queryFn: async () => {
      const { data, error } = await db
        .from("canteen_live_board")
        .select("order_id, token_number, status, item_count, created_at, updated_at")
        .in("status", ["PAID", "READY"])
        .order("updated_at", { ascending: false })
        .limit(40);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as LiveBoardEntry[];
    },
  });

  useEffect(() => {
    const channel = db
      .channel(`kiosk-realtime-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_live_board" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["kiosk-live-board"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_menu_items" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["kiosk-menu"] });
      })
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [queryClient]);

  const outletMenu = menuItems.filter((m) => (m.outlet ?? "canteen") === outlet);
  const filteredMenu =
    selectedCategory === "All"
      ? outletMenu
      : filterAndSortMenuItems(outletMenu, selectedCategory, snacksSort);

  const preparingOrders = boardEntries.filter((e) => e.status === "PAID");
  const readyOrders = boardEntries.filter((e) => e.status === "READY");

  const cartEntries = Object.entries(cart).flatMap(([id, quantity]) => {
    const item = menuItems.find((entry) => entry.id === id);
    return item && item.stock > 0 && quantity > 0
      ? [{ item, quantity: Math.min(quantity, item.stock) }]
      : [];
  });
  const incrementItem = (item: MenuItem) => setCart((current) => ({
    ...current, [item.id]: Math.min((current[item.id] ?? 0) + 1, item.stock, 20),
  }));
  const removeItem = (id: string) => setCart((current) => {
    const next = { ...current }; delete next[id]; return next;
  });
  const decrementItem = (id: string) => setCart((current) => {
    const next = { ...current };
    if ((next[id] ?? 0) <= 1) delete next[id];
    else next[id] = (next[id] ?? 0) - 1;
    return next;
  });
  const refreshKiosk = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["kiosk-menu"] }),
    queryClient.invalidateQueries({ queryKey: ["kiosk-live-board"] }),
  ]);
  const completePayment = async () => {
    if (paying || cartEntries.length === 0) return;
    setPaying(true);
    try {
      const order = await placeKioskOrder({ data: { items: cartEntries.map(({ item, quantity }) => ({ menu_item_id: item.id, quantity })) } });
      setCart({}); setCartOpen(false); setActiveTicket(order);
      toast.success(`Your token is ${order.token_number}`);
      await refreshKiosk();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed");
      await refreshKiosk();
    } finally { setPaying(false); }
  };
  const cancelOrder = async (order: CanteenOrder) => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const cancelled = await cancelKioskOrder({ data: { token: order.token_number, secret: order.qr_secret } });
      setActiveTicket(cancelled);
      toast.success("Order Cancelled & Stock Restored");
      await refreshKiosk();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel order");
    } finally { setCancelling(false); }
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <CampusHero activePortal="kiosk" compact locked />
      <KioskExit />

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-foreground">
                Self-Order Kiosk
              </h2>
            </div>
          </div>

          <OutletTabs outlet={outlet} onChange={(o) => { setOutlet(o); setSelectedCategory("All"); setSnacksSort("default"); }} />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                selectedCategory === "All"
                  ? "bg-brand-purple text-brand-purple-foreground"
                  : "border border-border bg-card text-foreground"
              }`}
            >
              All Items
            </button>
            {CATEGORIES_BY_OUTLET[outlet].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => { setSelectedCategory(cat); if (cat !== "Snacks") setSnacksSort("default"); }}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                  selectedCategory === cat
                    ? "bg-brand-orange text-brand-orange-foreground"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].shortLabel}
              </button>
            ))}
          </div>

          {selectedCategory === "Snacks" && (
            <div className="flex flex-wrap gap-2" aria-label="Snacks price sorting">
              {([ ["default", "Default"], ["price_asc", "Low to High"], ["price_desc", "High to Low"] ] as const).map(([value, label]) => (
                <Button key={value} size="sm" variant={snacksSort === value ? "secondary" : "outline"} onClick={() => setSnacksSort(value)}>{label}</Button>
              ))}
            </div>
          )}
          {filteredMenu.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-foreground">
                Today&apos;s menu has not been uploaded yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredMenu.map((item) => {
                const soldOut = item.stock <= 0;
                const quantity = cart[item.id] ?? 0;
                return (
                  <article
                    key={item.id}
                    className={`flex flex-col items-center justify-between rounded-2xl border-2 p-4 text-center transition-all ${
                      soldOut
                        ? "cursor-not-allowed border-border bg-muted/60 opacity-55"
                        : "border-border bg-card shadow-xs hover:border-brand-orange hover:shadow-md active:scale-[0.98]"
                    }`}
                  >
                    <MenuItemImage
                      imageUrl={item.image_url}
                      name={item.name}
                      className="aspect-square w-full rounded-xl"
                    />
                    <span className="mt-2 font-display text-base leading-snug font-extrabold text-foreground">
                      {item.name}
                    </span>
                    <div className="mt-3 flex w-full items-center justify-between border-t border-border pt-2">
                      <span className="font-display text-lg font-extrabold text-brand-orange">
                        {formatRupees(item.price)}
                      </span>
                      <span
                        className={`font-mono text-xs font-bold ${
                          soldOut ? "text-destructive" : "text-status-veg"
                        }`}
                      >
                        {soldOut ? "SOLD OUT" : `${item.stock} left`}
                      </span>
                    </div>
                    <div className="mt-3 flex min-h-9 items-center justify-center gap-2">
                      {quantity === 0 ? (
                        <Button size="sm" disabled={soldOut} onClick={() => incrementItem(item)} aria-label={`Add ${item.name}`}><Plus className="h-4 w-4" /> Add</Button>
                      ) : (
                        <>
                          <Button size="icon" variant="outline" aria-label={`Decrease ${item.name}`} onClick={() => decrementItem(item.id)}><Minus className="h-4 w-4" /></Button>
                          <span className="w-6 font-mono font-bold">{quantity}</span>
                          <Button size="icon" variant="outline" disabled={quantity >= Math.min(item.stock, 20)} aria-label={`Increase ${item.name}`} onClick={() => incrementItem(item)}><Plus className="h-4 w-4" /></Button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-3xl border border-kiosk-border bg-kiosk-bg p-5 text-kiosk-foreground shadow-2xl lg:col-span-5">
          <div className="flex items-center justify-between border-b border-kiosk-border pb-4">
            <div>
              <p className="font-mono text-xs tracking-widest text-brand-orange uppercase">
                LIVE SYNC · REALTIME TV
              </p>
              <h2 className="font-display text-2xl font-extrabold">Live Takeaway Order Board</h2>
            </div>
            <span className="h-3 w-3 animate-pulse rounded-full bg-status-ready" />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-kiosk-border bg-kiosk-panel p-4">
              <div className="flex items-center gap-2 border-b border-kiosk-border pb-3">
                <Flame className="h-5 w-5 text-status-preparing" />
                <h3 className="font-display text-sm font-extrabold tracking-wider text-status-preparing uppercase">
                  PREPARING
                </h3>
              </div>
              <div className="mt-3 space-y-2.5">
                {preparingOrders.length === 0 ? (
                  <p className="py-6 text-center text-xs text-kiosk-muted">No orders in kitchen</p>
                ) : (
                  preparingOrders.map((entry) => (
                    <div
                      key={entry.order_id}
                      className="rounded-xl border border-status-preparing/40 bg-kiosk-bg px-3 py-2.5 text-center"
                    >
                      <p className="font-mono text-xl font-bold text-status-preparing">
                        {entry.token_number}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-status-ready/40 bg-kiosk-panel p-4">
              <div className="flex items-center gap-2 border-b border-kiosk-border pb-3">
                <CheckCircle2 className="h-5 w-5 text-status-ready" />
                <h3 className="font-display text-sm font-extrabold tracking-wider text-status-ready uppercase">
                  READY FOR PICKUP
                </h3>
              </div>
              <div className="mt-3 space-y-2.5">
                {readyOrders.length === 0 ? (
                  <p className="py-6 text-center text-xs text-kiosk-muted">Waiting for orders</p>
                ) : (
                  readyOrders.map((entry) => (
                    <div
                      key={entry.order_id}
                      className="rounded-xl bg-status-ready px-3 py-2.5 text-center text-brand-orange-foreground shadow-md"
                    >
                      <p className="font-mono text-xl font-bold">{entry.token_number}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>
      </main>

      <CartDrawer entries={cartEntries} open={cartOpen} onOpenChange={setCartOpen}
        onIncrement={incrementItem} onDecrement={decrementItem} onRemove={removeItem}
        onClear={() => { setCart({}); setCartOpen(false); }} onCompleteUpi={() => void completePayment()}
        paying={paying} isSignedIn kiosk />
      <QrTicketModal
        order={activeTicket}
        onCancel={cancelOrder}
        cancelling={cancelling}
        open={Boolean(activeTicket)}
        onOpenChange={(open) => {
          if (!open) setActiveTicket(null);
        }}
      />
    </div>
  );
}
