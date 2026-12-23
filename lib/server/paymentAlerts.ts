/**
 * Telling the owner when something about money needs a person (22 Dec 2026).
 *
 * An email to the addresses on ADMIN_EMAILS, sent the moment it happens. It
 * says WHAT happened, in a sentence from the list below, and names our own
 * payment id so the row can be found at /admin/refunds. It never holds an
 * email address, a name, an amount, a provider reference or anything from a
 * CV, and it never reaches the customer.
 *
 * At most one email an hour for each payment and kind of problem, so a
 * second mismatch on another payment is heard too. Two kinds are limited as a
 * whole: a provider that is down fails every checkout, and forty copies of
 * one sentence help nobody. The daily report (lib/server/paymentCheck.ts)
 * counts them all.
 */
import type { PaymentProblem } from "./checkout";
import type { ProviderId } from "../payments/provider";

type Mail = { to: string; subject: string; text: string; html: string };

export const PROBLEM_TEXT: Record<PaymentProblem, { subject: string; what: string; todo: string }> = {
  mismatch: {
    subject: "a payment does not match",
    what: "The provider says a payment was completed, but the amount or the currency is not the one we asked for. No credits were given.",
    todo: "Open the payment at /admin/refunds, compare it with the provider's dashboard, and refund it there if money was taken.",
  },
  grant_failed: {
    subject: "a paid pack has no credits yet",
    what: "A payment went through and the credits could not be written, most likely because the database did not answer.",
    todo: "Nothing yet: the next check writes them. If the next daily report still says so, look at the database.",
  },
  checkout_failed: {
    subject: "someone could not open the payment page",
    what: "A person pressed a pay button and the provider did not give us a payment page. They were not charged.",
    todo: "Try a pack yourself. If it fails too, check the provider's status and set PAYMENTS_MODE to live-paused until it works.",
  },
  refund_or_dispute: {
    subject: "a payment was refunded or disputed",
    what: "The provider reports a payment as refunded or disputed. What was left of its credits has been taken back.",
    todo: "If you made the refund yourself, nothing. If not, answer the dispute in the provider's dashboard. Do not refund it as well.",
  },
  no_account: {
    subject: "a payment came in for a deleted account",
    what: "Somebody deleted their account while a payment was still open, and the payment then went through. There is no account to give the credits to.",
    todo: "Refund it in full in the provider's dashboard. It is on the list at /admin/refunds.",
  },
  unmatched_dispute: {
    subject: "a dispute we could not match",
    what: "The provider lists an open dispute that we could not tie to one of our payments.",
    todo: "Open the provider's dashboard, find the payment, and mark it as disputed at /admin/refunds.",
  },
  unmatched_payment: {
    subject: "a payment we have no record of",
    what: "The provider told us about a completed payment that is not in our table. No credits were given.",
    todo: "If it is a sale you made outside the website, nothing. If not, find it in the provider's dashboard and refund it there.",
  },
  not_given_back: {
    subject: "credits could not be given back",
    what: "Something a customer paid credits for did not work, and giving the credits back failed three times, most likely because the database did not answer. The customer was told that it did not finish.",
    todo: "If a customer writes that credits are missing, pass it on to Claude Code with the day and the hour of this email: the charge has no refund line beside it.",
  },
};

/** Limited as a whole, not per payment: many at once have one cause. */
const ONE_CAUSE: readonly PaymentProblem[] = ["checkout_failed", "unmatched_dispute", "unmatched_payment", "not_given_back"];
export const alertKey = (problem: PaymentProblem, payment: { id: string } | null): string => (payment && !ONE_CAUSE.includes(problem) ? `${problem}:${payment.id}` : problem);

export type AlertDeps = {
  /** The owner's addresses. */
  to: () => string[];
  send: (mail: Mail) => Promise<void>;
  /** True when this alert may be sent now. The key is `alertKey()`: one an hour each. */
  allow: (key: string) => Promise<boolean>;
  origin: string;
  /** A closed-list word for the log when an alert could not be sent. */
  log: (kind: string) => void;
};

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Lines of plain text as an email. Shared with the daily report. */
export function ownerMail(to: string, subject: string, lines: string[]): Mail {
  const text = `${lines.join("\n\n")}\n\nMakeMyCV`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.5;color:#0B0F0C;max-width:560px">${lines.map((l) => `<p>${escape(l).replace(/\n/g, "<br>")}</p>`).join("")}<p style="color:#6B7368;font-size:13px">MakeMyCV</p></div>`;
  return { to, subject: `MakeMyCV payments: ${subject}`, text, html };
}

export function makePaymentAlerts({ to, send, allow, origin, log }: AlertDeps) {
  /** Never throws: an alert that cannot be sent must not change what happens to the payment. */
  return async function alertOwner(problem: PaymentProblem, payment: { id: string; provider: ProviderId } | null): Promise<void> {
    try {
      log(problem);
      const people = to();
      if (people.length === 0 || !(await allow(alertKey(problem, payment)))) return;
      const p = PROBLEM_TEXT[problem];
      const lines = [p.what, `What to do: ${p.todo.replace("/admin/refunds", `${origin}/admin/refunds`)}`];
      if (payment) lines.push(`Our payment id: ${payment.id}\nProvider: ${payment.provider === "ziina" ? "Ziina" : "PayPal"}`);
      for (const address of people) await send(ownerMail(address, p.subject, lines));
    } catch {
      log("alert_not_sent");
    }
  };
}
