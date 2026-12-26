import { useEffect, useMemo, useState } from "react";
import { OutletTabs } from "@/components/canteen/OutletTabs";
import { byPopularity, matches } from "@/lib/browse";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Minus,
  Plus,
  ReceiptText,
  Star,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/local-db";
import { CampusHero } from "@/components/canteen/CampusHero";
import { StudentAuthPanel } from "@/components/canteen/StudentAuthPanel";
import { AppExtras } from "@/components/canteen/AppExtras";
import { CartDrawer } from "@/components/canteen/CartDrawer";
import { QrTicketModal } from "@/components/canteen/QrTicketModal";
import { MenuItemImage } from "@/components/canteen/MenuItemImage";
import {
  StudentFeedbackSection,
  StudentOrdersList,
} from "@/components/canteen/StudentOrdersAndFeedback";
import { Button } from "@/components/ui/button";
import {
  CANTEEN_CATEGORIES,
  emailToRollNo,
  filterAndSortMenuItems,
  formatRupees,
  shouldShowPriceSort,
  type MenuCategory,
  type Outlet,
  type CanteenFeedback,
  type CanteenOrder,
  type MenuItem,
  type SnacksSortMode,
} from "@/lib/canteen";
import { cancelStudentOrderFn, placeStudentOrderFn } from "@/lib/canteen.functions";
import { resolveMenuItemImages } from "@/lib/menu-images";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KCET Canteen — Student Ordering App" },
      {
        name: "description",
        content:
          "Order Morning, Breakfast, Lunch and Snacks items from KCET Canteen, Kamaraj College of Engineering and Technology, Virudhunagar.",
      },
      { property: "og:title", content: "KCET Canteen — Student Ordering App" },
      {
        property: "og:description",
        content: "Order campus meals with live stock counters and instant QR pickup passes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudentCanteenPage,
});

