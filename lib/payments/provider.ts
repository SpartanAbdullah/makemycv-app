/**
 * What a payment provider has to do for Karak Credits (2026-12-21).
 * Ziina is the primary adapter, PayPal the secondary. The ledger and the
 * checkout know only this interface: a third provider is a new file here and
 * a line in `providers()`.
 *
 * THE RULE THAT MAKES IT SAFE: credits are granted only after THIS server
 * has asked the provider, with its own secret, what the payment's status is
 * (`status()`), and the answer is "paid" for the amount and currency we
 * asked for. A webhook body or a return address is only ever a reason to
 * ask. Nothing a browser or an unsigned request says is believed.
 *
 * Test or real money is lib/payments/mode.ts's decision, and it is said twice:
 * the request carries it (`test`) and the adapter compares it with its own
 * mode. If the two ever disagree nothing is sent.
 */

export const PROVIDER_IDS = ["ziina", "paypal"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];
export const isProviderId = (v: unknown): v is ProviderId => PROVIDER_IDS.includes(v as ProviderId);

/** The order they are offered in: the first is the default. */
export const PROVIDER_ORDER: readonly ProviderId[] = ["ziina", "paypal"];

export type Currency = "AED" | "USD";

export type CheckoutRequest = {
  /** Our own payment id (pro_payments.id). The only thing of ours the provider is given. */
  paymentId: string;
  amountMinor: number;
  currency: Currency;
  /** Shown on the provider's page: the pack's name. Never anything about the person. */
  description: string;
  returnUrl: string;
  cancelUrl: string;
  /** True for a test payment. The adapter refuses a request that does not match its own mode. */
  test: boolean;
};

export type CheckoutSession = { providerRef: string; redirectUrl: string };

export type PaymentState = "pending" | "paid" | "failed" | "cancelled" | "refunded" | "disputed";

export type PaymentStatus = {
  state: PaymentState;
  /** What the provider says was paid, for comparing with what we asked. Null when it does not say. */
  amountMinor: number | null;
  currency: Currency | null;
};

export type WebhookEvent = {
  /** The provider's id for the payment the event is about, or null when it is about nothing we track. */
  providerRef: string | null;
  /** What the event claims. Advice only: the checkout asks the provider before acting. */
  hint: PaymentState | "other";
};

/** A dispute the provider says is open. `paymentId` is our own id when the provider repeats it, else null. */
export type OpenDispute = { paymentId: string | null; /** There was no time to read this one. */ notRead?: true };

export type WebhookInput = { rawBody: string; headers: Headers; ip: string | null };

export interface PaymentProvider {
  id: ProviderId;
  currency: Currency;
  /** True when its keys are present on this server. A provider that is not configured is not offered. */
  configured(): boolean;
  create(req: CheckoutRequest): Promise<CheckoutSession>;
  /**
   * Ask the provider. For a provider that needs a "capture" call after the
   * payer approves (PayPal), this is where it is made: it is idempotent.
   * `capture: false` only looks. It is used when the account is gone: money
   * nobody can use must not be taken in the first place.
   */
  status(providerRef: string, opts?: { capture?: boolean }): Promise<PaymentStatus>;
  /** Is this delivery really from the provider? Then what is it about. Null = reject it. */
  verifyWebhook(input: WebhookInput): Promise<WebhookEvent | null>;
  /** Open disputes, asked from the provider. Absent when the provider has no way to ask (Ziina). */
  openDisputes?(stop?: () => boolean): Promise<OpenDispute[]>;
}

export class ProviderError extends Error {
  constructor(
    public readonly provider: ProviderId,
    /** A closed list: it is what a log line and an analytics event may say. */
    public readonly kind: "not_configured" | "http" | "bad_reply" | "live_refused",
    /** The HTTP status only. Never the body: it can hold account details. */
    public readonly status?: number,
  ) {
    super(`${provider} ${kind}${status ? ` ${status}` : ""}`);
  }
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
