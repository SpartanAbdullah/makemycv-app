/**
 * The spend gate (Karak Credits, 2026-12-21): the one place that decides
 * whether an AI request is free, paid with credits, covered by a job pack or
 * refused, and the one place that gives credits back when the work fails.
 *
 * WHAT IS CHARGED
 *   /api/tailor            the first one is free (the trial); after that
 *                          1,000 credits, or 1,200 as a job pack, which also
 *                          covers one cover letter and one message.
 *   /api/cover-letter      FREE as before, inside its daily allowance. A
 *   /api/linkedin-message  request that carries credits is charged (300 /
 *                          200) and does not count against that allowance.
 *   /api/fix-rewrite       FREE as before, inside its daily allowance. Past
 *                          it, a bullet-fix SESSION is one charge (100) that
 *                          covers BULLET_FIX_SESSION.rewrites rewrites: the
 *                          request that pays is the first, and each later
 *                          one names the session (x-credits-pack) and takes
 *                          one of its places. A rewrite that fails gives its
 *                          place back; the paying request that fails gives
 *                          the whole charge back.
 *
 * WHAT IS NEVER TOUCHED: building a CV, every download, the checker. No
 * export path calls this file (credits.test.ts fails if one starts to).
 *
 * A request says how it wants to pay with two headers; the body is never
 * read here:
 *   x-credits-ref     the id of this one generation (the idempotency key)
 *   x-credits-action  "tailor" | "job_pack" | "cover_letter" | "linkedin_message" | "bullet_fix_session"
 *   x-credits-pack    the ref of a job pack already paid for (letter, message),
 *                     or of a bullet-fix session already paid for (fix-rewrite)
 *
 * AUTO-REFUND. `open()` charges before the model is called, because the call
 * costs us money either way and a charge after the fact can be dodged by
 * closing the tab. `close(ticket, ok)` is then called with the outcome:
 * anything but a result the person can use gives everything back: the
 * credits, the pack's included part, or the trial.
 *
 * Pure of HTTP and of the database client: the routes pass the pieces in, so
 * spendGate.test.ts runs every path against the in-memory database.
 */
import type { Db } from "./account";
import { isSpendRef, type Credits } from "./credits";
import { REFUND_PREFIX, SPEND_PREFIX } from "../credits/ledger";
import { BULLET_FIX_SESSION, SPEND, type SpendAction } from "../credits/pricing";

export type GateRoute = "tailor" | "cover_letter" | "linkedin_message" | "fix_rewrite";

/** The one free tailoring. `key` is the caller's address; a signed-in person is also remembered by account. */
export type Trial = {
  available(key: string): Promise<boolean>;
  /** True when this call took the trial. */
  take(key: string): Promise<boolean>;
  giveBack(key: string): Promise<void>;
};

export type GateRefusal =
  | { status: 401; error: "sign_in_needed"; needed: number }
  | { status: 402; error: "credits_needed"; needed: number; balance: number | null; trialUsed: boolean }
  | { status: 400; error: "bad_credits_request" };

export type Ticket =
  /** Run it exactly as before credits existed. */
  | { kind: "free" }
  | { kind: "trial"; key: string; userId: string | null }
  | { kind: "paid"; userId: string; ref: string; action: SpendAction; charged: number; balance: number }
  | { kind: "included"; userId: string; mark: string };

export type Opened = { ok: true; ticket: Ticket } | { ok: false; refusal: GateRefusal };

const MARKS = "pro_credit_marks";
const LEDGER = "pro_credit_ledger";
const enc = encodeURIComponent;
export const TRIAL_MARK = "trial:tailor";
/** The part of a pack each route uses up. */
const PACK_PART: Partial<Record<GateRoute, string>> = { cover_letter: "letter", linkedin_message: "message" };
/** What each route may be asked to charge. */
const ALLOWED: Record<GateRoute, readonly SpendAction[]> = {
  tailor: ["tailor", "job_pack"],
  cover_letter: ["cover_letter"],
  linkedin_message: ["linkedin_message"],
  fix_rewrite: ["bullet_fix_session"],
};

export type GateInput = {
  route: GateRoute;
  /** The signed-in person, or null. */
  userId: string | null;
  /** What the trial is remembered under: a keyed hash of the caller's address (lib/server/trialKey.ts), "" when there is none. Never the address. */
  ip: string;
  ref: string | null;
  action: string | null;
  pack: string | null;
};

export function readGateHeaders(request: Request): Pick<GateInput, "ref" | "action" | "pack"> {
  return {
    ref: request.headers.get("x-credits-ref"),
    action: request.headers.get("x-credits-action"),
    pack: request.headers.get("x-credits-pack"),
  };
}

