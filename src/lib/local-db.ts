// Browser side of the local backend (server/api.mjs). Keeps the same shape the screens already use.
import { rollNoToEmail } from "@/lib/canteen";

const TOKEN = "kcet-token";
const listeners = new Set<(event: string) => void>();

export async function call(name: string, data: unknown = {}): Promise<any> {
  // Staff calls carry their PIN in `pin`, which the server checks itself.
  const token = typeof window === "undefined" ? "" : localStorage.getItem(TOKEN) ?? "";
  const res = await fetch(`/api/${name}`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(data) });
  const json = await res.json();
  if (json.error) throw new Error(json.error);
  return json.data;
}

function query(table: string) {
  const filters: { k: string; op: string; v: unknown }[] = [];
  const sorts: [string, number][] = [];
  let max: number | undefined;
  const q = {
    select: (_?: string) => q,
    eq: (k: string, v: unknown) => (filters.push({ k, op: "eq", v }), q),
    in: (k: string, v: unknown[]) => (filters.push({ k, op: "in", v }), q),
    order: (k: string, o?: { ascending?: boolean }) => (sorts.push([k, o?.ascending === false ? -1 : 1]), q),
    limit: (n: number) => ((max = n), q),
    insert: async (row: object) => {
      try { await call("feedback", { row }); return { error: null as Error | null }; } catch (e) { return { error: e as Error }; }
    },
    then(done: (v: { data: any[]; error: Error | null }) => unknown, fail?: (e: unknown) => unknown) {
      return call("query", { table, filters, sorts, limit: max })
        .then((data) => ({ data, error: null }), (error) => ({ data: [], error }))
        .then(done, fail);
    },
  };
  return q;
}

export const db = {
  from: query,
  auth: {
    getUser: async () => {
      const me = await call("me").catch(() => null);
      return { data: { user: me ? { id: me.id, email: rollNoToEmail(me.roll) } : null } };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      try {
        const { token } = await call("login", { roll: email.split("@")[0], password });
        localStorage.setItem(TOKEN, token);
        listeners.forEach((l) => l("SIGNED_IN"));
        return { error: null };
      } catch (error) { return { error: error as Error }; }
    },
    async signOut() {
      await call("logout").catch(() => null);
      localStorage.removeItem(TOKEN);
      listeners.forEach((l) => l("SIGNED_OUT"));
    },
    onAuthStateChange(cb: (event: string, session: { user: any } | null) => void) {
      const l = async (event: string) => { const { data } = await db.auth.getUser(); cb(event, data.user ? { user: data.user } : null); };
      listeners.add(l);
      return { data: { subscription: { unsubscribe: () => void listeners.delete(l) } } };
    },
  },
  // The screens refresh by polling every few seconds.
  channel(_name: string) {
    const calls: (() => void)[] = [];
    let timer: ReturnType<typeof setInterval> | undefined;
    const ch = {
      on: (_t: string, _f: object, cb: () => void) => (calls.push(cb), ch),
      subscribe: () => ((timer = setInterval(() => calls.forEach((c) => c()), 4000)), ch),
      close: () => clearInterval(timer),
    };
    return ch;
  },
  removeChannel: async (ch: { close: () => void }) => ch.close(),
};
