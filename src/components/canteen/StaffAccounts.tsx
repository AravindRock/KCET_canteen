import { useEffect, useState } from "react";
import { addStaffFn, listStaffFn, removeStaffFn, updateStaffFn } from "@/lib/canteen.functions";

type Staff = { id: string; name: string; role: string };

export function StaffAccounts({ pin }: { pin: string }) {
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [name, setName] = useState("");
  const [newPin, setNewPin] = useState("");
  const [msg, setMsg] = useState("");
  const refresh = () => listStaffFn({ data: { pin } }).then(setStaff, () => setStaff(null));
  useEffect(() => { void refresh(); }, [pin]);
  if (!staff) return <p className="text-sm text-muted-foreground">Only the master PIN can manage staff accounts.</p>;
  const run = async (p: Promise<unknown>) => { try { await p; setMsg(""); await refresh(); } catch (e) { setMsg((e as Error).message); } };
  const field = "h-10 rounded-xl border border-input bg-background px-3 text-sm";
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="font-display text-lg font-extrabold">Staff accounts</h3>
      {staff.map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 text-sm">
          <span className="font-semibold">{s.name} <span className="text-xs text-muted-foreground">({s.role})</span></span>
          <span className="flex gap-3 text-xs font-bold">
            <button type="button" onClick={() => { const v = window.prompt("New PIN for " + s.name); if (v) void run(updateStaffFn({ data: { pin, id: s.id, newPin: v } })); }}>Change PIN</button>
            {s.role !== "manager" && <button type="button" className="text-destructive" onClick={() => window.confirm("Remove " + s.name + "?") && void run(removeStaffFn({ data: { pin, id: s.id } }))}>Remove</button>}
          </span>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <input className={field} placeholder="Staff name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={field} placeholder="Personal PIN" value={newPin} onChange={(e) => setNewPin(e.target.value)} />
        <button type="button" className="rounded-xl bg-brand-orange px-4 text-sm font-bold text-brand-orange-foreground" onClick={() => void run(addStaffFn({ data: { pin, name, newPin } }).then(() => { setName(""); setNewPin(""); }))}>Add staff</button>
      </div>
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
    </section>
  );
}
