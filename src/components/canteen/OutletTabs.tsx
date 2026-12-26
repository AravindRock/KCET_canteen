import type { Outlet } from "@/lib/canteen";

export function OutletTabs({ outlet, onChange }: { outlet: Outlet; onChange: (o: Outlet) => void }) {
  const tab = (id: Outlet, label: string, on: string) => (
    <button type="button" role="tab" aria-selected={outlet === id} onClick={() => onChange(id)}
      className={`flex-1 rounded-xl py-2.5 text-sm font-extrabold transition-all ${outlet === id ? on : "text-muted-foreground"}`}>
      {label}
    </button>
  );
  return (
    <div role="tablist" className="flex gap-1 rounded-2xl border border-border bg-card p-1">
      {tab("canteen", "KCET Canteen", "bg-brand-orange text-brand-orange-foreground shadow")}
      {tab("smart", "KCET Smart Canteen", "bg-orange-100 text-orange-700 shadow")}
    </div>
  );
}
