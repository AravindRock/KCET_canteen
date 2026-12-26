import { Link } from "@tanstack/react-router";
import { staffSession } from "./StaffGate";

export function StaffBar({ onScan }: { onScan: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-card p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] text-foreground">
      <button type="button" className="flex-1 rounded-xl bg-brand-orange py-3 font-bold text-brand-orange-foreground active:scale-95 transition-transform" onClick={onScan}>Scan QR</button>
      <Link to="/kiosk" className="rounded-xl border border-border px-4 py-3 text-sm font-semibold" onClick={() => { staffSession.unlocked = true; }}>Self Checkout Kiosk</Link>
    </div>
  );
}
