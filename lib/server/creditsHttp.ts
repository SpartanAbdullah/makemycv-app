/**
 * The one set of objects the /api/credits routes share (Karak Credits).
 * Server-only. The provider keys are read here from the environment and
 * exist nowhere in the repository.
 */
import { adminEmails, isAdmin } from "./adminRefunds";
import { makeAdminPayments } from "./adminPayments";
import { makeCheckout } from "./checkout";
import { makeCloseOut } from "./closeOut";
import { makeCredits } from "./credits";
import { emailConfigured, sendEmail } from "./email";
import { makeMember } from "./member";
import { APP_ORIGIN } from "./origins";
import { makePaymentAlerts } from "./paymentAlerts";
import { makePaymentCheck, reportMail, reportProblems, type PaymentReport } from "./paymentCheck";
import { makeLimiter } from "./rateLimit";
import { sbDelete, sbInsert, sbInsertNew, sbPatch, sbSelect, sbUpsert } from "./supabase";
import { paymentsMode, testIsOwnerOnly } from "../payments/mode";
import { makePayPal } from "../payments/paypal";
import { makeZiina } from "../payments/ziina";
import { Ratelimit } from "@upstash/ratelimit";

const db = { insert: sbInsert, upsert: sbUpsert, insertNew: sbInsertNew, patch: sbPatch, select: sbSelect, remove: sbDelete };

export const credits = makeCredits(db);
/** Has this person bought a pack that still stands, and is anything left of it? (lib/server/member.ts) */
export const memberOf = makeMember(db, credits.lines, () => paymentsMode());
const closing = makeCloseOut(db, credits);
/** Run before an account is deleted: keeps its payment records without the person and notes the refund owed. */
export const closeOut = closing.closeOut;

/** One alert an hour for each payment and kind (lib/server/paymentAlerts.ts, alertKey). If the store cannot answer, the alert is sent: silence is the worse error. */
const alertLimiter = makeLimiter({ limiter: Ratelimit.fixedWindow(1, "1 h"), prefix: "mmcv_pay_alert" });
export const alertOwner = makePaymentAlerts({
  to: () => (emailConfigured() ? [...adminEmails()] : []),
  send: sendEmail,
  allow: async (key) => {
    try {
      return (await alertLimiter.limit(key)).success;
    } catch {
      return true;
    }
  },
  origin: APP_ORIGIN,
  log: (kind) => logCreditsError("payment_alert", kind),
});

export const ziina = makeZiina();
export const checkout = makeCheckout({
  db,
  credits,
  providers: { ziina, paypal: makePayPal() },
  liveOrigin: APP_ORIGIN,
  // Test mode on the production deployment is the owner's own check.
  mayBuy: (email) => !testIsOwnerOnly(paymentsMode()) || isAdmin(email),
  onProblem: alertOwner,
});
export const adminPayments = makeAdminPayments({ db, credits, checkout });

const check = makePaymentCheck({ db, checkout, sweep: closing.sweep, mode: () => paymentsMode() });
export type CheckResult = { ran: boolean; mailed: boolean; problems: string[]; report: PaymentReport | null };
/** Run the daily check and email the owner what it found. Used by the daily job and the button at /admin/refunds. */
export async function runPaymentCheck(): Promise<CheckResult> {
  const report = await check();
  if (!report) return { ran: false, mailed: false, problems: [], report: null };
  const people = emailConfigured() ? [...adminEmails()] : [];
  let mailed = people.length > 0;
  for (const to of people) {
    try {
      await sendEmail(reportMail(to, report, APP_ORIGIN));
    } catch {
      mailed = false;
      logCreditsError("payment_check", "report_not_sent");
    }
  }
  return { ran: true, mailed, problems: reportProblems(report), report };
}

export const creditLimits = {
  /** Starting a checkout: a person, not a script. */
  start: makeLimiter({ limiter: Ratelimit.slidingWindow(20, "24 h"), prefix: "mmcv_credits_start" }),
  startBurst: makeLimiter({ limiter: Ratelimit.slidingWindow(4, "60 s"), prefix: "mmcv_credits_start_b" }),
  /** Webhooks: generous, since the provider retries. */
  webhookDaily: makeLimiter({ limiter: Ratelimit.slidingWindow(5000, "24 h"), prefix: "mmcv_credits_hook_d" }),
  webhook: makeLimiter({ limiter: Ratelimit.slidingWindow(120, "60 s"), prefix: "mmcv_credits_hook" }),
};

/** What may be logged about a failure: the route and a closed-list word. Never an id, an amount or an address. */
export function logCreditsError(route: string, kind: string): void {
  console.error(`[credits] ${route}: ${/^[a-z_]{1,40}$/.test(kind) ? kind : "error"}`);
}
