// In-memory stand-in for the Supabase client, used by the public demo build (VITE_DEMO_MODE=true).
// Implements just the slice of the PostgREST query builder this app uses. Data lives in the
// visitor's browser tab only: nothing is persisted, nothing is sent anywhere, and a reload resets it.
import { buildSeed } from "./demoSeed";

const db = buildSeed();

export const DEMO_USER = { id: "demo-user", email: "demo@projecthq.app", user_metadata: { full_name: "Demo Admin" } };
const DEMO_SESSION = { access_token: "demo", user: DEMO_USER };

class Query {
  constructor(table) {
    this.table = table;
    this.op = "select";
    this.filters = [];
    this.sortBy = null;
    this.rowLimit = null;
    this.payload = null;
    this.mode = null; // "one" | "maybe"
    this.opts = {};
    this.returning = false;
  }

  select(_cols, opts = {}) {
    if (this.op === "select") this.opts = opts;
    else this.returning = true;
    return this;
  }
  insert(p) { this.op = "insert"; this.payload = p; return this; }
  upsert(p) { this.op = "upsert"; this.payload = p; return this; }
  update(p) { this.op = "update"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  eq(col, val) { this.filters.push((r) => r[col] === val); return this; }
  in(col, vals) { this.filters.push((r) => vals.includes(r[col])); return this; }
  order(col, { ascending = true } = {}) { this.sortBy = { col, ascending }; return this; }
  limit(n) { this.rowLimit = n; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  single() { this.mode = "one"; return this; }

  run() {
    const rows = (db[this.table] ||= []);
    const match = (r) => this.filters.every((f) => f(r));
    const list = Array.isArray(this.payload) ? this.payload : [this.payload];
    let out = [];

    if (this.op === "insert") {
      for (const p of list) { const row = { created_at: new Date().toISOString(), ...p }; rows.push(row); out.push(row); }
    } else if (this.op === "upsert") {
      for (const p of list) {
        const i = rows.findIndex((r) => r.id === p.id);
        if (i >= 0) { rows[i] = { ...rows[i], ...p }; out.push(rows[i]); }
        else { const row = { ...p }; rows.push(row); out.push(row); }
      }
    } else if (this.op === "update") {
      for (const r of rows) if (match(r)) { Object.assign(r, this.payload); out.push(r); }
    } else if (this.op === "delete") {
      for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i])) out.unshift(...rows.splice(i, 1));
    } else {
      out = rows.filter(match);
    }

    if (this.sortBy) {
      const { col, ascending } = this.sortBy;
      out = [...out].sort((a, b) => {
        const x = a[col], y = b[col];
        if (x == null && y == null) return 0;
        if (x == null) return 1; // nulls last
        if (y == null) return -1;
        return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1);
      });
    }
    if (this.rowLimit != null) out = out.slice(0, this.rowLimit);

    const wantsRows = this.op === "select" || this.returning;
    if (this.opts.head) return { data: null, error: null, count: out.length };
    if (this.mode) return { data: wantsRows ? (out[0] ? { ...out[0] } : null) : null, error: null };
    return { data: wantsRows ? out.map((r) => ({ ...r })) : null, error: null, count: this.opts.count ? out.length : null };
  }

  then(resolve, reject) {
    try { return Promise.resolve(this.run()).then(resolve, reject); }
    catch (e) { return Promise.reject(e).then(resolve, reject); }
  }
}

export const mockSupabase = {
  from: (table) => new Query(table),
  rpc: async () => ({ data: null, error: null }),
  auth: {
    getSession: async () => ({ data: { session: DEMO_SESSION } }),
    getUser: async () => ({ data: { user: DEMO_USER } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ error: { message: "Sign-in is disabled in the demo." } }),
    signUp: async () => ({ data: null, error: { message: "Sign-up is disabled in the demo." } }),
    resetPasswordForEmail: async () => ({ error: null }),
    updateUser: async () => ({ error: null }),
  },
};
