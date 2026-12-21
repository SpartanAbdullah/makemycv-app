# Karak Credits, part 5: the post-download row, the price sentences, and what still blocks switch-on (built 22 Dec 2026, NOT released)

Branch `karak-finish`, stacked on `karak-nav` (draft #111). Switch OFF in
production; Preview is test mode only. Earlier parts:
`docs/karak-credits-2026-12.md`, `-part2-`, `-part3-redesign-`,
`-part4-navigation-`.

No price, spend value, ledger rule, gate, payment adapter or server route is
touched.

## 1. The card after a download: a dashboard row

For a signed-in person, when there is a dashboard, the card shown after a
download ends with one more line:

> Keeping track of where you applied? **Go to my dashboard**

A visitor's card, and everyone's card while the switch is off, is exactly
what it was (two rows; checked in the browser).

### The order of the card, now (pinned by a test)

| # | Row | Who sees it |
|---|---|---|
| 1 | The download's confirmation and the support sentence ("buy us a karak", or the paid review line), with Dismiss | everyone |
| 2 | **The one row for this export**, from the rotation: next step (JD Match / the pack), rating, email, follow | everyone |
| 3 | **Go to my dashboard** | signed in, switch on |

The rotation in row 2 is untouched: still exactly one ask per export, in the
owner's order (next step, rating, email, follow; the first export never an
ask), decided in `lib/exportAsks.ts`, which knows nothing of the dashboard.
The new row is outside that switch, so it can neither take a turn in the
rotation nor push one out. It is a way on, not an ask.

**Deviation from the brief's placement, and why.** The brief puts the row
"below the share actions (Open / WhatsApp / Email / Copy / Tailor) and above
support/upsell". Those share actions are the share-first card of held draft
**#95**, which is not in this stack: this branch is based on `main`, where
the card is the support sentence first and then one row. So here the row
goes last, under the one row. **When #95 merges**, the card becomes share
actions first, and the dashboard row should be moved to sit directly under
them and above the support sentence: one line to move, and the order test
in `spendGate.test.ts` changed with it, deliberately, in that merge.

**It still imports no credits code.** The row is the same
`components/nav/DashboardLink.tsx` as the builder's top-bar button (three
imports, pinned). The card has no balance and no word about credits. And it
cannot stand between a person and a file: the card only opens after the
file has downloaded.

**One thing checked on purpose:** the builder keeps the button you just
pressed in place when the card opens above the form. The card is one line
taller for a signed-in person; the sign-in state is already known when the
card opens (the top-bar button asked on page load), so the height is right
at the moment the builder measures it.

## 2. JD Match's introduction: the price of tailoring

With the switch on, the introduction on `/jd-match` gains one sentence,
straight after the one about what tailoring sends:

> Matching your CV to the ad is free. **Your first AI-tailored CV is free**;
> after that, tailoring uses 1,000 Karak Credits a time (see credits).
> Building your CV and downloading it stay free, with or without credits.

"1,000" comes from the price list; "see credits" leads to `/credits`. No
offer, no "was", no promise of a job. With the switch off the introduction
is what it is today.

## 3. The home page card on www (site repo, held draft)

`components/home/ApplyToJob.tsx`, one sentence under the description:

> Building your CV, the ATS check and every download are free. Your first
> tailored CV is free too. After that, tailoring uses Karak Credits: an
> optional pack you buy once, from AED 29, with no subscription.

- **Held, and tied to the switch.** Tailoring is free today, so this
  sentence is untrue until Karak Credits goes on. It is released in the same
  release as the switch, never before. The site cannot see the app's switch.
- **"From AED 29"** is the Starter pack in the app's `lib/credits/pricing.ts`.
  The site cannot read that file: a price change there is a hand edit here.
- **No launch offer is named.** It is dated and the app shows it from its
  own config; a date typed on the home page would go stale. If the owner
  wants it on the home page during the four weeks, it is a second, dated
  sentence added and removed by hand.
- No title, meta description, hero heading or other page is touched.

## 4. Checks

- typecheck clean; lint at the cap (11); `npm test` 6 suites pass.
  `spendGate.test.ts` 84 tests (was 80): the card's order, the rotation
  untouched, the card and the row free of credits code, the JD Match
  sentence from the price list. One existing test was changed on purpose:
  it counts the places the dashboard link is drawn, and there is one more.
