import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { verifyAdminPinFn } from "@/lib/canteen.functions";

// The only way out of the kiosk: Settings > Staff access > PIN > Exit kiosk.
export function KioskExit() {
  const [open, setOpen] = useState(false);
  const [ok, setOk] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const check = async (e: FormEvent) => {
    e.preventDefault();
    try { await verifyAdminPinFn({ data: { pin: pin.trim() } }); setOk(true); setError(""); } catch { setError("Incorrect PIN"); setPin(""); }
  };
  return (
    <>
      <button type="button" aria-label="Settings" onClick={() => setOpen(true)} className="fixed bottom-3 left-3 z-40 h-9 w-9 rounded-full border border-border bg-card/70 text-sm opacity-40">⚙</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => { setOpen(false); setOk(false); setPin(""); }}>
          <div className="w-full max-w-sm space-y-3 rounded-t-3xl bg-card p-5 text-foreground sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-bold">Settings</h2>
            <p className="text-sm text-muted-foreground">Staff access</p>
            {ok ? (
              <button type="button" className="w-full rounded-xl bg-destructive py-3 font-bold text-white" onClick={() => void navigate({ to: "/" })}>Exit kiosk</button>
            ) : (
              <form onSubmit={check} className="space-y-2">
                <input type="password" inputMode="numeric" aria-label="Staff PIN" placeholder="Enter staff PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-background px-3" />
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <button type="submit" className="w-full rounded-xl bg-brand-orange py-3 font-bold text-brand-orange-foreground">Continue</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