export function makeSpendGate(deps: { db: Db; credits: Credits; trial: Trial; now?: () => Date }) {
  const { db, credits, trial } = deps;
  const now = deps.now ?? (() => new Date());

  const hasMark = async (userId: string, mark: string) =>
    (await db.select(MARKS, `user_id=eq.${userId}&mark=eq.${enc(mark)}&select=id&limit=1`)).length > 0;
  const setMark = async (userId: string, mark: string) =>
    (await db.insertNew(MARKS, [{ user_id: userId, mark, created_at: now().toISOString() }], "user_id,mark", "id")).length > 0;
  const clearMark = (userId: string, mark: string) => db.remove(MARKS, `user_id=eq.${userId}&mark=eq.${enc(mark)}`);

  /** True when `packRef` is a job pack (or, with `action`, another spend) this person paid for and was not given back. */
  async function packIsPaid(userId: string, packRef: string, action: SpendAction = "job_pack"): Promise<boolean> {
    const full = `${SPEND_PREFIX}${packRef}`;
    const rows = await db.select<{ ref: string; action: string | null }>(
      LEDGER,
      `user_id=eq.${userId}&ref=in.(${enc(full)},${enc(REFUND_PREFIX + full)})&select=ref,action`,
    );
    return rows.some((r) => r.ref === full && r.action === action) && !rows.some((r) => r.ref === REFUND_PREFIX + full);
  }

  async function trialOpen(input: GateInput): Promise<boolean> {
    if (input.userId && (await hasMark(input.userId, TRIAL_MARK))) return false;
    return trial.available(input.ip);
  }

  async function open(input: GateInput): Promise<Opened> {
    const { route, userId } = input;

    // A rewrite that belongs to a paid bullet-fix session: one of its places.
    // The paying request was place 1; these are places 2 to the last.
    if (route === "fix_rewrite" && input.pack !== null) {
      if (!isSpendRef(input.pack)) return { ok: false, refusal: { status: 400, error: "bad_credits_request" } };
      if (userId && (await packIsPaid(userId, input.pack, "bullet_fix_session"))) {
        for (let place = 2; place <= BULLET_FIX_SESSION.rewrites; place++) {
          const mark = `session:${input.pack}:${place}`;
          if (await setMark(userId, mark)) return { ok: true, ticket: { kind: "included", userId, mark } };
        }
      }
      // Not this person's session, or every place is used: carry on as if it
      // was not sent. That is the free allowance, which is what was used up.
    }

    // A cover letter or message that belongs to a paid pack: once each.
    const part = PACK_PART[route];
    if (part && input.pack !== null) {
      if (!isSpendRef(input.pack)) return { ok: false, refusal: { status: 400, error: "bad_credits_request" } };
      if (userId && (await packIsPaid(userId, input.pack))) {
        const mark = `pack:${input.pack}:${part}`;
        if (await setMark(userId, mark)) return { ok: true, ticket: { kind: "included", userId, mark } };
      }
      // Not this person's pack, or that part is used: carry on as if it was not sent.
    }

    if (input.ref !== null || input.action !== null) {
      const action = input.action as SpendAction;
      if (!isSpendRef(input.ref) || !ALLOWED[route].includes(action)) {
        return { ok: false, refusal: { status: 400, error: "bad_credits_request" } };
      }
      const needed = SPEND[action];
      if (!userId) return { ok: false, refusal: { status: 401, error: "sign_in_needed", needed } };
      const spent = await credits.spend(userId, action, input.ref);
      if (!spent.ok) {
        return { ok: false, refusal: { status: 402, error: "credits_needed", needed, balance: spent.balance, trialUsed: true } };
      }
      // A ref that was already charged is refused, not honoured: honouring
      // it would let a finished, paid generation be replayed with a broken
      // body and refunded. A failed attempt is refunded anyway, so the
      // browser simply uses a new ref for every attempt.
      if (spent.already) return { ok: false, refusal: { status: 400, error: "bad_credits_request" } };
      return { ok: true, ticket: { kind: "paid", userId, ref: input.ref, action, charged: spent.charged, balance: spent.balance } };
    }

    // Nothing was offered. Letters and messages are free as they always were.
    if (route !== "tailor") return { ok: true, ticket: { kind: "free" } };

    // Tailoring: the one free trial, then credits.
    if ((await trialOpen(input)) && (await trial.take(input.ip))) {
      if (userId) await setMark(userId, TRIAL_MARK);
      return { ok: true, ticket: { kind: "trial", key: input.ip, userId } };
    }
    const balance = userId ? (await credits.balance(userId)).balance : null;
    return { ok: false, refusal: { status: 402, error: "credits_needed", needed: SPEND.tailor, balance, trialUsed: true } };
  }

  /** The work is over. `ok` is true only when the person got something they can use. */
  async function close(ticket: Ticket, ok: boolean): Promise<void> {
    if (ok) return;
    if (ticket.kind === "paid") await credits.refundSpend(ticket.userId, ticket.ref);
    else if (ticket.kind === "included") await clearMark(ticket.userId, ticket.mark);
    else if (ticket.kind === "trial") {
      await trial.giveBack(ticket.key);
      if (ticket.userId) await clearMark(ticket.userId, TRIAL_MARK);
    }
  }

  return { open, close, trialOpen, packIsPaid };
}
export type SpendGate = ReturnType<typeof makeSpendGate>;

/** A paid or covered request does not use up the free daily allowance. */
export const skipsFreeAllowance = (t: Ticket): boolean => t.kind === "paid" || t.kind === "included";
