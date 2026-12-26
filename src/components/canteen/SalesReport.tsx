import { useState } from "react";
import { call } from "@/lib/local-db";

type Report = { summary: (string | number)[][]; rows: (string | number)[][] };
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function SalesReport() {
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  const [master, setMaster] = useState("");
  const [msg, setMsg] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const load = async () => {
    try { setReport(await call("salesReport", { pin: master.trim(), date })); setMsg(""); }
    catch (e) { setReport(null); setMsg(e instanceof Error ? e.message : "Failed"); }
  };
  const all = report ? [...report.summary, [], ...report.rows] : [];
  const excel = () => {
    const csv = all.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = `canteen-sales-${date}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const pdf = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<title>Sales ${date}</title><style>td{border:1px solid #999;padding:6px}table{border-collapse:collapse}</style><h2>KCET Smart Canteen sales, ${date}</h2><table>${all.map((r) => `<tr>${r.map((c) => `<td>${esc(String(c))}</td>`).join("")}</tr>`).join("")}</table>`);
    w.document.close();
    w.print();
  };
  const field = "h-10 rounded-xl border border-input bg-background px-3 text-sm";
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="font-display text-lg font-extrabold">Sales &amp; Export</h3>
      <p className="text-sm text-muted-foreground">Needs the master PIN.</p>
      <div className="flex flex-wrap gap-2">
        <input type="date" className={field} value={date} onChange={(e) => { setDate(e.target.value); setReport(null); }} aria-label="Sales date" />
        <input type="password" className={field} placeholder="Master PIN" value={master} onChange={(e) => setMaster(e.target.value)} />
        <button type="button" className="rounded-xl bg-brand-orange px-4 text-sm font-bold text-brand-orange-foreground" onClick={() => void load()}>Show report</button>
      </div>
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
      {report && (
        <>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {report.summary.map(([k, v]) => (<div key={k} className="rounded-xl bg-muted p-2"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-bold">{v}</dd></div>))}
          </dl>
          <div className="flex gap-2">
            <button type="button" className="rounded-xl border border-border px-4 py-2 text-sm font-bold" onClick={excel}>Download Excel</button>
            <button type="button" className="rounded-xl border border-border px-4 py-2 text-sm font-bold" onClick={pdf}>Download PDF</button>
          </div>
        </>
      )}
    </section>
  );
}
