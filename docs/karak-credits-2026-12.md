# Karak Credits: payments foundation (built 21 Dec 2026, NOT released, switch OFF)

Branch `karak-credits`, draft pull request against `main`. Owner's payment
update of 21 Dec: Ziina is the primary provider, PayPal the secondary, the
ledger is provider-agnostic. **Test mode only. No account was created, no
terms were accepted, no key is in the repository, nothing was switched on.**

## 1. What the providers say (official pages, read 21 Dec 2026)

### Ziina (primary)

| Question | What Ziina's own page says | Source | Date on the page |
|---|---|---|---|
| Fee to receive an online card payment | "2.6% + 1 AED fee per transaction" for links, QR, your website and Ziina balance | https://ziina.com/en/help-center/6847430-what-are-the-fees-to-use-ziina-business | Updated 29 June 2026 |
| International card, or a currency other than AED | "+1.5% extra" | same | 29 June 2026 |
| VAT | "All fees include 5% VAT (applied to the fee only…)" on the help page; the fees page says fees "are subject to a standard 5% Value Added Tax" applied to the fee | same; https://ziina.com/fees | 29 June 2026; fees page "Last updated 6 January 2026" |
| Monthly, setup or minimum fee | "no setup fees, or hidden charges"; a paid plan (Violet, AED 100 a month) exists and is optional | https://ziina.com/fees | 6 January 2026 |
| Account without a trade licence | "Ziina Professional": "no Trade License is required to get started" | https://ziina.com/en/help-center/6847490-what-is-the-difference-between-personal-professional-and-business-accounts | Updated 16 November 2026 |
| Cap before verification (Personal and Professional) | "up to 50,000 AED per transaction"; "Total Volume Received in a Calendar Month: 50,000 AED" | https://ziina.com/en/help-center/6955251-what-are-the-transaction-limits-for-your-ziina-professional-account | 16 November 2026 |
| Cap after verification (trade licence) | "Per transaction limit: 90,000 AED"; "Money received per month limit: 2,000,000 AED" | https://ziina.com/en/help-center/6847433-what-are-the-transaction-limits-for-my-verified-business-account | Updated 23 September 2026 |
| Verification | "You'll need a valid trade license" | https://ziina.com/en/help-center/6847341-how-can-i-verify-my-account-and-increase-my-limits | Updated 29 October 2026 |
| Minimum payment | "The minimum amount for a payment is 2 AED" | https://docs.ziina.com/api-reference/payment-intent/index | no date |
| Payout to a bank | Cash-out is free ("Cashouts (excluding bank fees) Free"); one a day; "typically arrives in 1–2 business days for amounts under 25K AED"; minimum "10 AED"; Professional: "up to 200,000 AED per calendar month" | https://ziina.com/fees ; https://ziina.com/business ; https://ziina.com/en/help-center/15248597-what-is-the-minimum-amount-i-can-transfer-to-my-bank-account | 6 January 2026; no date; 25 May 2026 |
| Refunds | "Ziina does not charge a fee to issue a refund"; "the original payment processing fee is not refunded to the merchant"; refunds "must be submitted within 60 calendar days" | https://ziina.com/en/help-center/16517579-is-there-a-fee-to-issue-a-refund ; https://ziina.com/terms (cl. 5.18) | 18 August 2026; terms 6 August 2026 |
| Chargebacks | The bank "temporarily holds the disputed amount"; review "may take some weeks". A chargeback fee is not stated on the pages read. | https://ziina.com/en/help-center/13462210-how-refunds-and-chargebacks-work | 12 August 2026 |
| New-account offer | "You will not pay fees on your first 1,000 AED"; valid 30 days once unlocked | https://ziina.com/en/help-center/13436597-what-happens-if-i-don-t-use-my-initial-1-000-aed-fee-free-processing-limit | 18 October 2026 |

**Three things on Ziina that need the owner's eye before an account is opened:**

1. **Rate conflict.** The business help page says 2.6% + AED 1. The public
   fees page (`ziina.com/fees`) also shows "2.9% + 1 AED per transaction"
   rows; from the text those look like what a PAYER pays when sending to a
   personal account, not what a business pays to receive, but the page's two
   tabs could not be told apart. The app will show the real rate.
