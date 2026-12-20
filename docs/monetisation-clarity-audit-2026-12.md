# Monetisation clarity audit (21 Dec 2026, report only)

No price, paywall or payment code was changed. This lists every place money
is mentioned or asked for, what is shown there, which click is counted, and
what can and cannot be worked out about revenue per 1,000 exports.

**I did not read GA4, Ko-fi, PayPal or the cost log for this.** Every number
that needs one of them is a blank to fill, with where to read it. No figure
below is invented.

## 1. Where money appears today

### On the app (app.makemycv.ae)

| # | Surface | What the person sees | Price shown | Goes to | Click counted as |
|---|---|---|---|---|---|
| A1 | Card after a download (`DownloadSupportCard`) | On some downloads, a line asking for a karak, with a cup row | None (Ko-fi cannot be pre-filled) | Ko-fi | `tip_click { rail: kofi, context: post_export }` |
| A2 | Same card, other downloads | A line about the paid human review (only while the review is switched on) | "from AED 79" on the destination | www `/human-cv-review` | `cta_click`, `cta_id=human_review_post_export` |
| A3 | Under a checker report (`HumanReviewLine`) | One line offering a person to read the CV | "human review from AED 79" | www `/human-cv-review` | `cta_click`, `cta_id=human_review_post_checker` |
| A4 | Under a checker report (`PostReportTipJar`) | The tip jar. Not drawn while A3 is on | None | Ko-fi / PayPal | `tip_click { rail, context: post-ats-check }` |
| A5 | Builder footer, report footer | "Support" link | None | www `/support` | not counted as a click id |
| A6 | An AI limit message (429) | "Support MakeMyCV" link beside "you've used your … for now" | None | www `/support` | not counted |
| A7 | JD Match, pack price question (`NEXT_PUBLIC_PACK_PRICE_TEST`) | "Which would you choose?" and says it is not on sale | AED 19 for 3 packs, AED 49 for 10 | nowhere (a question) | `pack_price_view`, `pack_price_choice { outcome: three / ten / none }` |

### On the site (www.makemycv.ae)

| # | Surface | What the person sees | Price shown | Goes to | Click counted as |
|---|---|---|---|---|---|
| S1 | `/support` | "Buy us a karak", a picker of 1, 3 or 5 karaks, then "Buy us N karaks"; "Tip via PayPal instead" | Karaks, not a currency amount on our page; the amount is chosen on Ko-fi | Ko-fi, PayPal.me | `tip_click { rail, context }`; the picker also sends `cups` |
| S2 | `/human-cv-review` | Three packages and how to order (copy a message, send it with the CV by LinkedIn or email; pay on PayPal) | **AED 79** review (USD 21.51), **AED 149** rewrite (USD 40.57), **AED 200** CV + LinkedIn (USD 54.46) | LinkedIn / email, then a PayPal request by hand | `cta_click` with `human_review_copy`, `human_review_linkedin`, `human_review_email` |
| S3 | Checker landing, "pricing" block | Says the checker and builder are free, with "leave a tip" | None | `/support` | the tip link is not counted; the two buttons beside it are (`checker_pricing_*`) |
| S4 | Footer | Support link | None | `/support` | not counted |

### What is NOT a paid surface

There is no checkout, no paywall and no credit balance anywhere. `isPro` is
forced on; the coupon code and the credit ledger are parked code that nothing
writes to. "Free" on the buttons is true.

## 2. Is it clear to a visitor?

