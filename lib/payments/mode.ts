/**
 * Test mode only (Karak Credits, 2026-12-21).
 *
 * This build can take test payments and nothing else. `PAYMENTS_MODE` is a
 * server variable; when it is anything but "test" (including unset), no
 * checkout can start and no webhook grants credits. There is deliberately no
 * "live" branch to switch to: taking real money is a change to this file,
 * reviewed on its own, after the owner has a provider account and has said
 * yes. A live key pasted into a test deployment is refused by its shape
 * where the provider's keys can be told apart.
 */
export type PaymentsMode = "test" | "off";

export function paymentsMode(env: Record<string, string | undefined> = process.env): PaymentsMode {
  return env.PAYMENTS_MODE === "test" ? "test" : "off";
}

/** PayPal's hosts. The live host is named here only so that a test can prove it is never called. */
export const PAYPAL_SANDBOX = "https://api-m.sandbox.paypal.com";
export const PAYPAL_LIVE_HOST = "api-m.paypal.com";

/** Ziina has one host; test mode is a flag on each request (docs.ziina.com). */
export const ZIINA_API = "https://api-v2.ziina.com/api";
