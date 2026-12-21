# Karak Credits, part 6: the main CV is never overwritten, the remaining gates, two layout fixes (21 Dec 2026, HELD)

Branch `karak-master-cv` on `main`. A held draft. Karak Credits, AI fixes,
OCR and the 3C share are still off in production, site #74 is not merged,
and nothing here charges anyone.

## 1. The main CV is never overwritten from JD Match (owner's decision 7)

**Before.** "Accept all" on JD Match wrote the staged changes into the CV in
the builder. Tailor for three jobs and the main CV is the third job's CV.

**With Karak Credits on.** "Accept all" keeps **a CV for this job** and does
not write the builder's CV:

- The version stays on the page (the preview, the match score and "Download
  for this job" all show it) and is saved as an application: the copy the
  dashboard shows, with the match score before and after for a signed-in
  person. This happens for a tailoring plan and for single staged fixes
  alike: with the switch on nothing on JD Match writes the builder's CV.
- **Undo is exact.** It removes that version and the application it saved,
  and puts back the version before it if there was one. The builder's CV was
  not written and is not written.
- A new analysis is another job: its version starts from the builder's CV.
- **The words say so.** Every sentence about what Accept all does comes from
  one list (`ACCEPT_COPY` in `lib/jdMatch/jobVersion.ts`): the introduction,
  the plan card, the notice after accepting, the Undo line, the button's
  tooltip and the leave dialog. "Download for this job" is described as what
  it is: the version on the right, as a file.

**With Karak Credits off (production today): unchanged.** Accept all writes
the builder's CV, Undo puts it back, and the sentences are the ones that
were there, word for word.

**How it is held in place.** `lib/jdMatch/jobVersion.ts` is pure and decides
where an accept writes; `JdMatchPanel.tsx` has ONE call to the store's
`setData`, inside `writeMain()`, which returns before it when the target is
a job version. `jobVersion.test.ts` fails on a second call, on a screen that
states the old promise in its own words, and if the "job" target ever
returns a different main CV. In a browser (`smoke:gates`, switch on) the
builder's CV is read from storage before Accept all, after it, after Undo
and after opening the builder again: the same text each time, byte for byte.

**Honest limits.** The version on the page is in memory: reload the page
before downloading and what remains is the saved application (which is the
point of saving it). Each Accept all saves one application; accepting twice
for one job leaves two, the newer on top.

## 2. Bullet-fix session (100 credits), behind the AI fixes AND Karak switches

- The free daily allowance of AI rewrites is what it was (20 a day), and a
  rewrite inside it carries nothing about credits and reads no account.
- When it is used up, and only then, the message under the line offers:
  "Carry on: 10 more rewrites for 100 credits". An extra, never a wall: the
  free rewrites come back by themselves and every line can be edited by
  hand. No balance is shown in the builder.
- **One charge, then by name.** The first rewrite after the press carries a
  new id and the action; the server charges 100 once. Each later rewrite
  names the session and takes one of its places. When the places are used,
  the server answers as it does for anyone and the browser forgets the
  session.
- **Failure refunds.** The paying rewrite that fails (or gets an honest "no")
  gives the whole charge back. A later one gives its place back.
- **Insufficient or signed out:** refused in plain words with nothing
  charged ("There are not enough credits for a rewrite session. Nothing was
  charged and your CV is unchanged.").
- **The download is untouched.** No export file knows a session exists.

**"10 rewrites" is my default, not the owner's.** The price (100) is his;
how many rewrites it buys was never said. It is one constant,
`BULLET_FIX_SESSION.rewrites` in `lib/credits/pricing.ts`.

**A rule was tightened, and it needs his yes.** Until now no builder file
imported any credits code. The AI rewrites live in the builder, so the offer
has to be drawn there. Two builder components (`FixRewrites.tsx`,
`BulletCoach.tsx`) now import exactly one credits file, the offer, and draw
it only in the "free rewrites used up" state with both switches on.
`spendGate.test.ts` and `payments.test.ts` name those two files and that one
import and fail on anything else; the rewrite hook and the session file
import no credits code; the export files are checked separately. The
balance pill is still nowhere in the builder or the checker.

## 3. The letter from a typed summary (300 credits past the free allowance)

The credits option under "free letters used up" was already there for a
letter written from the CV. On the typed-summary form (no CV in the
browser) it would have asked for a letter from an EMPTY CV. It now sends
the same request as the free button (the three typed boxes, contact details
removed in the browser), waits for the same boxes to be filled, and is
refunded or refused by the same gate as every paid letter.

## 4. "Start a new CV" under the cookie banner (desktop, first visit)

The Review step pins its left column and scrolls it inside itself; the
control at its foot sat under the banner and could not be scrolled clear.
The two pinned columns now end above the banner (`--mmcv-consent-clear` off
their max-height). The Continue bar is not touched. `smoke:banner` checks it
at 1280px, 1536px and 390px, with the Review step's download button.

## 5. The post-download card on a phone

| 390px wide | Before | After |
|---|---|---|
| Signed in (with the dashboard row) | 518px | 467px |
| Signed out | 447px | 423px |

Less space between things on a phone, and the dashboard row is one line of
text instead of a row for the question and a row for the link. Every share
action and the dashboard row are still there and every control keeps a 44px
tap area. Desktop spacing is unchanged. Pictures:
`_cowork/karak-master-cv-2026-12/` in the parent folder.

## 6. Checks

- Typecheck clean, lint at the cap of 10, all 6 unit suites (new:
  `jobVersion.test.ts` 9 tests; 11 gate tests; one banner test).
- `next build` in four configurations, `smoke:pdf`.
- **Switch off** (production's switches, Karak off): 1,149 browser checks,
  none failed, including `smoke:pack` 252, where Accept all still writes the
  builder's CV.
- **Switch on, locally, made-up data** (Karak, AI fixes and the 3C share):
  `smoke:gates` 445 (was 423), credits 72, 3C share 52, AI fixes 120,
  bullet coach 126 (was 116). None failed.
- Banner (production's switches with the cookie banner): 85 (was 73).
  Plain build: `smoke:builder` 68.
- Not checked: a real phone, a screen reader, a real call to the model or to
  a payment provider.

## 7. Switch-on checklist, updated

| # | Item | State |
|---|---|---|
| 1 | Master CV immutability (decision 7) | **Built here, held.** Needs this draft merged |
| 2 | Bullet-fix gate | **Built here, held.** Needs his yes on "10 rewrites" and on the one credits import in the builder |
| 3 | Credits option on the typed-summary letter | **Built here, held** |
| 4 | Cleanup SQL for the test rows, with the `live_payments = 0` guard | Abdullah, before any Production variable |
| 5 | Accountant's confirmation of the 5-year record period, then the privacy wording, terms and refund page | Abdullah, then Claude Code |
| 6 | GTM: the Karak trigger and tag (release record, section 6B) | Abdullah |
| 7 | Site #74 (the home card's price sentence), merged only in the switch-on release | Claude Code, on his word |
| 8 | The launch offer's start date and the Production variables, typed by him | Abdullah |
| 9 | Switch-on in test mode is his own test only; the same day ends with real money live or the switch off again | Abdullah |
| 10 | Real money: its own reviewed pull request, and his separate yes | Abdullah |
| 11 | AI fixes switch: its own yes, the policy paragraph (site #72's last commit) and the cost-log migration | Abdullah; needed before item 2 can be used at all |
| 12 | The daily re-check of recent Ziina payments for disputes | Claude Code, not built |

Items 1 to 3 were the last code blockers on the list of 21 Dec. What is
left is his: the cleanup, the accountant, GTM, the variables and the two
yeses.