| Question a visitor could ask | Is it answered where they would ask it? |
|---|---|
| Is the CV builder really free? | Yes: hero ("Free — no sign-up, no watermark"), every build button, the checker's pricing block. |
| Will I be asked to pay to download? | Answered by behaviour (the download just happens) and on the home page. Not said on the Review step itself, where the worry is highest. The CTA draft (#101) adds "no watermark" to the button; "free" is not on it. |
| What is a "karak" in money? | **Not answered on our pages.** `/support` talks in karaks; the amount appears only on Ko-fi. The FAQ says tips can be in AED. |
| What does the human review cost and who does it? | Price: yes, three packages with AED and USD. Who: a person reads it; the page does not name them (owner's decision). |
| How do I pay for the review? | By a PayPal request after sending the CV. Said on the page. There is no order form or status. |
| Are AI features limited? | Only when the limit is hit, and the message then points at `/support`. That can read as "pay to continue", which is not what it means: tipping does not lift a limit. |
| What will "packs" cost? | Asked as a question on JD Match when that test is on, and labelled "not on sale". |

**Three clarity gaps**, none fixed here (they are wording or product calls):

1. The AI limit message sits beside a support link (A6). Either say "tipping
   does not lift this limit" or move the link.
2. A karak has no stated value on `/support` (S1).
3. Three prices in two currencies for the review (S2) with a manual payment:
   fine at today's volume, but nothing records an order.

## 3. Revenue per 1,000 exports: what exists and what is missing

The number: **(money received in a period ÷ CV exports in the same period) × 1,000**.

### What exists

| Piece | Where it is | Quality |
|---|---|---|
| CV exports | GA4 key event `cv_export` (one per file; PDF and Word; builder and JD Match) | Good since 31 Oct 2026. Consent: EU/UK/CH visitors who decline are not counted, so exports are under-counted by an unknown share. |
| Clicks on a tip link | GA4 `tip_click` by `rail` and `context` | Good. A click is not a payment. |
| Karaks chosen on `/support` | `cups` on that click | The intent before leaving for Ko-fi; not the amount paid. Check that `cups` reaches GA4 (it needs its own variable in GTM). |
| Clicks towards the human review | GA4 `cta_click` with the five `human_review_*` ids | Good. A click is not an order. |
| Pack price answers | GA4 `pack_price_choice` | Only when the test is on. Stated preference, not revenue. |
| AI cost | Supabase `ai_usage` (one anonymous line per AI request, since 11 Dec 2026) | Good for cost per day and per feature. Estimated from list prices. |

### What is missing

| Missing | Why it matters | What would close it |
|---|---|---|
| **Money actually received from tips** | The numerator. Lives only in the Ko-fi and PayPal dashboards. | Read both dashboards for the period (owner sign-in). Later: a Ko-fi webhook to a small table (amount, currency, date; no name) is the only way to automate it, and is new stored data: owner's call. |
| **Human review sales** | Same. They are PayPal requests made by hand. | A list kept by hand (date, package, amount) is enough at this volume. |
| **Any link between a payment and an export** | Without it you can say "tips per 1,000 exports" for a period but not "exporters tip X%". | Not possible with Ko-fi as it is: no return address, no amount pre-fill, nothing carried. A checkout of our own would give it; that is a build and a decision. |
| **A purchase event in GA4** | GA4 cannot show revenue, so no report there can divide by exports. | Only with our own checkout. |
| **Net of fees and refunds** | Ko-fi and PayPal take fees; a refund is invisible to us. | From the two dashboards' own reports. |
| **One currency** | Tips arrive in several currencies; the review is priced in AED and charged in USD. | Convert at the dashboard's own rate; state which. |
| **Exports by people who declined analytics** | The denominator is low by that share. | Cannot be recovered; say so beside the figure. |
| **Other costs** | AI cost is logged; hosting, email and domain are not in any table. | Vercel, Resend and registrar invoices. |

### The worksheet

Pick one period (suggest 31 Oct 2026 to the day of the read, the span in
which `cv_export` is reliable). Fill each blank from the place named.

| Line | Source | Value |
|---|---|---|
| a. CV exports | GA4 → Events → `cv_export` → event count | ____ |
| b. Ko-fi received, net of fees | Ko-fi → Payments → date range | ____ (currency ____) |
| c. PayPal tips received, net | PayPal → Activity → filter paypal.me payments | ____ |
| d. Human review sales, net | PayPal requests paid (your list) | ____ (count ____) |
| e. Total received = b + c + d, in one currency | | ____ |
| **f. Revenue per 1,000 exports = e ÷ a × 1,000** | | **____** |
| g. `tip_click` count | GA4 → `tip_click` | ____ |
| h. Paying tips (count) | Ko-fi + PayPal | ____ |
| i. Click-to-tip rate = h ÷ g | | ____ |
| j. AI cost in the period | Supabase `ai_usage`: sum of `est_cost_usd` (only from 11 Dec) | ____ |
| k. AI cost per 1,000 exports = j ÷ a × 1,000 (same dates for both) | | ____ |
| l. Margin per 1,000 exports before hosting = f − k | | ____ |

Lines j to l can only cover 11 Dec onwards. Do not mix that span with the
longer one in line a.

## 4. Decisions for Abdullah / Muse

1. Is "revenue per 1,000 exports from the two dashboards, by hand, once a
   month" enough for now? It needs no build.
2. If not: a Ko-fi webhook into a table (amount, currency, date only) is the
   smallest automation. It stores new data about payments and needs your yes.
3. The AI limit message beside a support link (gap 1): reword, move, or leave?
4. Should `/support` say what a karak is in AED (gap 2)?
