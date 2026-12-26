import { useEffect, useState } from "react";
import { CATEGORIES_BY_OUTLET, type MenuCategory, type Outlet } from "@/lib/canteen";
import { Link } from "@tanstack/react-router";

type InstallEvent = Event & { prompt: () => Promise<void> };
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export function AppExtras({ category, onCategory, outlet }: { category: MenuCategory | "All"; onCategory: (c: MenuCategory | "All") => void; outlet: Outlet }) {
  const [open, setOpen] = useState(false);
  const [staff, setStaff] = useState(false);
  const [dark, setDark] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const d = read("theme") === "dark";
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    const seen = read("install-seen");
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIos);
    if (isIos && !seen) setShowInstall(true);
    const onPrompt = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); if (!seen) setShowInstall(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const toggleDark = () => {
    setDark(!dark);
    document.documentElement.classList.toggle("dark", !dark);
    save("theme", dark ? "light" : "dark");
  };
  const dismiss = () => { setShowInstall(false); save("install-seen", "1"); };
  const row = "block w-full rounded-xl border border-border px-4 py-3 text-left font-semibold";

  return (
    <>
      <button type="button" aria-label="Menu" onClick={() => setOpen(true)}
        className="absolute left-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 rounded-full bg-card px-3 py-2 text-foreground shadow-md">☰</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={() => { setOpen(false); setStaff(false); }}>
          <div className="max-h-[85vh] w-full max-w-md space-y-2 overflow-y-auto rounded-t-3xl bg-card p-5 pb-8 text-foreground animate-in slide-in-from-bottom" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold">Menu</h2>
            {(["All", ...CATEGORIES_BY_OUTLET[outlet]] as const).map((c) => (
              <button key={c} type="button" className={`${row} ${c === category ? "bg-muted" : ""}`} onClick={() => { onCategory(c); setOpen(false); }}>{c === "All" ? "All items" : c}</button>
            ))}
            <p className="font-semibold">Settings</p>
            <button type="button" className={row} onClick={() => { setOpen(false); setShowInstall(true); }}>Install app</button>
            <button type="button" className={row} onClick={toggleDark}>Appearance: {dark ? "Dark" : "Light"}</button>
            <button type="button" className={row} onClick={() => setStaff(!staff)}>About</button>
            {staff && (
              <div className="space-y-2 text-sm">
                <p>KCET CANTEEN was developed to simplify campus food ordering, improve menu and stock visibility, reduce unnecessary queues, and provide a convenient way for students and staff to manage food orders and collection.</p>
                <p><b>Developed by:</b> Kamesuwaran A, Aravind S · Version 1.0.0</p>
                <p className="font-semibold">Staff Access</p>
                <Link to="/admin" className={row}>Staff and management login</Link>
              </div>
            )}
          </div>
        </div>
      )}
      {showInstall && (
        <div className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl animate-in slide-in-from-bottom">
          <p className="font-bold">Install KCET Smart Canteen</p>
          <p className="text-sm text-muted-foreground">{!window.isSecureContext ? "This address is not secure (http), so the app cannot be installed from it." : ios ? "In Safari, tap Share, then Add to Home Screen." : install ? "Open it from your home screen like an app." : "In your browser menu, choose Install app or Add to Home screen, if offered."}</p>
          <div className="mt-3 flex gap-4 font-semibold">
            {install && <button type="button" onClick={async () => { await install.prompt(); dismiss(); }}>Install</button>}
            <button type="button" className="text-muted-foreground" onClick={dismiss}>Not now</button>
          </div>
        </div>
      )}
    </>
  );
}
