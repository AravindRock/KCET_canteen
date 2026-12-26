import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { verifyAdminPinFn } from "@/lib/canteen.functions";

// Held in memory only: a reload, or leaving the kiosk, asks for the PIN again.
export const staffSession = { unlocked: false };

export function StaffGate({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(() => staffSession.unlocked);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { staffSession.unlocked = false; }, []);
  if (ok) return <>{children}</>;

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    try { await verifyAdminPinFn({ data: { pin: pin.trim() } }); setOk(true); }
    catch { setError("Incorrect PIN"); setPin(""); }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <form onSubmit={unlock} className="w-full max-w-sm space-y-3 rounded-2xl border border-border bg-card p-5">
        <h1 className="text-lg font-bold">Management code required</h1>
        <input type="password" inputMode="numeric" aria-label="Management code" placeholder="Enter staff PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="h-11 w-full rounded-xl border border-input bg-background px-3" />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <button type="submit" className="w-full rounded-xl bg-brand-orange py-3 font-bold text-brand-orange-foreground">Open kiosk</button>
        <Link to="/" className="block text-center text-sm text-muted-foreground">Back to menu</Link>
      </form>
    </main>
  );
}