- `npm run smoke:gates`: **423 checks** with the switch on at 1280 and 390
  px (was 397): after a download signed in (the PDF first, then the card:
  sentence, one row, dashboard row last; no balance; the row leads to the
  dashboard with the CV untouched; a second download still has one ask
  row), signed out (two rows, no dashboard), and the JD Match sentence.
- Switched off (pack and accounts on, credits off): **28 checks** pass,
  including a real download whose card has two rows and no dashboard row,
  and no price sentence on JD Match. `smoke:pack` passes. `smoke:builder`
  runs in CI on a plain build.
- Site: typecheck, lint (2 warnings, the cap) and tests pass.
- axe: nothing serious or critical on the card with the new row.
- Screenshots, made-up data: `_cowork/karak-credits-2026-12/part6/`
  (`after-download-signed-in-*`, `after-download-signed-out-*`,
  `jd-intro-price-*`, and the whole earlier set regenerated).
- **Not done:** the real Preview with a real sign-in; a real phone; a
  screen reader.

## 5. Conflicts with held drafts (git merge-tree, nothing merged)

| Draft | Conflicts |
|---|---|
| #95 `share-first` | `COWORK_CHANGELOG.md` only as text. **But it rebuilds the post-download card**: after merging, move the dashboard row under the share actions and update the order test (section 1) |
| #96, #97 | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` (as before) |
| #99 | changelog only as text; it edits the JD Match panel and the tool headers this stack adds lines to |
| site #73 `cta-pass` | edits the same home card's button text; the new sentence is a separate paragraph, expect a clean merge, check the card reads well |

## 6. WHAT STILL BLOCKS SWITCH-ON

Nothing below is done by this branch. Each has an owner.

| # | Blocker | Whose | State |
|---|---|---|---|
| 1 | **Owner's switch-on approval** | Abdullah | Not given. Everything is a held draft |
| 2 | **The 28 Dec read of Step 1 experiment 1B**, then the **merge waves**: the held stack first (#83 → #96 → #85 → #97 and the rest, per the merge-train rehearsal in held draft #102), then #108 → #109 → #110 → #111 → this one | Abdullah decides, Claude merges on his word | Waiting for 28 Dec |
| 3 | **Master CV immutability** (decision 7): accepting a tailoring plan must stop updating the CV in the builder | Claude, after the merge wave that touches the JD Match panel | Not built, on the owner's instruction. Until it is, "your main CV is never overwritten" may be said of the dashboard only |
| 4 | **Accountant's confirmation of the 5-year payment-record period**; only then the privacy wording (drafted in part 2, section 5) is published on www, with a terms and refund page | Abdullah (accountant), then Claude | Not confirmed. Wording unpublished |
| 5 | **GTM**: one trigger and one tag for `pricing_view`, `checkout_started / completed / pending / failed`, `credits_spent`, `credits_refused`, `dashboard_action` (values in parts 2 and 3). No new variable | Abdullah's yes, Claude builds and publishes on it | Not built in GTM |
| 6 | **Test-row cleanup** in the production database (two test payments, 24,000 test credits against the owner's account) | Abdullah, with the SQL in `docs/karak-preview-test-pack-2026-12.md` | Not run. Must be run before any real customer buys: the cleanup deletes whole tables' worth of rows |
| 7 | Ziina's written answer that prepaid usage credits for our own software are allowed, and the real fee rate | Abdullah | Open |
| 8 | Connect the bullet-fix gate after #96 merges; give #99's "letter from a typed summary" the credits option; re-check the builder bar at 390px; move the dashboard row under #95's share actions | Claude, in the merge waves | Open |
| 9 | The site sentence of section 3, released with the switch; the daily re-check of recent Ziina payments for disputes (part 1) | Claude | Drafted / not built |
| 10 | **Going live with real money**: a code change reviewed on its own (the code has no live mode), `ADMIN_EMAILS` and the other variables in Production, Vercel Pro at the first sale | Abdullah's separate yes | Not started. Switch-on in test mode comes first |

Done and no longer blocking: both migrations (applied 22 Dec); the first
Ziina test purchase and the retest on the redesign (owner, 12,000 then
24,000); the balance-pill decision (stays out of the builder and checker);
the refund, deletion, retention, trial and launch decisions; navigation.
