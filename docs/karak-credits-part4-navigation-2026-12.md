# Karak Credits, part 4: navigation between builder, dashboard, checker, JD Match and credits (built 22 Dec 2026, NOT released)

Branch `karak-nav`, stacked on `karak-polish` (draft #110). Switch OFF in
production; Preview is test mode only. Earlier parts:
`docs/karak-credits-2026-12.md`, `-part2-`, `-part3-redesign-`.

The gap this closes: a signed-in person in the builder had no way to the
dashboard, and from the dashboard the way back to the CV was one button
among others.

**Nothing about money, prices, the ledger, the gates or the checkout is
touched.** No server route was added or changed.

## 1. The builder and the ATS checker: a plain "My dashboard" link

| Screen | Signed in | Visitor |
|---|---|---|
| Builder top bar | a "My dashboard" button, same style as "Match to a job" and "All templates" beside it | unchanged |
| ATS checker (first page, beside the logo) | a "My dashboard" link | unchanged |
| ATS checker report (top bar, before Share) | a "My dashboard" link | unchanged |

**What the link is not.** It shows no balance and no word about credits, it
calls no credits route, and it imports no credits code. It is not the
balance pill: the owner's decision that the pill stays out of the builder
and the checker stands, and so does the test behind it.

**How that is kept true** (`lib/server/spendGate.test.ts`):

- `components/nav/DashboardLink.tsx` imports exactly three things:
  `next/link`, the account's signed-in state (`hooks/useAccount`) and one
  boolean (`lib/config/dashboardNav`). The test lists them and follows each
  one two levels down: none reaches the credits or payments code.
- Its source contains no "credit", "karak", "balance", "top up" or "AED",
  no `fetch`, no storage and no analytics call.
- The existing test "no builder, export or checker file imports credits
  code" still passes unchanged, and a new one checks the three files that
  draw the link for the pill and the credits switch by name.
- In the browser: with the link showing, the builder and the checker make
  **no request to any `/api/credits` route**.

**One thing to know.** The dashboard exists only while the Karak switch is
on, so the link has to know that switch. `lib/config/dashboardNav.ts` is
that one boolean under its own name (a test pins it to the same expression
as the credits switch, so the two cannot disagree). With the switch off the
part of the link that asks "who is signed in?" is not even mounted: no
request, no element, the headers are exactly what they are today.

With the switch on there is one new request in the builder and the checker:
`GET /api/account`, the same question JD Match already asks, answered from
the sign-in cookie. It sends nothing about the CV.

### 390px

The builder's bar already hides "Match to a job" below 400px. The new button
is icon-only wherever its neighbours are (the bar's own width rule), with
"My dashboard" as its name for screen readers and as a tooltip. Checked at
360, 390 and 412px: nothing in the bar is pushed off screen, and the page
does not scroll sideways. The icon is a house, because the "All templates"
button beside it is a grid of squares (my first version used a grid too and
the two could not be told apart: caught on the screenshot, fixed).

## 2. Dashboard and credits page: one nav

`components/nav/AppNav.tsx`, at the top of both pages, under the logo:

**Dashboard · My main CV · Check my CV · Tailor for a job · Credits**

The page you are on is filled navy, is marked `aria-current="page"` and is
not a link to itself. Each item is 44px tall; on a phone they wrap to two
rows. On the dashboard the sign-in line and "Sign out / Delete account" stay
in their card at the bottom, so they do not bury the navigation. The
dashboard's lone "My main CV" button and the credits page's "Back to my CV"
are replaced by the nav (both destinations are in it).

## 3. JD Match, cover letter, recruiter message

For a signed-in person the header now has "My dashboard" beside the balance
pill (the pill is kept and also leads to the dashboard). A visitor's header
is unchanged. These three headers wrap, so nothing overflows at 390px.

## 4. Thank-you and post-download

- **Thank-you screen:** "Go to my dashboard" is kept as the second action,
  and the nav is above it.
- **Post-download card in the builder: not changed (deviation).** Its rows
  rotate in an order the owner fixed (next step, rating, email, follow) and
  an exposure test depends on it; and it lives in the builder's download
  path. The dashboard is one tap away in the top bar at that moment. A
  dashboard row in that rotation is a product decision, not a navigation
  fix: say if you want it.

Nothing here stands between a person and a download.

## 5. The round trip

Checked in the browser at both sizes, signed in:

1. Dashboard → "My main CV" → the builder opens the CV that was there.
2. Type a new headline. It is saved in the browser as usual.
3. "My dashboard" (the new button) → the dashboard, still signed in, the
   balance there, and the stored CV byte-identical to step 2.
4. "My main CV" again → the builder shows the draft as it was left, the new
   headline included, and the person is still signed in.
5. The browser's own Back and Forward: the draft is still there.

Why it holds: the CV is written to the browser's storage as it is typed and
read again when the builder opens; the sign-in is a cookie. A link between
pages touches neither.

## 6. Checks

- typecheck clean; lint at the cap (11); `npm test` 6 suites pass.
  `spendGate.test.ts` 80 tests (was 74): the link's imports and two levels
  below them, no credits wording or request in it, nothing mounted with the
  switch off, the switch pinned, the nav's five places, link-then-pill on
  the three tool headers, the dashboard kept on the thank-you screen.
- `npm run smoke:gates`: **397 checks** with the switch on at 1280 and 390
  px (was 330): the builder and checker headers signed in (link, no pill,
  no balance, no credits request, no overflow at 360 / 390 / 412 px, label
  shown at 1680px), the dashboard nav, the round trip, the three tool
  headers, the credits page nav, and a visitor's builder and checker with
  no link. `smoke:credits`: 72.
- Switched off (pack and accounts on, credits off): **24 checks** pass: no
  dashboard link in the builder, the checker or JD Match, signed in or not;
  everything from before (no pill, 404s, no credits header). `smoke:pack`
  passes. `smoke:builder` runs in CI on a plain build.
- axe: nothing serious or critical on the new link (builder, checker) or
  the nav.
- Screenshots of the headers, made-up data, both sizes:
  `_cowork/karak-credits-2026-12/part5/` (`nav-builder-*`,
  `nav-builder-signed-out-*`, `nav-checker-*`, `nav-dashboard-*`,
  `nav-credits-*`).
- **Not done:** the real Preview with a real sign-in; a real phone; a
  screen reader.

## 7. Deviations

1. **Post-download card unchanged** (section 4).
2. **The builder's button is icon-only at phone widths and at 1280px**,
   because that is what the bar's own rule does to every button in it; the
   words "My dashboard" are shown at 1680px and not at 1280px (the bar
   switches somewhere between; it follows the width of the form column),
   and they are always the accessible name and tooltip. A text label at 390px does not fit beside
   the score and Download.
3. **No click event** was added for the new link. An event from the builder
   means a new value in the closed lists and in GTM; easy to add if wanted.
4. **The link knows the Karak switch** (section 1): unavoidable while the
   dashboard is part of Karak Credits, and done with one boolean and no
   credits code.

## 8. Conflicts with held drafts (git merge-tree, nothing merged)

| Draft | Conflicts |
|---|---|
| #96, #97 | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` (as before; this branch does not touch the events file) |
| #99 | changelog only as text. It edits `BuilderShell.tsx` and the three tool headers this branch adds a line to: after merging, check the builder bar at 390px again and that link and pill each draw once |

## 9. Switch-on checklist: what this adds

To part 2's list, as amended by part 3:

- **Step 12 (links) is now done in code:** builder → dashboard, checker →
  dashboard, dashboard ↔ builder / checker / JD Match / credits, and the
  tool pages → dashboard. Still open under that step: a truthful sentence
  about price on the home page card on www and the intro line on
  `/jd-match`.
- **Preview retest:** add to the owner's sitting on the `karak-nav`
  Preview: the builder header signed in (the house button, no balance), the
  same signed out, the checker header, the dashboard nav, and one round
  trip dashboard → builder → dashboard with an edit in between.
- **After the held stack merges:** re-check the builder's top bar at 390px
  (#99 and others touch it).
- Unchanged and still blocking: decision 7 (accepting a tailoring plan must
  stop updating the main CV), the accountant's word on 5 years before any
  privacy wording is published, the cleanup of the test rows.
