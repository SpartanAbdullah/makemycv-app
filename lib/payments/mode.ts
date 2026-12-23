/**
 * Which money this server handles (Karak Credits, 2026-12-21; the real-money
 * mode since 22 Dec 2026, held until the owner's yes).
 *
 * PAYMENTS_MODE is a server variable the owner types in the hosting
 * environment. Four answers:
 *
 *   off          nothing starts, nothing settles, no webhook is accepted
 *   test         test payments only: no real money moves
 *   live         real money: packs are on sale
 *   live-paused  THE ROLLBACK. Nothing new can be bought, and every payment
 *                already made is still looked after: credited, re-checked,
 *                refunded. Use this, not "off", once a customer has paid.
 *
 * REAL MONEY TAKES TWO LOCKS AND A PLACE. PAYMENTS_MODE=live is not enough:
 * PAYMENTS_LIVE_APPROVAL must hold the exact phrase below, and the
 * deployment must be Vercel's Production one. If any of the three is
 * missing the answer is "off", never "test": a half-made switch must not
 * hand out credits for test cards. Preview can therefore never charge
 * anybody, whatever is typed there.
 *
 * A row in `pro_payments` remembers which money it was (`test`), and is only
 * ever settled by a server in the same mode (`settlesTest`).
 */
export type PaymentsMode = "off" | "test" | "live" | "live-paused";

type Env = Record<string, string | undefined>;

/** The second lock, typed by the owner only after the separate real-money yes. */
export const LIVE_APPROVAL = "real-money-approved";

const onProduction = (env: Env) => env.VERCEL_ENV === "production";

export function paymentsMode(env: Env = process.env): PaymentsMode {
  const asked = env.PAYMENTS_MODE;
  if (asked === "test") return "test";
  if (asked !== "live" && asked !== "live-paused") return "off";
  return env.PAYMENTS_LIVE_APPROVAL === LIVE_APPROVAL && onProduction(env) ? asked : "off";
}

/** Can a new checkout start? */
export const selling = (mode: PaymentsMode): boolean => mode === "test" || mode === "live";

/** Which rows this mode may settle: test rows (true), real ones (false), or none (null). */
export const settlesTest = (mode: PaymentsMode): boolean | null => (mode === "off" ? null : mode === "test");

/**
 * On the production deployment, test mode is the owner's own check: only an
 * address on ADMIN_EMAILS may start a checkout there. On Preview and on a
 * developer's machine it is open. Anything else, a missing VERCEL_ENV
 * included, counts as production: free credits for the public is the worse
 * mistake.
 */
export const testIsOwnerOnly = (mode: PaymentsMode, env: Env = process.env): boolean =>
  mode === "test" && env.VERCEL_ENV !== "preview" && env.VERCEL_ENV !== "development";

/** PayPal has two hosts and two sets of keys. Which one is used follows the mode and nothing else. */
export const PAYPAL_SANDBOX = "https://api-m.sandbox.paypal.com";
export const PAYPAL_LIVE = "https://api-m.paypal.com";
export const paypalHost = (mode: PaymentsMode): string => (mode === "live" || mode === "live-paused" ? PAYPAL_LIVE : PAYPAL_SANDBOX);

/** Ziina has one host; test or real is a flag on each request (docs.ziina.com). */
export const ZIINA_API = "https://api-v2.ziina.com/api";
