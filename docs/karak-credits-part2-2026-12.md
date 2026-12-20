# Karak Credits, part 2: spend gates, dashboard, pricing (built 21 Dec 2026, NOT released, switch OFF)

Branch `karak-gates`, stacked on `karak-credits` (draft #108). Part 1 is
`docs/karak-credits-2026-12.md`: the ledger, the providers, the fee tables.
**Nothing here is switched on. No provider was called, no key exists, no
account was created.**

## 0. Read this first: the "locked decisions" did not reach this session

The brief says "Decisions above locked" and "Refund/deletion per decisions".
The text of those decisions was not in what was pasted. Everything below
that depended on one uses the cautious reading, kept in ONE file so each is a
one-line change (`lib/credits/policy.ts`, and the sentences on screen are
built from it):

| Question (from #108's "Needs Abdullah") | Default used here | Where to change it |
|---|---|---|
| Refund policy | Full refund within 14 days while no credit of the pack is spent; done by hand in the provider's dashboard | `REFUND_POLICY` |
| Unused credits when an account is deleted | Lost, after a plain warning in the delete question | `DELETION_POLICY.unusedCredits` |
| Our payment records when an account is deleted | Deleted with the account (as #108 built it) | `DELETION_POLICY.paymentRecords`; "kept without identity" needs a migration change |
| Magic link or the 6-digit code | The existing code is kept | not built |
| The launch offer's first day | Not set: no offer shows | `NEXT_PUBLIC_KARAK_LAUNCH_START` in the deployment |

If the real decisions differ, say which and they are changed before anything
else.

## 1. What is charged, and what is not

| Thing | With the switch on |
|---|---|
| Building a CV, every template, PDF and Word downloads, the checker | **Free. No credits code is on any of these paths** (a test fails if a builder, export or checker file imports it). |
| Tailor my CV (`/api/tailor`) | The first one is free (the trial). After that 1,000 credits, or 1,200 as a job pack. |
| Job pack | 1,200: the tailoring, plus one cover letter and one recruiter message for that job at no further charge. |
| Cover letter, LinkedIn message (the free tools) | **Free as before, inside their daily allowance.** When the allowance is used, a button offers one more now for 300 / 200 credits. Nothing free was removed. |
| AI bullet-fix session (100) | **Not wired.** The feature it prices is the AI fix on held draft #96, which is not on this branch. The gate accepts the action; one line in `/api/fix-rewrite` connects it after the merge. |
| Premium template (500) | **Not wired: no premium template exists.** All 14 stay free. The pricing page does not list a price for these two (`SPEND_ON_SALE`). |

**A product point to confirm.** The locked list has both "free tools" and
"cover letter 300 / LinkedIn 200". The cover letter and message a pack links
to ARE the free tools. Charging for them there would have put a price on
something free today, which the brief forbids. So credits buy "one more,
now" past the free daily allowance, and the pack includes one of each. If
the intent was that a letter written from a job application always costs
300, that is a different build and a paywall on a free tool: your call.

**Also true today and changed by the switch:** tailoring is free on
production now (6 a day). With the switch on it is one free, then paid. That
is the locked design; it is the one place where something free today stops
being free.

## 2. The spend gate (`lib/server/spendGate.ts`)

One place decides free, trial, paid, covered-by-a-pack or refused, and the
same place gives back what was taken. The three AI routes each gained one
line: `if (KARAK_CREDITS_ON) return gated(...)`. Off, they run as they did.

- **The browser never sends a price.** It sends which action and an id for
  this one attempt (`x-credits-action`, `x-credits-ref`); the server looks
  the price up. A route can only be asked to charge its own actions.
- **Charge first, refund on anything but a usable result.** The model call
  costs money either way, and a charge after the fact could be dodged by
  closing the tab. Any answer that is not a 200 (a failure, a timeout, "nothing
  to change", a bad request, the rate limit) gives everything back before the
  answer leaves: the credits, the pack's included part, or the trial.
- **A used id is refused, not honoured.** Otherwise a finished, paid result
  could be replayed with a broken body and refunded.
- **Paid requests are outside the free daily allowance** and have their own
  ceiling (60 a day per address) so a stolen session cannot run up model
  calls without limit.
- **Refusals** are 401 `sign_in_needed` or 402 `credits_needed` with the
  price and the balance. On screen: "This costs 1,000 credits. You have 300.
  Nothing was charged. Your CV and its downloads stay free." The button is
  never disabled; the price is shown above it before it is pressed.

### The free tailoring trial

- With no account: one per address per year, kept in the rate limiter's
  store (the address is the key, as for the rate limits; nothing else).
- Signed in: also remembered on the account (`pro_credit_marks`), so a new
  address does not bring it back.
- A trial whose tailoring failed is given back.
- Honest limits: people behind one shared address (an office, a campus)
  share one trial; someone who changes address gets another. If the store is
  unreachable there is no trial (it fails closed) and the person sees the
  price. Tracking it without an account cannot be made stronger without a
  cookie or a sign-in.

### Auto-refund proof (unit tests, `lib/server/spendGate.test.ts`)

| Case | Result |
|---|---|
| Paid tailoring fails | balance 3,000 → 2,000 → 3,000; one refund line; a second refund attempt changes nothing |
| Paid tailoring works | stays at 2,000 |
| Job pack's tailoring fails | 1,200 back in full |
| Pack's included letter fails | the inclusion is restored and can be used again |
| Trial fails | the trial is available again |
| Replay of a charged id | refused (400), balance unchanged |
| Not enough credits | refused, no line written, balance said |
| Wrong action for the route, malformed id | refused, nothing charged |

## 3. Dashboard (`/dashboard`, 404 while off)

One screen, phone first: "Tailor for a new job" (the one primary button),
balance with Top up and the expiry reminder, then a card per saved
application: role, date saved, "tailored copy, N changes", the match score
before → after when both were recorded, a company field, and four statuses
(Applied, Interview, Offer, Rejected) set with one tap and cleared with a
second.

- **Storage is server-side only** (`pro_application_tracking`), beside the
  saved application and keyed by its id. Nothing about a status is kept in
  the browser (owner's rule of 6 Dec).
- **The main CV is never written from the dashboard.** The file imports no
  CV store, export or builder code (a test), and the browser check compares
  the stored CV byte for byte before and after every tap. A status change
  does not rewrite the saved application either (a test).
- Downloads stay where they are: each card links to "Your applications" on
  JD Match, which has the page's one download function.

**Not done, and it matters for "master immutable":** on JD Match, accepting
a tailoring plan still writes the kept changes into the CV in the builder,
as it does on production today (the card says so: "Accepting the changes
updates the CV in your builder"). The application keeps its own copy, but the
main CV does change at that moment, by the person's own Accept. Making
tailoring save only a copy changes what Accept means in a 2,400-line panel
that held drafts #96, #97 and #99 all edit. It should be its own change
after the merge. Until then "your main CV is never overwritten" is true of
the dashboard, not of tailoring, and must not be promised more widely.

**Score before / after** is recorded from the next accepted pack onward (two
numbers, sent once the account holds the application). Applications saved
before the switch show no score.

## 4. Pricing page (`/credits`)

- "Free, and staying free": six lines, above the packs (`FREE_LIST`).
- Job Hunter is the hero: first, full width, larger price, the page's one
  primary button. Starter and Pro sit under it with secondary buttons.
- The launch offer is dated configuration: the first day is
  `NEXT_PUBLIC_KARAK_LAUNCH_START` (YYYY-MM-DD, Dubai time), the last day 31
  January 2027 in `lib/credits/pricing.ts`. Unset, or not a real date: no
  offer. Set, the page shows the launch price, the full price crossed out
  and "Launch offer: 50% off until 31 January 2027. Then AED 59." The server
  charges from the same value.
- Prices are listed only for what can be bought today.
- The refund rule and "Not having credits never stops you building or
  downloading your CV" are on the page.

### No fake was-price: the proof

`spendGate.test.ts` ("NO FAKE WAS-PRICE") fails on any of these in the six
credits screens and wording files: a typed AED price, a typed percentage, a
typed credit amount, "was AED", "save N", "worth AED", "usually AED", more
than one `<s>` element, or an `<s>` that is not inside `q && q.offer &&`.
The same search by hand:

```
grep -rnE "was AED|<s>|<s |% ?off|save [0-9]|worth AED|usually AED" components/credits components/dashboard lib/credits
```

returns two lines outside the tests, both in `CreditsPage.tsx`: line 207,
the single `<s … data-full-price>` (inside the live-offer condition,
printing `formatAed(q.fullMinor)`), and line 214, the offer sentence built
from `{q.offer.percentOff}% off`. The crossed-out figure is the pack's real price and the price it returns to on
1 February.

## 5. Refund, deletion, privacy

Rules: section 0. In the product: the refund sentence is on the pricing
page; the delete-account question adds "Your 1,300 unused credits are
deleted with it and are not refunded." when there are any; deleting an
account removes the ledger, the marks, the tracking notes and our payment
rows (a test).

**Privacy wording, addition to the draft in part 1 (for the owner; NOT
published):**

> **Your applications page.** If you are signed in, we also store what you
> note about each saved application: its status (applied, interview, offer
> or rejected), a company name if you type one, and the match score before
> and after tailoring. These are deleted with the application or with your
> account.
>
> **The free tailoring.** To give each person one free tailored CV, we keep
> a note that it was used: against your account if you are signed in, and
> otherwise against the internet address the request came from, for up to
> 12 months. Nothing else is kept with it.
>
> **Refunds.** [The refund sentence, once the policy is confirmed.] Unused
> credits are not refunded when you delete your account. [Confirm.]

The second paragraph is new: an address kept for a year is longer than the
"held briefly" the policy says of rate limits today. It needs the owner's
yes and the policy line before the switch goes on, or the trial must be
account-only.

## 6. Analytics (categorical only; nothing published in GTM)

| Event | Parameters | Values |
|---|---|---|
| `pricing_view` | none | |
| `checkout_started` | `variant`, `rail` | pack id; `ziina` / `paypal` |
| `checkout_completed`, `checkout_pending`, `checkout_failed` | `rail`?, `outcome` | the return word |
| `credits_spent` | `action`, `context` | `trial`, `tailor`, `job_pack`, `cover_letter`, `linkedin_message`; balance band `none` / `under_1000` / `1000_to_4999` / `5000_plus` |
| `credits_refused` | `action`, `outcome` | action; `sign_in` / `top_up` |
| `dashboard_action` | `action`, `outcome`? | `view`, `tailor_new`, `top_up`, `status`, `company`, `open_application`, `open_master`; for `status` the status chosen or `cleared` |

Never sent: an email address, a job ad, CV text, a company, a title, a
balance as a number, a price, a payment or generation id. The browser check
searches every event for each of these.

**GTM list for the owner (do not publish until switch-on):** one trigger
for the eight event names above (custom event, regex
`^(pricing_view|checkout_(started|completed|pending|failed)|credits_(spent|refused)|dashboard_action)$`),
one GA4 event tag on it sending `variant`, `rail`, `outcome`, `action`,
`context`. All five Data Layer Variables already exist. No new key was
added to `PARAM_KEYS`. `credits_refused` is an addition to the brief's list:
it is the only way to see how many people met the price and stopped.

## 7. Checks

- typecheck clean; lint at the cap (11); `npm test` 6 suites pass. New:
  `lib/server/spendGate.test.ts`, 37 tests (the trial, each price, refund,
  replay, the pack, the free tools, no download path knows credits, the
  was-price search, the dashboard's notes, switched off).
- Three older tests pinned source lines this change touches: one line was
  restored verbatim (`shared.test.ts`), two pins were updated
  (`tailor/route.test.ts` to the new rate-limit line; #108's own "no free
  screen imports credits" now names the nine gated files and still fails on
  any other).
- `npm run smoke:gates`: **152 checks** with the switch on at 1280 and 390
  px (dashboard, pricing, trial, not enough credits, signed out, paid pack
  and its covered letter, the cover letter tool free and then with credits;
  with not enough credits the builder's PDF still downloads).
  `npm run smoke:credits`: 64.
- Switched off (pack and accounts on, credits off): `smoke:gates` off-run
  passes (dashboard and tracking route 404, no cost line, no credits header
  on any request, no credits event), `smoke:pack` passes, and
  `smoke:credits` off passes. On a plain build `smoke:builder` passes.
- Screenshots: `_cowork/karak-credits-2026-12/part2/` (dashboard, pricing,
  pricing with a dated offer, insufficient balance, the tailor choice, the
  letter's credits option; phone and laptop).
- **Not done:** any call to Ziina, PayPal or the model through these gates;
  the real rate-limiter store for the trial (the trial's logic is tested
  with a stand-in); a real phone; a screen reader.

## 8. Conflicts with held drafts #96, #97, #99

Checked with `git merge-tree` against each branch (nothing merged):

| Draft | Conflicts | Note |
|---|---|---|
| #96 `checker-3b` | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` | Both append at the end of the events file: keep both blocks and mind the closing brace. `JdMatchPanel.tsx` merges cleanly. |
| #97 `experience-4b` | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` | Same. |
| #99 `tools-6c` | `COWORK_CHANGELOG.md` only | The text merges cleanly, but #99 adds a second way to write a letter (from a typed summary) in the same panel and hook this change edits: after the merge, typecheck, and give that path the same `UseCredits` option or it has no "one more with credits". |

After #96 merges: connect `bullet_fix_session` in `/api/fix-rewrite` (one
`gated()` line and `"fix_rewrite"` in the gate's route list), then add it to
`SPEND_ON_SALE`.

## 9. Switch-on checklist (replaces section 8 of part 1; none is done)

1. Owner's yes, and the real decisions for section 0.
2. Ziina Professional account; Ziina's written answer on prepaid credits;
   read the real rate in the app.
3. PayPal sandbox app, if wanted; read PayPal's UAE fee page in a browser
   and replace the unverified figures.
4. One test payment per provider, end to end, against the real test
   accounts (never done). Replay the webhook: nothing changes.
5. Apply both migrations, in order: `20261221_karak_credits.sql`,
   `20261222_karak_gates.sql`.
6. Decide "master immutable" for tailoring (section 3) and the cover
   letter / message question (section 1).
7. After the held stack merges: resolve the conflicts above, connect the
   bullet-fix gate, run `smoke:gates`, `smoke:pack`, `smoke:account`,
   `smoke:builder` on the merged tree.
8. Privacy policy on www: part 1's section 7 plus section 5 here, with the
   trial's address paragraph. A terms and refund page.
9. In Vercel, on a **preview** first: `PAYMENTS_MODE=test`, the provider's
   TEST token and webhook secret, `NEXT_PUBLIC_KARAK_CREDITS=1`. Try the
   trial, a refusal, a paid tailoring, a forced failure (see the refund),
   the dashboard, on a real phone.
10. GTM: the trigger and tag of section 6.
11. Add "My applications" and "Credits" links where people will find them
    (today the two pages are reached only from each other and from a
    refusal: there is no link in the builder or on www, on purpose while
    held).
12. The home page card on www and the pack's wording say nothing about
    price today. With the switch on, tailoring has one: the card and the
    intro line on `/jd-match` need a truthful sentence in the same release.
13. `NEXT_PUBLIC_KARAK_LAUNCH_START` on the launch day.
14. The daily re-check of recent Ziina payments (part 1, section 6).
15. The live-mode change, reviewed on its own. Vercel Pro at the first sale.

The 60-day paid test and its kill bar start at switch-on, not at this build.
