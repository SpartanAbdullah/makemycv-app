# Karak Credits, part 2: spend gates, dashboard, pricing (built 21 Dec 2026, NOT released, switch OFF)

Branch `karak-gates`, stacked on `karak-credits` (draft #108). Part 1 is
`docs/karak-credits-2026-12.md`: the ledger, the providers, the fee tables.
**Nothing here is switched on. No provider was called. The Ziina key is in
the owner's hands only: it is not in the repository, a log or this
document.**

## 0. The owner's decisions (21 Dec 2026), and where each one lives

These replaced the defaults the first version of this branch shipped with.

| # | Decision | Where it is in the code | State |
|---|---|---|---|
| 1 | Refund in full while unspent within 30 days; pro rata for unused credits otherwise; **nothing after 60 days** (added 22 Dec) | `refundDue()`, `refundable()` and `REFUND_POLICY` in `lib/credits/policy.ts`; the sentence on the pricing page | Built, tested at both edges |
| 2 | Deleting an account refunds unused credits pro rata, **for packs bought in the last 60 days**; older credits are deleted with the account and the question says so plainly (22 Dec) | `lib/server/closeOut.ts` writes `refund_due_minor` on each kept payment; `deletionCreditsWarning()` | Built, tested. **The refund itself is made by hand**, from the list at `/admin/refunds` (section 5) |
| 3 | Payment records kept 5 years after deletion (**the period is pending the accountant; the privacy wording is not to be published until then**); account and CV data deleted | `closeOut()` keeps paid rows with `user_id` null; the migration changes the link to "set null"; a sweep removes them after 5 years | Built, tested |
| 4 | Sign-in stays the 6-digit email code | nothing to change | |
| 5 | Launch offer: date set at switch-on, runs 4 weeks, Job Hunter is the hero | `NEXT_PUBLIC_KARAK_LAUNCH_START`; `LAUNCH_DAYS = 28` in `lib/credits/pricing.ts`; `HERO_PACK` | Built, tested |
| 6 | Cover letter and message: free inside the daily allowance, credits buy extra, a job pack includes one each | as built | No change |
| 7 | Accepting a tailoring plan must stop updating the main CV | **Not built, on purpose:** after the merge wave that touches the JD Match panel | Checklist step 7 |
| 8 | Free trial with no account: a hashed address only, 90 days | `lib/server/trialKey.ts`; `RETENTION.trialDays` | Built, tested; privacy line in section 5 |
| 9 | Ziina: the owner has the key; adapter per Ziina's spec; grant only on a server-fetched completed status with a matching amount; test mode only | part 1, section 5a | Built, tested against a stand-in; never run against Ziina |

## 1. What is charged, and what is not

| Thing | With the switch on |
|---|---|
| Building a CV, every template, PDF and Word downloads, the checker | **Free. No credits code is on any of these paths** (a test fails if a builder, export or checker file imports it). |
| Tailor my CV (`/api/tailor`) | The first one is free (the trial). After that 1,000 credits, or 1,200 as a job pack. |
| Job pack | 1,200: the tailoring, plus one cover letter and one recruiter message for that job at no further charge. |
| Cover letter, LinkedIn message (the free tools) | **Free as before, inside their daily allowance.** When the allowance is used, a button offers one more now for 300 / 200 credits. Nothing free was removed. |
| AI bullet-fix session (100) | **Not wired.** The feature it prices is the AI fix on held draft #96, which is not on this branch. The gate accepts the action; one line in `/api/fix-rewrite` connects it after the merge. |
| Premium template (500) | **Not wired: no premium template exists.** All 14 stay free. The pricing page does not list a price for these two (`SPEND_ON_SALE`). |

**Decided (6):** the cover letter and message tools stay free inside
their daily allowance; credits buy one more past it, and a job pack includes
one of each.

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

### The free tailoring trial (decision 8)

- With no account: one per internet address per 90 days. What is stored is a
  keyed hash of the address (`h1_` and 40 hex characters), in the rate
  limiter's store, and nothing else. **The address itself is never written
  for the trial.**
- Why a keyed hash and not a plain one: there are only about four billion
  IPv4 addresses, so a plain hash can be worked back to the address in
  minutes. The hash is keyed with a secret that exists only in the server's
  environment (`TRIAL_HASH_SECRET`, or the database service key when that is
  unset), so the stored value cannot be turned back without it.
- Signed in: also remembered on the account (`pro_credit_marks`), so a new
  address does not bring it back.
- A trial whose tailoring failed is given back.
- Honest limits: people behind one shared address (an office, a campus)
  share one trial; someone who changes address gets another. With no secret,
  or when the store cannot be reached, there is no trial (it fails closed)
  and the person sees the price.
- For accuracy: the existing rate limits of every AI route still key on the
  raw address for their own short windows (minutes to 24 hours), as they did
  before credits and as the policy on www already says. Decision 8 is about
  the trial, and the trial does not add a raw address anywhere.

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

**Decided (7), and deliberately not built yet:** on JD Match, accepting
a tailoring plan still writes the kept changes into the CV in the builder,
as it does on production today (the card says so: "Accepting the changes
updates the CV in your builder"). The application keeps its own copy, but the
main CV does change at that moment, by the person's own Accept. Making
tailoring save only a copy changes what Accept means in a 2,400-line panel
that held drafts #96, #97 and #99 all edit. The owner's decision: accepting
a plan must stop updating the main CV, implemented after the merge wave that
touches the JD panel (checklist step 7). Until then "your main CV is never
overwritten" is true of the dashboard, not of tailoring, and must not be
promised more widely. **Do not switch on before step 7.**

**Score before / after** is recorded from the next accepted pack onward (two
numbers, sent once the account holds the application). Applications saved
before the switch show no score.

## 4. Pricing page (`/credits`)

- "Free, and staying free": six lines, above the packs (`FREE_LIST`).
- Job Hunter is the hero: first, full width, larger price, the page's one
  primary button. Starter and Career Marathon sit under it with secondary buttons.
- The launch offer is dated configuration (decision 5): the first day is
  `NEXT_PUBLIC_KARAK_LAUNCH_START` (YYYY-MM-DD, Dubai time), set at
  switch-on, and it runs four weeks: that day and the 27 after it
  (`LAUNCH_DAYS`). Unset, or not a real date: no offer. Set, the page shows
  the launch price, the full price crossed out and, for a start on 4 January
  2027, "Launch offer: 50% off until 31 January 2027. Then AED 59." The
  server charges from the same value. (Part 1 said "until 31 January 2027"
  as a fixed date; the last day now follows the first.)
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

## 5. Refund, deletion, retention, privacy (decisions 1, 2, 3, 8)

### Refund (30 days in full, 60 days at all)

`refundDue()` in `lib/credits/policy.ts`, counted from the payment to the
millisecond:

- up to day 30 with nothing of the pack spent: **the full amount paid**;
- otherwise, up to day 60: **amount paid × unused credits ÷ credits in the
  pack**, rounded down to a whole fil;
- **after day 60: nothing.** The credits stay usable until they expire at
  12 months. The reason is practical: Ziina cannot send a refund after 60
  days, so a later promise could not be kept through the card;
- never for credits that were used; never more than was paid; a
  launch-price pack refunds from what was actually paid.

| Example | Refund |
|---|---|
| Job Hunter, AED 59, untouched, day 3 | AED 59.00 |
| Job Hunter, AED 59, untouched, day 30 | AED 59.00 |
| Job Hunter, AED 59, 1,000 of 12,000 used, day 3 | AED 54.08 |
| Job Hunter, AED 59, half used, day 60 | AED 29.50 |
| Starter, AED 29, 1,200 of 3,000 used, day 59 | AED 17.40 |
| Starter at the launch price AED 14.50, 2,900 of 3,000 used, day 10 | AED 0.48 |
| Any pack, day 61 or later, used or not | nothing |
| Any pack, all credits used | nothing |

The pricing page says: "Refunds are possible for 60 days after you buy a
pack: in full in the first 30 days if you have not used any of its credits;
otherwise for the credits you have not used, in proportion to what you paid.
After 60 days there is no refund, and your credits stay yours to use until
they expire. Email us and we do it by hand, to the card or account you paid
with."

**Refunds are made by hand** in the provider's dashboard. No code sends a
refund (that would be a live money call). When the provider then reports the
payment as refunded, the next status check takes the remaining credits back.

For the owner to know: Ziina keeps its fee on a refund (part 1), so a full
refund of AED 59 costs about AED 2.53. And a deletion on day 59 leaves one
day to send the refund: the refunds list sorts by that deadline and shows it
in amber inside the last week, red once it has passed.

### Deleting an account

Before the account's rows go, `closeOut()`:

1. works out the refund owed on each paid pack from the ledger and writes it
   on the payment row (`refund_due_minor`);
2. cuts the row's link to the person (`user_id` becomes null) and stamps
   `account_deleted_at`;
3. deletes checkouts that never became a payment (started, failed,
   cancelled).

Then the account, its sign-in sessions, saved applications (with the CV
copies in them), status notes, credit ledger and marks are deleted, at once,
as today. If step 1 fails the account is not deleted and the person sees the
usual "try again": a deletion that silently dropped a refund would be worse.

The delete question says one of three things about credits (the page asks
the server how many of the balance were bought in the last 60 days):

| The credits | The question adds |
|---|---|
| All bought in the last 60 days | "Your 1,300 unused credits are refunded in proportion to what you paid, to the card or account you paid with. We do this by hand after the account is deleted." |
| All older | "Your 1,300 unused credits were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account. Use them first if you want to." |
| Some of each | "Of your 13,000 unused credits, 12,000 are refunded in proportion to what you paid… The other 1,000 were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account." |
| None | nothing |

### The owner's refunds list (`/admin/refunds`)

One page: each refund owed after a deletion, with the amount, what was paid,
the provider and its reference (with a Copy button), the payment date, the
deletion date and the last day the provider can still refund it. "Mark as
paid" asks first ("Yes, I refunded AED 29.50"), records the date and moves
the row to "Marked as paid", where Undo brings it back. **Marking paid sends
no money**: the refund is made in Ziina's or PayPal's dashboard against the
reference. A test payment is labelled as such: nothing to send.

**Who can open it.** There is no admin system in the app, and this does not
start one. It uses the sign-in that exists (the emailed 6-digit code and
its HttpOnly session) and one more check: the signed-in address must be on
`ADMIN_EMAILS`, a list in the hosting environment, server-side only. An
empty or missing list admits nobody. Everyone else, signed in or not, gets
the same 404 as a route that does not exist, with a body that says nothing
about refunds; the page shows "Not found". A change must also come from the
app's own pages and is rate-limited. Nothing is logged about who asked.

That makes the list as safe as the owner's mailbox: whoever can read the
6-digit code sent to an address on the list can open it. What they could do
there is see amounts and provider references and mark rows paid or unpaid.
They could not move money, and there is no person's name, address or CV to
see. If more is wanted later (a second factor, an audit trail of who marked
what), that is a new piece of work; none exists in the app today.

**What it shows:** eleven named columns of `pro_payments` and nothing else.
No email address, name, user id or CV: the account is gone, and the code
reads no other table (a test pins the column list). No analytics event is
sent from the page.

**What it does not cover:** a refund someone asks for by email while keeping
their account. That one is made in the provider's dashboard as before; the
app notices it at the next status check and takes the remaining credits
back. It never appears on this list.

### What a kept payment record holds (5 years, then removed)

Pack, credits, amount, currency, the dates, status, the provider, the
provider's reference, the refund owed and when it was paid. **No email
address, no user id, no name, no card detail, no CV or application.** The
provider's reference does identify the payment at Ziina or PayPal, which
keep their own records under their own policies. Rows are removed 5 years
after the deletion by a sweep that runs whenever any account is deleted
(there is no scheduled job; with very few deletions a row can outstay its
date until the next one. A scheduled sweep is the fix if that matters).

### Privacy wording (draft for the owner; NOT published, and NOT TO BE PUBLISHED until the accountant has confirmed the 5 years)

> **Buying credits.** Credits are optional and bought once; nothing renews.
> To buy them you sign in with your email address. We store: your email
> address; a list of your credits (what you bought, what you spent them on
> by kind, and when they expire); and, for each payment, which pack it was,
> the amount, the date, whether it succeeded, and the payment provider's
> reference number for it. We never receive or store your card number, the
> name on your card or your billing address: you type those on the payment
> provider's own page (Ziina, or PayPal), and they handle your payment under
> their own privacy policies.
>
> **Your applications page.** If you are signed in, we also store what you
> note about each saved application: its status (applied, interview, offer
> or rejected), a company name if you type one, and the match score before
> and after tailoring. These are deleted with the application or with your
> account.
>
> **Refunds.** Refunds are possible for 60 days after you buy a pack. In
> the first 30 days, if you have not used any of its credits, the refund is
> in full. Otherwise we refund the credits you have not used, in proportion
> to what you paid. After 60 days there is no refund; your credits stay
> yours to use until they expire. Email us; refunds go to the card or
> account you paid with.
>
> **Deleting your account.** Deleting your account deletes your email
> address, your saved applications and the CVs in them, your notes and your
> credits, straight away. Unused credits you bought in the last 60 days are
> refunded in proportion to what you paid; older ones are deleted with the
> account, and we tell you so before you confirm. We keep a record of each payment (the pack, the amount, the
> dates and the payment provider's reference number) for 5 years after the
> deletion, because tax and accounting rules require it. That record no
> longer carries your email address or anything else from your account.
>
> **The free tailored CV.** Everyone gets one free AI-tailored CV. To know
> it has been used, we keep a note against your account if you are signed
> in. If you are not, we keep a scrambled code made from your internet
> address, for 90 days. It cannot be turned back into the address, we do not
> keep the address itself for this, and it is not used for anything else.

Check with an accountant that 5 years is the right period for the UAE
entity that will take the money before this is published.

## 6. Analytics (categorical only; nothing published in GTM)

| Event | Parameters | Values |
|---|---|---|
| `pricing_view` | none | |
| `checkout_started` | `variant`, `rail` | `starter` / `job_hunter` / `career_marathon` (stored as `pro`); `ziina` / `paypal` |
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
  `lib/server/spendGate.test.ts`, 65 tests (the trial, each price, refund,
  replay, the pack, the free tools, no download path knows credits, the
  was-price search, the refund sums, what deletion keeps and removes,
  the hashed trial key, the four-week offer, the dashboard's notes, switched
  off). `payments.test.ts` has 14 more for Ziina (part 1, section 5a).
- Three older tests pinned source lines this change touches: one line was
  restored verbatim (`shared.test.ts`), two pins were updated
  (`tailor/route.test.ts` to the new rate-limit line; #108's own "no free
  screen imports credits" now names the nine gated files and still fails on
  any other).
- `npm run smoke:gates`: **202 checks** (22 Dec: the three delete questions and the refunds list, allowed and denied, were added) with the switch on at 1280 and 390
  px (dashboard, pricing, trial, not enough credits, signed out, paid pack
  and its covered letter, the cover letter tool free and then with credits;
  with not enough credits the builder's PDF still downloads).
  `npm run smoke:credits`: 72 (with a pending payment that "Check
  again" then finds paid).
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

1. Owner's yes.
2. Ziina's written answer that prepaid usage credits for our own software
   are allowed; read the real fee rate in the app. (The account exists.)
3. Merge order: the held stack first (#83 → #96 → #85 → #97 and the rest),
   then #108, then #109. Resolve the conflicts of section 8.
4. ~~Apply both migrations~~ **DONE 22 Dec 2026**: `20261221_karak_credits.sql`
   then `20261222_karak_gates.sql`, applied to the production database
   (Preview shares it) on the owner's decision; verified table by table.
   Production still answers 404 on every credits address. A NEW environment
   (another Supabase project) still needs both.
5. **The Preview test, as written out step by step in
   `docs/karak-preview-test-pack-2026-12.md`**: the five Preview-only
   variables (`ZIINA_API_TOKEN` pasted into Vercel by the owner himself,
   `PAYMENTS_MODE=test`, `NEXT_PUBLIC_KARAK_CREDITS=1`, `TRIAL_HASH_SECRET`,
   `ADMIN_EMAILS`), a redeploy of the branch, the test flow with a Ziina
   test card, the ledger it should leave, twelve screenshots for Muse, and
   the rollback. This can be done **before** the merges of step 3, on the
   `karak-gates` preview, and is the first real call to Ziina. **State on
   22 Dec:** variables set, Preview live, migrations applied; what is left
   is the owner's own sitting, starting with "The short test" at the top of
   that document (one Job Hunter purchase, expected balance 12,000), and its
   cleanup.
6. After the merges, repeat the same pack on the merged preview, on a real
   phone too.
7. **Decision 7: accepting a tailoring plan stops updating the main CV.**
   Built after the merge wave that touches the JD Match panel, as its own
   change with its own check. **Not before switch-on is not an option: do
   not switch on until it is in**, or "your main CV is never overwritten"
   stays unsaid everywhere.
8. Connect the bullet-fix gate in `/api/fix-rewrite` (after #96), add it to
   `SPEND_ON_SALE`; give #99's "letter from a typed summary" the same
   credits option. Run `smoke:gates`, `smoke:credits`, `smoke:pack`,
   `smoke:account`, `smoke:builder` on the merged tree.
9. The accountant's word on the 5 years. **Until then the privacy wording
   of section 5 is not published.** After it: the privacy policy on www, and
   a terms and refund page saying the 30 and 60 days.
10. PayPal, only if wanted: a sandbox app; read PayPal's UAE fee page in a
    browser and replace the unverified figures.
11. GTM: the trigger and tag of section 6.
12. (Owner, 22 Dec: the balance pill stays out of the builder and the ATS
    checker permanently; see part 3.) Links to "My applications" and "Credits" where people will find them
    (today the two pages are reached only from each other and from a
    refusal). The home page card on www and the intro line on `/jd-match`
    say nothing about price: with the switch on tailoring has one, so they
    need a truthful sentence in the same release.
13. `ADMIN_EMAILS` in production (one address), and a weekly look at
    `/admin/refunds`: a refund has to be sent within 60 days of the payment,
    so one owed after a late deletion can have only days left. There is no
    reminder; the page sorts by deadline. The daily re-check of recent Ziina payments for disputes
    (part 1, section 6).
14. Production: the same variables, plus `NEXT_PUBLIC_KARAK_LAUNCH_START`
    set to the launch day (the offer then runs four weeks). Still test mode.
15. Real money: the live-mode change, reviewed on its own (it is code, not a
    setting). Vercel Pro at the first sale.

The 60-day paid test and its kill bar start at switch-on, not at this build.