function StudentCanteenPage() {
  const queryClient = useQueryClient();
  const placeStudentOrder = useServerFn(placeStudentOrderFn);
  const cancelStudentOrder = useServerFn(cancelStudentOrderFn);
  const [cancellingToken, setCancellingToken] = useState<string | null>(null);

  const [sessionUser, setSessionUser] = useState<{ id: string; email: string | null } | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [activeView, setActiveView] = useState<"menu" | "orders" | "feedback">("menu");
  const [activeCategory, setActiveCategory] = useState<MenuCategory | "All">("All");
  const [outlet, setOutlet] = useState<Outlet>("canteen");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [snacksSort, setSnacksSort] = useState<SnacksSortMode>("default");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [paying, setPaying] = useState(false);
  const [activeTicket, setActiveTicket] = useState<CanteenOrder | null>(null);

  useEffect(() => {
    db.auth.getUser().then(({ data }) => {
      setSessionUser(data.user ? { id: data.user.id, email: data.user.email ?? null } : null);
      setAuthLoaded(true);
    });
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, session) => {
      setSessionUser(
        session?.user ? { id: session.user.id, email: session.user.email ?? null } : null,
      );
      setAuthLoaded(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const rollNumber = sessionUser ? emailToRollNo(sessionUser.email) : null;

  const { data: menuItems = [] } = useQuery({
    queryKey: ["canteen-menu"],
    queryFn: async () => {
      const { data, error } = await db
        .from("canteen_menu_items")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return resolveMenuItemImages((data ?? []) as unknown as MenuItem[]);
    },
  });

  const { data: myOrders = [], refetch: refetchOrders } = useQuery({
    queryKey: ["student-orders", sessionUser?.id],
    enabled: Boolean(sessionUser?.id),
    queryFn: async () => {
      const { data, error } = await db
        .from("canteen_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as CanteenOrder[];
    },
  });

  const { data: myFeedback = [], refetch: refetchFeedback } = useQuery({
    queryKey: ["student-feedback", sessionUser?.id],
    enabled: Boolean(sessionUser?.id),
    queryFn: async () => {
      const { data, error } = await db
        .from("canteen_feedback")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as CanteenFeedback[];
    },
  });

  useEffect(() => {
    const channel = db
      .channel(`student-menu-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_menu_items" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["canteen-menu"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "canteen_orders" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["student-orders"] });
      })
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [queryClient]);

  const visibleItems = useMemo(() => {
    const found = (query.trim() ? menuItems : menuItems.filter((m) => (m.outlet ?? "canteen") === outlet)).filter((m) => matches(m, query));
    // Searching looks across every category and both canteens.
    if (query.trim() || activeCategory === "All") return byPopularity(found);
    return filterAndSortMenuItems(found, activeCategory, snacksSort);
  }, [menuItems, activeCategory, snacksSort, query, outlet]);

  const cartEntries = useMemo(() => {
    const byId = new Map(menuItems.map((m) => [m.id, m]));
    return Object.entries(cart)
      .map(([id, quantity]) => {
        const item = byId.get(id);
        return item && quantity > 0 ? { item, quantity: Math.min(quantity, item.stock) } : null;
      })
      .filter((e): e is { item: MenuItem; quantity: number } => e !== null && e.quantity > 0);
  }, [cart, menuItems]);

  const incrementItem = (item: MenuItem) => {
    if (item.stock <= 0) return;
    if (!sessionUser) {
      setShowAuthModal(true);
      toast.info("Log in to start your order");
      return;
    }
    setCart((prev) => {
      const next = (prev[item.id] ?? 0) + 1;
      if (next > item.stock) {
        toast.info(`Only ${item.stock} left for ${item.name}`);
        return prev;
      }
      return { ...prev, [item.id]: next };
    });
  };

  const decrementItem = (itemId: string) => {
    setCart((prev) => {
      const cur = prev[itemId] ?? 0;
      if (cur <= 1) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: cur - 1 };
    });
  };

  const handleCompleteUpi = async () => {
    if (!sessionUser) {
      setCartOpen(false);
      setShowAuthModal(true);
      toast.info("Sign in with your Roll Number to complete UPI payment");
      return;
    }
    if (cartEntries.length === 0) return;
    setPaying(true);
    try {
      const order = await placeStudentOrder({
        data: {
          items: cartEntries.map(({ item, quantity }) => ({
            menu_item_id: item.id,
            quantity,
          })),
        },
      });
      setCart({});
      setCartOpen(false);
      setActiveTicket(order);
      toast.success(`UPI Paid! Your token is ${order.token_number}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["canteen-menu"] }),
        refetchOrders(),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment failed");
      void queryClient.invalidateQueries({ queryKey: ["canteen-menu"] });
    } finally {
      setPaying(false);
    }
  };

  const handleCancelOrder = async (order: CanteenOrder) => {
    if (cancellingToken) return;
    setCancellingToken(order.token_number);
    try {
      const cancelled = await cancelStudentOrder({ data: { token: order.token_number } });
      setActiveTicket((current) => current?.id === cancelled.id ? cancelled : current);
      toast.success("Order Cancelled & Stock Restored");
      await Promise.all([refetchOrders(), queryClient.invalidateQueries({ queryKey: ["canteen-menu"] })]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel order");
      await refetchOrders();
    } finally {
      setCancellingToken(null);
    }
  };

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await db.auth.signOut();
    setSessionUser(null);
    setActiveView("menu");
    toast.success("Signed out");
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <CampusHero activePortal="student" studentRoll={rollNumber} onSignOut={handleSignOut} />

      <main className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6">

        <div className="mb-4">
          <div className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-border bg-card p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
            <button
              type="button"
              onClick={() => setActiveView("menu")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
                activeView === "menu"
                  ? "bg-brand-orange text-brand-orange-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Utensils className="h-4 w-4" />
              Menu
            </button>
            <button
              type="button"
              onClick={() => setActiveView("orders")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
                activeView === "orders"
                  ? "bg-brand-purple text-brand-purple-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ReceiptText className="h-4 w-4" />
              My Orders {myOrders.length > 0 ? `(${myOrders.length})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setActiveView("feedback")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
                activeView === "feedback"
                  ? "bg-brand-purple text-brand-purple-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Star className="h-4 w-4" />
              Feedback
            </button>
          </div>

          {sessionUser && (
            <p className="text-sm font-medium text-muted-foreground">
              Signed in as <span className="font-mono font-bold text-foreground">{rollNumber}</span>
            </p>
          )}
        </div>

        {activeView === "menu" && (
          <section className="space-y-5">
            <OutletTabs outlet={outlet} onChange={(o) => { setOutlet(o); setActiveCategory("All"); setQuery(""); }} />

            <div className="flex items-center gap-2">
              <h2 className="mr-auto font-display text-lg font-extrabold">{query.trim() ? "Search results" : activeCategory === "All" ? "All items" : activeCategory}</h2>
              {searching && <input autoFocus type="search" aria-label="Search food" placeholder="Search food" value={query} onChange={(e) => setQuery(e.target.value)} className="h-10 w-40 rounded-xl border border-input bg-background px-3 text-sm sm:w-64" />}
              <button type="button" aria-label={searching ? "Close search" : "Search"} onClick={() => { setSearching(!searching); setQuery(""); }} className="h-10 w-10 rounded-xl border border-border bg-card">{searching ? "✕" : "🔍"}</button>
            </div>

            {activeCategory !== "All" && shouldShowPriceSort(activeCategory) && (
              <div
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-purple/20 bg-brand-purple/5 px-4 py-3"
                aria-label="Snacks price sorting"
              >
                <span className="text-xs font-bold tracking-wide text-brand-purple uppercase">
                  Sort Snacks by Price:
                </span>
                {(
                  [
                    { id: "default", label: "Default", icon: null },
                    { id: "price_asc", label: "Low to High", icon: ArrowUpNarrowWide },
                    { id: "price_desc", label: "High to Low", icon: ArrowDownWideNarrow },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <Button
                    key={id}
                    type="button"
                    size="sm"
                    variant={snacksSort === id ? "secondary" : "outline"}
                    onClick={() => setSnacksSort(id)}
                    className="rounded-full"
                  >
                    {Icon && <Icon className="mr-1 h-3.5 w-3.5" />}
                    {label}
                  </Button>
                ))}
              </div>
            )}

            {visibleItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                <Utensils className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-foreground">
                  Today&apos;s menu has not been uploaded yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-3">
                {visibleItems.map((item) => {
                  const soldOut = item.stock <= 0;
                  const inCart = cart[item.id] ?? 0;
                  return (
                    <article
                      key={item.id}
                      className={`relative overflow-hidden flex flex-col justify-between rounded-2xl border border-border bg-card p-2 sm:p-4 shadow-xs transition-shadow hover:shadow-md `}
                    >
                      {soldOut && <div className="pointer-events-none absolute inset-x-[-10%] top-1/3 z-10 -rotate-12 bg-destructive py-1 text-center font-extrabold tracking-widest text-white">SOLD OUT</div>}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                            <MenuItemImage
                              imageUrl={item.image_url}
                              name={item.name}
                              className="h-24 w-full shrink-0 rounded-xl sm:h-20 sm:w-20"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                                    item.is_veg ? "bg-status-veg" : "bg-status-nonveg"
                                  }`}
                                  title={item.is_veg ? "Veg" : "Non-Veg"}
                                />
                                {item.badge && (
                                  <span className="rounded-full bg-brand-purple/10 px-2 py-0.5 text-[11px] font-bold text-brand-purple">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <h2 className="mt-1 font-display text-sm font-extrabold text-foreground sm:text-lg">
                                {item.name}
                              </h2>
                              <p className={`w-fit rounded-full px-2 text-[11px] font-semibold ${item.outlet === "smart" ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"}`}>{item.outlet === "smart" ? "KCET Smart Canteen" : "KCET Canteen"}</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
                        <div>
                          <p className="font-display text-sm font-extrabold text-foreground sm:text-xl">
                            {formatRupees(item.price)}
                          </p>
                          <p
                            className={`font-mono text-xs font-bold ${
                              soldOut
                                ? "text-destructive"
                                : item.stock <= 10
                                  ? "text-brand-orange"
                                  : "text-status-veg"
                            }`}
                          >
                            {soldOut ? "SOLD OUT" : `${item.stock} left`}
                          </p>
                        </div>

                        {soldOut ? (
                          <Button type="button" size="sm" variant="outline" disabled>
                            SOLD OUT
                          </Button>
                        ) : inCart === 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => incrementItem(item)}
                            className="rounded-xl font-bold"
                          >
                            ADD +
                          </Button>
                        ) : (
                          <div className="flex items-center gap-1.5 rounded-xl bg-brand-orange p-1 text-brand-orange-foreground">
                            <button
                              type="button"
                              onClick={() => decrementItem(item.id)}
                              aria-label={`Remove one ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-kiosk-bg/15"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-6 text-center font-mono text-sm font-bold">
                              {inCart}
                            </span>
                            <button
                              type="button"
                              disabled={inCart >= item.stock}
                              onClick={() => incrementItem(item)}
                              aria-label={`Add one more ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-kiosk-bg/15 disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeView === "orders" &&
          (sessionUser ? (
            <StudentOrdersList orders={myOrders} onOpenTicket={setActiveTicket} onCancelOrder={handleCancelOrder} cancellingToken={cancellingToken} />
          ) : (
            <StudentAuthPanel />
          ))}

        {activeView === "feedback" &&
          (sessionUser && rollNumber ? (
            <StudentFeedbackSection
              userId={sessionUser.id}
              rollNumber={rollNumber}
              recentToken={myOrders[0]?.token_number}
              feedbackList={myFeedback}
              onSubmitted={() => void refetchFeedback()}
            />
          ) : (
            <StudentAuthPanel />
          ))}
      </main>
      <AppExtras outlet={outlet} category={activeCategory} onCategory={(c) => { setActiveCategory(c); setSnacksSort("default"); setActiveView("menu"); }} />

      <CartDrawer
        entries={cartEntries}
        open={cartOpen}
        onOpenChange={setCartOpen}
        onIncrement={incrementItem}
        onDecrement={decrementItem}
        onRemove={(id) => setCart((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        })}
        onClear={() => { setCart({}); setCartOpen(false); }}
        onCompleteUpi={handleCompleteUpi}
        paying={paying}
        isSignedIn={Boolean(sessionUser)}
      />

      <QrTicketModal
        order={myOrders.find((order) => order.id === activeTicket?.id) ?? activeTicket}
        onCancel={handleCancelOrder}
        cancelling={Boolean(cancellingToken)}
        open={Boolean(activeTicket)}
        onOpenChange={(open) => {
          if (!open) setActiveTicket(null);
        }}
      />

      {showAuthModal && !sessionUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-kiosk-bg/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-2">
            <StudentAuthPanel onAuthenticated={() => setShowAuthModal(false)} />
            <Button
              type="button"
              variant="ghost"
              className="w-full text-kiosk-foreground"
              onClick={() => setShowAuthModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
