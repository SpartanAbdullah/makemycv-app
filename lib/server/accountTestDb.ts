/**
 * An in-memory stand-in for the five database calls an account needs
 * (lib/server/account.ts `Db`). It reads the same PostgREST filter strings
 * the real client sends, so the account rules run in a unit test, and
 * `scripts/mock-account-backend.mjs` serves it over HTTP for the browser
 * smoke. Tests and local checks only: nothing in the app imports it.
 *
 * It knows what the migration knows and nothing more: the unique columns
 * (for `on_conflict`), the defaults, and that deleting a user deletes the
 * rows that point at it. Filters: eq, gt, lt, is.null, in.(a,b). Modifiers:
 * order=a.desc,b.asc, limit, offset, select=a,b.
 */
import { randomUUID } from "node:crypto";
import type { Db } from "./account";

type Row = Record<string, unknown>;

const DEFAULTS: Record<string, () => Row> = {
  pro_users: () => ({ created_at: new Date().toISOString(), last_sign_in_at: null }),
  pro_login_codes: () => ({ created_at: new Date().toISOString(), attempts: 0, used_at: null }),
  pro_sessions: () => ({ created_at: new Date().toISOString() }),
  pro_applications: () => ({}),
  pro_credit_ledger: () => ({ created_at: new Date().toISOString(), ref: null, expires_at: null, action: null }),
  pro_payments: () => ({ created_at: new Date().toISOString(), status: "created", provider_ref: null, offer_id: null, paid_at: null, test: true, account_deleted_at: null, refund_due_minor: 0, refund_done_at: null }),
  pro_credit_marks: () => ({ created_at: new Date().toISOString() }),
  pro_application_tracking: () => ({ updated_at: new Date().toISOString(), status: null, company: null, score_before: null, score_after: null }),
};

const CASCADE_FROM_USER = ["pro_sessions", "pro_applications", "pro_credit_ledger", "pro_credit_marks", "pro_application_tracking"];
/** on delete set null: a payment record outlives its account (migration 20261222). */
const KEEP_WITHOUT_USER = ["pro_payments"];
const MODIFIERS = new Set(["select", "order", "limit", "offset", "on_conflict"]);

function matches(row: Row, params: URLSearchParams): boolean {
  for (const [key, value] of params) {
    if (MODIFIERS.has(key)) continue;
    const cell = row[key];
    if (value === "is.null") {
      if (cell !== null && cell !== undefined) return false;
    } else if ((cell === null || cell === undefined) && /^[gl]t\./.test(value)) {
      // As in SQL: nothing is before or after a null.
      return false;
    } else if (value.startsWith("eq.")) {
      if (String(cell ?? "") !== value.slice(3)) return false;
    } else if (value.startsWith("gt.")) {
      if (!(String(cell ?? "") > value.slice(3))) return false;
    } else if (value.startsWith("lt.")) {
      if (!(String(cell ?? "") < value.slice(3))) return false;
    } else if (value.startsWith("in.(") && value.endsWith(")")) {
      if (!value.slice(4, -1).split(",").includes(String(cell ?? ""))) return false;
    } else {
      throw new Error(`accountTestDb: unsupported filter ${key}=${value}`);
    }
  }
  return true;
}

function pick(row: Row, select: string | null): Row {
  if (!select || select === "*") return { ...row };
  const out: Row = {};
  for (const column of select.split(",")) out[column] = row[column] ?? null;
  return out;
}

export type TestDb = Db & {
  tables: Record<string, Row[]>;
  /** Every call, as "verb table", for tests that count round trips. */
  calls: string[];
  /** Make the next call (or every call) fail, as an unreachable database would. */
  failNext: (count?: number) => void;
};

export function makeTestDb(): TestDb {
  const tables: Record<string, Row[]> = Object.fromEntries(Object.keys(DEFAULTS).map((t) => [t, [] as Row[]]));
  const calls: string[] = [];
  let failures = 0;

  const table = (name: string): Row[] => {
    const rows = tables[name];
    if (!rows) throw new Error(`accountTestDb: no table ${name}`);
    return rows;
  };
  const enter = (verb: string, name: string) => {
    calls.push(`${verb} ${name}`);
    if (failures > 0) {
      failures -= 1;
      throw new Error(`Supabase ${verb} ${name}?email=eq.someone%40example.com → 503 unavailable`);
    }
  };
  const create = (name: string, row: Row): Row => {
    const made = { id: randomUUID(), ...DEFAULTS[name](), ...row };
    table(name).push(made);
    return made;
  };
  const collides = (name: string, row: Row, onConflict: string): Row | undefined => {
    const columns = onConflict.split(",");
    return table(name).find((r) => columns.every((c) => String(r[c]).toLowerCase() === String(row[c]).toLowerCase()));
  };

  return {
    tables,
    calls,
    failNext: (count = 1) => {
      failures = count;
    },

    async insert<T extends Row = Row>(name: string, row: Row, select = "*") {
      enter("POST", name);
      return pick(create(name, row), select) as T;
    },

    async upsert<T extends Row = Row>(name: string, row: Row, onConflict: string, select = "*") {
      enter("POST", name);
      const existing = collides(name, row, onConflict);
      if (existing) {
        Object.assign(existing, row);
        return pick(existing, select) as T;
      }
      return pick(create(name, row), select) as T;
    },

    async insertNew<T extends Row = Row>(name: string, rows: Row[], onConflict: string, select = "*") {
      enter("POST", name);
      const made: Row[] = [];
      for (const row of rows) if (!collides(name, row, onConflict)) made.push(create(name, row));
      return made.map((r) => pick(r, select)) as T[];
    },

    async patch<T extends Row = Row>(name: string, filter: string, patch: Row, select = "*") {
      enter("PATCH", name);
      const hit = table(name).filter((r) => matches(r, new URLSearchParams(filter)));
      hit.forEach((r) => Object.assign(r, patch));
      return hit.map((r) => pick(r, select)) as T[];
    },

    async select<T extends Row = Row>(name: string, query: string) {
      enter("GET", name);
      const params = new URLSearchParams(query);
      let rows = table(name).filter((r) => matches(r, params));
      const order = params.get("order");
      if (order) {
        const keys = order.split(",").map((k) => k.split("."));
        rows = [...rows].sort((a, b) => {
          for (const [column, direction] of keys) {
            const x = String(a[column] ?? "");
            const y = String(b[column] ?? "");
            if (x !== y) return (x < y ? -1 : 1) * (direction === "desc" ? -1 : 1);
          }
          return 0;
        });
      }
      const offset = Number(params.get("offset") ?? 0);
      const limit = params.get("limit");
      rows = rows.slice(offset, limit ? offset + Number(limit) : undefined);
      return rows.map((r) => pick(r, params.get("select"))) as T[];
    },

    async remove(name: string, filter: string) {
      enter("DELETE", name);
      const params = new URLSearchParams(filter);
      const gone = table(name).filter((r) => matches(r, params));
      tables[name] = table(name).filter((r) => !gone.includes(r));
      if (name === "pro_users") {
        const ids = new Set(gone.map((r) => r.id));
        for (const child of CASCADE_FROM_USER) tables[child] = table(child).filter((r) => !ids.has(r.user_id));
        for (const child of KEEP_WITHOUT_USER) for (const r of table(child)) if (ids.has(r.user_id)) r.user_id = null;
      }
      return gone.length;
    },
  };
}