2. **Selling needs a business-type account.** Terms cl. 4.6: "If you plan to
   use your Account to sell goods or services, you must have a business
   Account", and personal accounts "may not be used to conduct business".
   "Professional" is the business-type account with no trade licence, capped
   at AED 50,000 a month received. That is the account to open.
3. **Is selling credits allowed?** The prohibited list does not mention
   software, digital services or subscriptions. It does list "Live-streaming
   platforms with virtual tipping or in-app currencies" and "Digital wallets
   or e-money that can be cashed out, resold, or converted". Karak Credits
   cannot be cashed out, transferred or resold and buy only our own AI
   features, so they should not fall under either, but the list "is not
   exhaustive" and Ziina decides. **Ask Ziina in writing before going live**,
   and describe them as "prepaid usage credits for our own software".
   https://ziina.com/en/help-center/14653410-what-are-the-prohibited-industries-and-business-models (Updated 10 September 2026).

### PayPal (secondary)

| Question | What was found | Source | Status |
|---|---|---|---|
| **Can PayPal charge in AED?** | **No.** AED is not on PayPal's list of supported currencies. | https://developer.paypal.com/reference/currency-codes/ (last updated 25 November 2026) | **Verified, official** |
| Fee to receive a payment (UAE seller) | The official UAE fee page refuses automated readers (HTTP 403, a bot check). I did not work around it. Secondary sites report 3.4% + a fixed fee (USD 0.30) for a payer in the UAE and 4.4% + the fixed fee for a payer abroad. | https://www.paypal.com/ae/webapps/mpp/merchant-fees (official, not readable by me); PayPal's published PDF "row-en-merchant-fees-october-28-2026.pdf" was found by search but not opened | **UNVERIFIED. Open the official page in a browser.** |
| Conversion to AED | A search summary of PayPal's UAE merchant page gives 3.0% for the UAE region | same official page, via search summary | Unverified |
| Withdrawal to a UAE bank | Free above AED 750, AED 11 below (search summary of the official page) | same | Unverified |
| Refunds | Issuing a refund is free; the original fee is not returned (PayPal business fees page, other-fees table, via search summary) | same | Unverified |
| Webhooks, orders, capture | As documented: Orders v2, `PayPal-Request-Id` for idempotency, verification by `POST /v1/notifications/verify-webhook-signature`, retries "up to 25 times over 3 days" | https://developer.paypal.com/api/rest/webhooks/ (last updated 3 August 2026); https://developer.paypal.com/api/rest/webhooks/event-names/ (30 November 2026) | Verified, official |

Consequences of "no AED": PayPal charges the same price **in US dollars at
the peg** (AED 3.6725 to the dollar), the page says so beside the button,
the buyer's bank may add its own fee, and the money has to be converted
back to dirhams to reach a UAE bank account.

### Muse's desk check, against the pages

| Claim | Verdict |
|---|---|
| Ziina 2.6% + AED 1 | Confirmed on Ziina's business help page (29 June 2026), with the conflict above. |
| Ziina: start with Emirates ID only | Confirmed for the Professional account ("no Trade License is required to get started"). |
| Ziina: AED 50,000 a month until trade-licence verification | Confirmed (Professional limits, 16 November 2026). |
| "An older page still asked for a licence" | That is the Verified Business tier, and the Terms' rule that selling needs a business-type account. Professional is the tier without one. |
| Stripe, Telr, PayTabs | Not checked: the owner chose Ziina and PayPal. |

## 2. What a pack nets

Worked out by `lib/payments/fees.ts` (the unit test pins the Ziina row).
Fees only: no hosting, AI cost or tax on our own income.

| Provider and case | AED 29 | AED 59 | AED 99 | Launch AED 14.50 | Launch AED 29.50 | Launch AED 49.50 |
|---|---|---|---|---|---|---|
| Ziina, UAE card, VAT inside the fee | AED 27.25 (94.0%) | AED 56.47 (95.7%) | AED 95.43 (96.4%) | AED 13.12 (90.5%) | AED 27.73 (94.0%) | AED 47.21 (95.4%) |
| Ziina, UAE card, VAT on top of the fee | AED 27.16 (93.7%) | AED 56.34 (95.5%) | AED 95.25 (96.2%) | AED 13.05 (90.0%) | AED 27.64 (93.7%) | AED 47.10 (95.2%) |
| Ziina, international card (+1.5%) | AED 26.81 (92.4%) | AED 55.58 (94.2%) | AED 93.94 (94.9%) | AED 12.91 (89.0%) | AED 27.29 (92.5%) | AED 46.47 (93.9%) |
| PayPal, payer in the UAE (UNVERIFIED rate) | AED 26.11 (90.0%) | AED 54.22 (91.9%) | AED 91.70 (92.6%) | AED 12.52 (86.3%) | AED 26.58 (90.1%) | AED 45.32 (91.6%) |
| PayPal, payer abroad (UNVERIFIED rate) | AED 25.83 (89.1%) | AED 53.64 (90.9%) | AED 90.74 (91.7%) | AED 12.38 (85.4%) | AED 26.29 (89.1%) | AED 44.84 (90.6%) |

