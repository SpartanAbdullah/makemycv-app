# Karak Credits, part 3: pricing, thank-you screen, header balance, dashboard (built 22 Dec 2026, NOT released)

Branch `karak-polish`, stacked on `karak-gates` (draft #109). Switch OFF in
production; Preview is test mode only. Parts 1 and 2:
`docs/karak-credits-2026-12.md`, `docs/karak-credits-part2-2026-12.md`.

**Nothing about money changed.** Prices, credit amounts, spend values, the
checkout, the ledger and the spend gate are untouched: the diff has no
change in `lib/credits/pricing.ts` values, `lib/credits/ledger.ts`,
`lib/server/spendGate.ts`, `lib/payments/*` or the checkout's `start` /
`settle` / `act`. Two server additions are read-only (below).

Context: the owner's own Ziina test payment on the Preview went through on
22 Dec (Job Hunter, 12,000 credits, after one "Check again"). So the real
status fetch, the amount match and the grant are proven once, in test mode.

## 1. Pricing compare (`/credits`)

- **Headline** "Make every application count", one sentence on what credits
  are, and "no subscription and nothing renews".
- **Free, and staying free**: six short chips above the packs (the full
  sentences are their tooltips).
- **Three packs**: side by side from 860px (Starter, Job Hunter, Career Marathon, with
  Job Hunter in the middle and slightly raised); stacked on a phone with
  **Job Hunter first**. In the page's own order Job Hunter is first, so the
  keyboard and a screen reader reach the recommended pack first on any
  screen.
- **Each card**: "Best for" line; the credits as the biggest thing on the
  card; the price; "That works out at AED 4.92 per tailored CV" (worked out
  from the price being charged, so it follows a dated offer); six rows with
  ticks; a button that says what you get ("Get 12,000 credits").
- **Job Hunter**: "Recommended" badge, navy card, gold accents, the page's
  one gold button.
- **Launch offer**: unchanged logic. With `NEXT_PUBLIC_KARAK_LAUNCH_START`
  set, the launch price, the full price crossed out and the dated sentence;
  without it, nothing crossed out.
- Under the packs: "You pay by card on our payment provider's page. We
  never see or store your card details. One payment, no subscription."

### The comparison rows, and why they look the way they do

| Row | Starter | Job Hunter | Career Marathon |
|---|---|---|---|
| Tailored CVs | up to 3 | up to 12 | up to 30 |
| or full job packs | about 2 | about 10 | about 25 |
| Extra cover letters and messages past the free daily ones | ✓ | ✓ | ✓ |
| Applications dashboard, with a status for each | ✓ | ✓ | ✓ |
| Valid for 12 months | ✓ | ✓ | ✓ |
| Refund within 60 days; in full in the first 30 if unused | ✓ | ✓ | ✓ |

The packs differ in one thing: how many credits they hold. So the rows that
differ are numbers, and the rows that are the same are ticked on all three.
A grid of crosses on the cheaper packs would have been the usual way to
make the middle one look better, and it would have been untrue.

## 2. Coming back from the payment page

Each is a state of its own, announced to a screen reader and given the
keyboard.

| State | What the person sees |
|---|---|
| **Paid** | A whole screen, no packs under it. (Reworded 24 Dec 2026: a purchase, never a tip.) The member's crown, "You're Pro.", "Your credits are ready — fit your CV to the next job.", "Payment received for your Job Hunter pack. No subscription, nothing renews.", **"Just added +12,000 credits"**, **the new balance**, big, with how many fitted CVs it is enough for. Then: "Pick a job you actually want. We can't promise the job. We can make sure the person reading sees why it should be you." Three actions: **Tailor my CV for a job** (gold, primary), Go to my dashboard, Build my CV. "See the packs again" underneath. |
| **Pending** | "Almost there: your payment is being confirmed". "**No credits have been added yet.**" "You do not need to pay again." **Check again** (kept). When the provider confirms, the same button turns the page into the Paid screen with the credits that were added. The packs stay below. |
| **Failed** | "That payment did not go through". "…you were not charged. Nothing was added to your balance." **Choose a pack** jumps to the packs. No badge, no confetti. |
| **Cancelled** | "No payment was made". "You left the payment page. Nothing was charged and nothing was added." **Choose a pack**. |

- **"+12,000"** is shown only when it is known: from the pack's name on the
  way back (`/credits?back=paid&pack=job_hunter`, one of three closed-list
  words; still no id or amount in the address, and both words are removed
  from the address at once), or from the re-check
  (`justPaidCredits` in `/api/credits`). Otherwise only the balance is
  shown. Nothing is guessed.
- **Confetti**: fourteen CSS pieces, once, about 2.6 seconds, hidden from
  screen readers. With "reduce motion" set on the device it is **not drawn
  at all** and the two small fade-ins do not run. No library was added.

## 3. The balance in the header

A navy pill with a gold mark: "◆ 12,000 credits". A tap goes to the
dashboard. It is drawn for a signed-in person only; a visitor's header is
what it was, with no gap. It reads itself again after a spend, a purchase or
a refund on the page, after sign-in or sign-out, and when the tab comes back
to the front: no reload needed (checked: 3,000 → 2,000 right after a
tailoring).

**Where it is, and the one place it is not (deviation from "everywhere"):**

| Screen | Pill |
|---|---|
| JD Match, cover letter, recruiter message, credits page | Yes |
| Dashboard | The balance is the welcome card itself |
| **Builder, ATS checker** | **No** |

The builder and the checker are the free zone, and there is a standing test
that no builder, export or checker file imports credits code (it is what
guarantees that not having credits can never stop a download). The
builder's top bar also has no room at 390px: its own buttons already hide
below 400px. **Decided by the owner, 22 Dec 2026: the pill stays out of the builder and
the ATS checker, permanently.** No change is needed there, and the test that
keeps credits code out of those files stays as it is. This is no longer an
open question or a deviation: it is the design.

## 4. Dashboard (`/dashboard`)

Phone first, top to bottom:

1. **Welcome card** (navy, Karak badge): "Welcome back, <first name>", the
   balance large, what it is enough for ("Enough for 1 tailored CV, or 1
   full job pack"), the expiry ("300 of them expire in 14 days" inside the
   last 30 days, otherwise "They expire in N days"), the free tailored
   CV if it is still unused, and the encouragement line.
2. **Quick actions**: **Tailor for a new job** (the one primary button),
   then Check my CV, Build my CV, Top up.
3. **Your applications**: a card each, with a coloured edge and a coloured
   chip for its status (Applied navy, Interview amber, Offer green, Rejected
   grey, deliberately not red), the match score as two bars with
   "match 41 → 73 +32", company, the four statuses, "Open or download this
   CV".
4. **Empty state**: "Your first application starts with one job ad", why
   the copy is saved, and three steps ending "Keep only the changes that are
   true of you. Nothing is added that you did not do."
5. **Recent credits**: the last twelve lines in plain words with dates:
   "Credits bought +12,000", "Full job pack −1,200", "Tailored CV −1,000",
   "Returned to you: that one did not finish +1,000".
6. Account (sign out, delete) and the line that the main CV is not changed
   here.

Honesty rules built in, each with a test:

- **The first name** comes from the newest application saved in the
  account. The dashboard still reads nothing from the builder and no browser
  storage. With no application yet it says "Welcome back".
- **Encouragement only from real data**: "1 application tailored this
  week." counts this account's applications of the last seven days; "1 at
  interview stage." and "1 offer. Well done." count statuses the person set.
  With nothing to count, no line is drawn.
- **Recent credits** never shows a payment or generation id: the route
  returns the kind, the number, what a spend was for and the date.

## 5. Copy

Outcome-led and checked by a test on every credits screen: no "get hired",
"guarantee", "land the job" or any other promise; no "hurry", "limited
time", "only N left", "last chance"; no "most popular" or any claim about
what other people buy (the old "Most popular" label is gone: it had no data
behind it; "Recommended" is our own view and says so). The thank-you screen
says outright that we cannot promise the job.

## 6. What changed on the server (read-only additions)

| Addition | What |
|---|---|
| `GET /api/credits/activity` | the signed-in person's last twelve ledger lines as kind, credits, action, date. 404 while the switch is off |
| `justPaidCredits` in `GET /api/credits` | how many credits the re-check just granted (0 when none) |
| `&pack=<id>` on the way back from a paid checkout | the pack's name, for the thank-you screen |

`settleRecent()` keeps its meaning; `settleRecentCredits()` is the same
re-check returning the number. No table, column or migration.

## 7. Analytics (nothing published in GTM)

No new event name and no new parameter key. `dashboard_action` gains two
values of `action`: `check_cv` and `build_cv`. The thank-you screen sends
the same `checkout_completed { outcome: "paid" }` as before, without the
pack or the amount. The header pill sends nothing.

## 8. Checks

- typecheck clean; lint at the cap (11); `npm test` 6 suites pass.
  `spendGate.test.ts` 74 tests (was 65): the compare rows come from the
  config, honest-copy search, the thank-you state and its three next steps,
  the way-back word, pending and failed wording, reduced motion (no
  animation outside the motion query, nothing loops), the pill only behind
  the switch and on no free screen, the activity list, encouragement only
  from real counts. `payments.test.ts`: the re-check reports the credits it
  added.
- `npm run smoke:gates`: **330 checks** with the switch on, at 1280 and 390
  px (was 202): pricing compare (side by side / stacked with Job Hunter
  first, rows, per-CV price, badge, colours), paid / paid with reduced
  motion / pending → found / failed / cancelled, header pill signed in on
  four screens and absent signed out, pill updating after a spend, dashboard
  with applications and empty, plus everything from before (gates, refusal,
  free download with no credits, refunds list). `smoke:credits`: 72.
- Switched off (pack and accounts on, credits off): `smoke:gates` off-run
  16 checks pass (no pill, activity route 404, no credits header on any
  request), `smoke:credits` off and `smoke:pack` pass. `smoke:builder` runs
  in CI on a plain build.
- axe: nothing serious or critical on the pricing page, the thank-you
  screen, the pending state, the header and the dashboard (the navy and gold
  pairs pass contrast).
- Screenshots, made-up data: `_cowork/karak-credits-2026-12/part4/` (after)
  and `part3/` (before): pricing, success, success with reduced motion,
  pending, failed, cancelled, header pill, dashboard with applications and
  empty; phone and laptop each.
- **Not done:** the redesigned screens on the real Preview with a real
  Ziina test payment; a real phone; a screen reader. **State on 22 Dec:**
  the Preview for this branch is built and answering
  (`https://makemycv-app-kqie-git-karak-polish-abdullahs-projects-bb81c9b3.vercel.app`);
  the retest steps, the expected balances (12,000 before, 24,000 after) and
  the cleanup SQL are at the top of
  `docs/karak-preview-test-pack-2026-12.md`; the owner has not run them yet,
  and the first test's rows (one test payment, 12,000 credits) are still in
  the production tables until he runs the cleanup.

## 9. Deviations from the brief

1. ~~Header balance is not in the builder or the checker~~ (section 3): now the owner's decision, not a deviation.
2. **No rows for bullet fixes or templates** in the comparison: neither can
   be bought (part 2), and the standing rule is that a price or a tick is
   not shown for something that does not exist. They become rows the day
   they are on sale (`SPEND_ON_SALE`).
3. **"Feature comparison with ticks" has no crosses**: every pack has every
   feature (section 1).
4. **The welcome uses the first name from the saved application**, not from
   the builder, and falls back to "Welcome back".
5. **"Recommended", not "Most popular"**.
6. **Confetti is CSS only**, no animation library.

## 10. Conflicts with held drafts (git merge-tree, nothing merged)

| Draft | Conflicts |
|---|---|
| #96, #97 | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` (as before) |
| #99 | changelog only as text. This branch adds one line to the header of the cover letter and message panels and of JD Match, which #99 also edits: after merging, check the three headers still draw the pill once |

## 11. Switch-on checklist: what this adds

To part 2's list (section 9 there), which otherwise stands:

- **Decided, 22 Dec: no balance pill in the builder or the ATS checker,
  ever.** Nothing to build. It also settles step 12 for those two screens:
  the builder gets no link to the credits page or the dashboard from this
  work. (If people cannot find the dashboard, that is a separate decision
  about a plain link, not the pill.)
- **Step 5/6 (Preview test), state on 22 Dec:**
  - first test purchase on the #109 Preview: **done by the owner**, 12,000
    credits after one "Check again";
  - retest on the #110 Preview (pricing compare, thank-you screen, header
    pill, dashboard; five pictures for Muse): **steps written, not run yet**;
  - cleanup of the test rows in the production tables: **SQL written, to be
    run by the owner after the retest**. Until then: 1 test payment and
    12,000 test credits sit in `pro_payments` and `pro_credit_ledger`
    against the owner's own account. No live payment exists.
- **Step 11 (GTM):** two more values of `action` on `dashboard_action`
  (`check_cv`, `build_cv`); no new variable.