PayPal's dollar prices at the peg: USD 7.90, 16.07 and 26.96; launch USD
3.95, 8.03 and 13.48. The PayPal rows assume 3.4% or 4.4%, a USD 0.30 fixed
fee and 3.0% to convert to dirhams, all unverified, and leave out the AED 11
charge on a withdrawal under AED 750.

**What the table says.** The fixed AED 1 is 6.9% of the launch Starter by
itself: at AED 14.50 Ziina keeps about 9.5% and PayPal about 14%. The launch
Job Hunter nets more than twice the launch Starter (AED 27.73 against 13.12)
for about the same fee in dirhams. **Lead the launch with Job Hunter** (it is
already marked "Most popular"), and keep the launch Starter as the low step
in, not the hero. PayPal costs about 4 points more than Ziina on every row.

## 3. What is built

| Piece | Where | State |
|---|---|---|
| Prices, credits, spends, the dated offer | `lib/credits/pricing.ts` | Built. One place. The launch offer has NO start date yet, so no offer can show. |
| Ledger arithmetic: lots with a 12-month expiry each, spends take the soonest-expiring lot, refunds cancel their spend, reversals take only what is left, never below zero | `lib/credits/ledger.ts` | Built, tested |
| Ledger on the server: idempotent grant, spend, refund, reversal; no overdraft without a transaction | `lib/server/credits.ts` | Built, tested |
| Provider interface | `lib/payments/provider.ts` | Built |
| **Ziina adapter (primary)**: hosted payment page, status, webhook HMAC check, optional address list. Every request sends `test: true` | `lib/payments/ziina.ts` | Built against the documented API. **Never run against a real Ziina account.** |
| **PayPal adapter (secondary)**: Orders v2 in USD, capture on return, webhook verified by asking PayPal. Sandbox host only | `lib/payments/paypal.ts` | Built against the documented API. **Never run against a real sandbox app.** |
| Checkout: start, settle (the only place credits are granted or taken back), webhook | `lib/server/checkout.ts` | Built, tested with stand-in providers |
| Routes: balance, start checkout, return, webhook per provider | `app/api/credits/*` | Built. 404 while the switch is off |
| The `/credits` page: what is free, balance and expiry reminder, three packs, card then PayPal, what credits pay for | `components/credits/CreditsPage.tsx` | Built, checked at 1280 and 390 px |
| Migration | `supabase/migrations/20261221_karak_credits.sql` | Written, not applied |
| Analytics | `trackCredits()` in `lib/analyticsEvents.ts` | Built; not in GTM |

**Paid means:** this server asked the provider, with its own secret, and the
provider said "paid" for the amount and currency this server had asked for.
A webhook or a return address is only a reason to ask. One ledger line per
payment, with a unique reference, so the return page, the webhook and a
replayed webhook together grant once (tested).

## 4. What is NOT built (each is its own piece of work)

| From the locked design | State | Why |
|---|---|---|
| Spend gates on tailor, cover letter, LinkedIn message, job pack, bullet fix, premium templates | **Not wired.** `credits.spend()` and `refundSpend()` exist and are tested; no route calls them. | Wiring them changes five live or held AI routes and their screens, and the held stack (#96, #97, #99) rewrites several of those. It should land after the merges, in one pass. |
| The one free AI tailor trial | Not built | Part of the gates. |
| Insufficient-balance state on each tool | Not built | Part of the gates. The `/credits` page is where it will send people. |
| Dashboard (applications with status, score before and after, master CV kept) | Not built | "Your applications" exists on JD Match; the dashboard is a new screen on top of it. |
| Email magic link | **Not built: the existing 6-digit code is reused.** | Accounts already sign in by a code sent by email. A link is a second way in with its own risks (link scanners spend one-time links). Say if you want it anyway. |
| Account data export | Not built | Deletion exists and removes the ledger and payments with the account (tested). |
| Refund button for us, or a refund flow for the buyer | Not built | A refund is made in the provider's own dashboard; the next status check or webhook takes the remaining credits back (tested). |
| Premium templates | Do not exist | Nothing to unlock yet. |
| Expiry reminder by email | Not built | The page shows it; no email is sent. |
| Live payments | Deliberately impossible | See the next section. |

## 5. Test mode, and why live is not a variable

`PAYMENTS_MODE` must be exactly `test` for a checkout to start or a webhook
to act. There is no `live` value. Ziina requests carry `test: true` from one
line of code with no other branch; PayPal calls `api-m.sandbox.paypal.com`
and the live host does not appear in the file. A unit test fails on either
changing. Going live is a small code change, reviewed on its own, after the
checklist below: it should never be possible by editing a setting.

## 5a. Ziina: what Abdullah sets, and what happens then (added 21 Dec, late)

Abdullah has a Ziina account and holds the API key. **The key is never
pasted into a chat, a file, a commit or a log.** It goes into the hosting
environment (Vercel → the app project → Settings → Environment Variables),
for **Preview** first.

| Variable | Value | Needed for |
|---|---|---|
| `ZIINA_API_TOKEN` | The Ziina API key. Server-side, NOT `NEXT_PUBLIC_`. Mark it Sensitive in Vercel. | Ziina to be offered at all |
| `PAYMENTS_MODE` | `test` (the only value that does anything) | any checkout to start |
| `NEXT_PUBLIC_KARAK_CREDITS` | `1` | the pages and routes to exist (leave unset until the owner's yes) |
| `NEXT_PUBLIC_PRO_ACCOUNTS`, `NEXT_PUBLIC_APPLICATION_PACK` | `1` (already set in production) | sign-in |
| `ZIINA_WEBHOOK_SECRET` | optional. A secret of your choosing, the same one given to Ziina when a webhook is registered | only if a webhook is registered; not needed for payments to work |
| `ZIINA_ENFORCE_WEBHOOK_IPS` | optional, `1` | refuse webhooks from addresses not on Ziina's list |
| `NEXT_PUBLIC_KARAK_LAUNCH_START` | optional, `YYYY-MM-DD` | the launch offer (part 2) |

Changing a `NEXT_PUBLIC_` variable needs a new deployment; the others take
effect on the next deployment too. With `ZIINA_API_TOKEN` unset, Ziina is
simply not offered and nothing is sent (tested).

**What the code does with the key.** Every request to Ziina is made by the
server with `Authorization: Bearer <key>` and `test: true`. The amount is
the pack's price in fils from `lib/credits/pricing.ts` (2900, 5900, 9900;
half during a dated offer). The person is sent to Ziina's `redirect_url`.

**When credits are granted.** Only when this server has itself fetched
`GET /payment_intent/{id}` and the answer is `completed` with the amount and
currency this server asked for. Coming back to the success address grants
nothing by itself (tested: five visits, no credits). The grant is one ledger
line per payment, and one Ziina intent can belong to only one payment of
ours, so the success address, the re-check and any webhook together grant
once (tested).

**The states a person sees** (all on `/credits`, none grants anything):

| What happened at Ziina | The page says | Then |
|---|---|---|
| completed, right amount | "Payment received. Your credits are in your balance." | |
| still pending | "Your payment is still being confirmed…" with a **Check again** button | The balance page asks Ziina again each time it loads (payments of the last day, three at most), so it ends with no webhook |
| cancelled | "You left the payment page. Nothing was charged." | The pay buttons are right there |
| failed | "The payment did not go through and you were not charged. You can try again." | same |
| completed for another amount or currency | treated as failed; nothing granted, however often asked | |
| Ziina unreachable | "still being confirmed"; found on the next look | |

**Still never done:** a real call to Ziina. The first one is step 4 of the
checklist, on a Preview deployment, with a Ziina test card. Two things to
watch on that first run: that the status of a paid test intent really reads
`completed`, and that `amount` comes back as a number in fils (the code
refuses anything else, so the failure would be "no credits", never "wrong
credits").

## 6. Refunds and chargebacks: the plan

- **A generation fails:** its credits go back by themselves (`refundSpend`,
  once per generation).
- **A buyer asks for a refund:** the owner refunds in Ziina (within 60 days,
  no refund fee, the original fee is not returned) or PayPal. The provider's
  next status then reads "refunded" and `settle()` takes back what is left of
  that purchase's credits. Credits already spent are not clawed back and the
  balance never goes below zero. Policy to decide: full refund only while no
  credit of the pack is spent, or pro rata.
- **A chargeback or dispute:** the same reversal, on PayPal's
  `CUSTOMER.DISPUTE.CREATED` or a refunded status. Ziina sends only
  payment-intent events (its two webhook pages disagree on refund events),
  so for Ziina a disputed payment is caught only when its status is asked
  again: **add a daily re-check of recent paid payments before going live.**
- **Not handled yet:** a partial refund (treated as a full reversal of what
  is left).

## 7. Privacy wording draft (for the owner; NOT published)

> **Buying credits.** Credits are optional and bought once; nothing renews.
> To buy them you sign in with your email address. We store: your email
> address; a list of your credits (what you bought, what you spent them on
> by kind, and when they expire); and, for each payment, which pack it was,
> the amount, the date, whether it succeeded, and the payment provider's
> reference number for it. We do not receive or store your card number,
> your card's name or your billing address: you type those on the payment
> provider's own page (Ziina, or PayPal). Those providers handle your
> payment under their own privacy policies. We keep payment records for as
> long as the law requires for accounts [period to be confirmed with an
> accountant], and your credit list for as long as your account exists.
> Deleting your account deletes your credits and our record of your
> payments from our systems; the payment provider keeps its own record. We
> never send your CV, the job ads you paste or your email address to a
> payment provider or to our analytics.

Two sentences in it need a decision, not just wording: the retention period
for payment records (deleting them with the account, as built today, may be
shorter than bookkeeping rules allow), and whether unused credits are
refunded when an account is deleted.

## 8. Switch-on checklist (in order; none is done)

1. Owner's yes.
2. Ziina: open a **Professional** account in the owner's name; ask Ziina in
   writing that prepaid usage credits for our own software are allowed; read
   the real rate in the app.
3. PayPal (if wanted): a sandbox app first; read the official UAE fee page
   in a browser and replace the unverified figures in `lib/payments/fees.ts`.
4. Run one test payment per provider end to end against the real test
   accounts (this has never been done): create, pay with a test card, come
   back, see the credits; then replay the webhook and see nothing change.
   Confirm for Ziina whether test payments call the webhook and how the
   signature's key is encoded.
5. Apply `supabase/migrations/20261221_karak_credits.sql`.
6. In Vercel (never in the repository): `PAYMENTS_MODE=test`, the provider's
   TEST token and webhook secret, then `NEXT_PUBLIC_KARAK_CREDITS=1` on a
   **preview** first.
7. Set the launch offer's first day in `lib/credits/pricing.ts`
   (`startsOn`); the last day is 31 January 2027.
8. Privacy policy on www (section 7), and a terms / refund page: a paid
   product needs one.
9. GTM: triggers and tags for `pricing_view`, `checkout_started`,
   `checkout_completed`, `checkout_pending`, `checkout_failed` (parameters
   `variant`, `rail`, `outcome`: all three keys already exist).
10. The spend gates and the dashboard (section 4): without them credits can
    be bought and not spent. **Do not sell before they exist.**
11. The daily re-check of recent Ziina payments (section 6).
12. The live-mode change, reviewed on its own.
13. Vercel: a paid product on the Hobby plan breaks its terms; move to Pro
    at the first sale (owner's standing decision).

The 60-day paid test and its kill bar start at switch-on, not at this build.

## 9. Checks

- typecheck clean, lint at the cap (11), `npm test` 6 suites pass. New:
  `lib/credits/credits.test.ts` (ledger, prices, the dated offer, net per
  pack, no fake was-price) and `lib/payments/payments.test.ts` (test mode
  only, Ziina signature, checkout with stand-in providers, webhook replay,
  amount mismatch, another person's payment, refund, switched off).
- `npm run smoke:credits`: 64 checks with the switch on at 1280 and 390 px
  (the page's calls are answered by the check), 6 with it off (the page and
  every route answer 404, the builder mentions no credits).
- `smoke:builder` passes on a switch-off build: the free journey is as it was.
- **Not done:** any call to Ziina or PayPal; a real phone; a screen reader.
