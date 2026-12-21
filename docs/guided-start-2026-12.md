# Guided start: three ways in, four parts, a score that waits (2026-12-21)

**Status: built, NOT released.** Branch `guided-start`, a draft pull request off `main`.
It merges only on the owner's word after the 28 Dec read of 1B. It changes the first
screen, which 1B is measuring, so it must not go out before that read.

Brief (owner + Muse, 20 Dec): starters keep 75 to 89%; the 49% of people who do not import
includes those who do nothing at all.

## What was built

1. **Start cards.** Someone whose CV is still empty sees three cards on the first screen:
   "Import my CV", "Describe yourself" (only where that switch is on) and "Fill by hand".
   Each says what you get and a rough time. Import is first and drawn stronger. The form is
   under the cards the whole time; "Fill by hand" puts the keyboard on First name. Someone
   who already has details in their CV keeps the two quiet rows as today.
2. **Four parts.** The bar says "Part 1 of 4 · About you: Personal Info" instead of
   "STEP 01 / 10" and draws the ten steps as four groups: About you (3 steps), Work and
   education (2), Skills and extras (4), Review and download (1). Every step is still a
   button; one tab stop, arrow keys across the groups, as before.
3. **No early number.** Until four basics are in (first and last name; an email or a
   phone; one job or one qualification; three skills) the score chip reads "CV basics:
   2 of 4" and its panel and the Review step show the list. After that, one number: the
   report's own total, everywhere. Someone who arrives with a score (an import, a checker
   report) sees the number at once. The rubric is not touched.
4. **Wording.** The name and email labels say "needed on your CV" instead of "required",
   and no field on that screen is announced as required. No validation rule changed:
   Continue went on with details missing before, and still does.
5. **Headline chips** work as before. A tap is now counted (that a chip was tapped, never
   which or what it says).
6. **Analytics.** Four new words on the existing `builder_step1_action` event:
   `start_shown`, `hand_clicked`, `headline_chip`, `headline_later`. No new event, no new
   parameter, no text. The existing GTM tag carries them, so nothing is to be added in GTM.

## No dark patterns: how that is held

- All cards are the same size; none is hidden, greyed, pre-selected or disabled.
- The form is never behind a choice.
- `startPaths.test.ts` fails on words that hurry a choice or talk one down ("best",
  "recommended", "fastest", "only", "free", an exclamation mark).
- The card that sends text to the AI says so on the card; the import card says the file
  is never uploaded.

## Checks

- `tsc`, lint (10: one warning on the first screen went away, so the cap is lowered from
  11 as the repo rule asks), `npm test` (6 suites), `next build`.
- `npm run smoke:start` (new): 78 of 78 on a local production build, desktop 1440px and a
  390px phone: the cards, the bar, the checklist, the wording, the keyboard (Tab order
  Import, Describe, Fill by hand, First name; arrows across the parts; Enter on a card),
  the accessibility tree (a named region with its own heading, four named groups, labels
  that carry "needed on your CV") and axe with no serious or critical finding.
- The existing `smoke:builder` and `smoke:import` pass against the new first screen.
- No real screen reader was run: the tree and axe were read, not VoiceOver or TalkBack.
- Pictures: `_cowork/guided-start-2026-12-21/` in the parent folder.

## Deviations and things to know

- **The times on the cards are my estimates, not measurements** ("About 2 minutes",
  "About 5 minutes", "About 15 minutes"). The brief asked for a rough time; nothing in
  the data I have gives a median per path. Replace them with measured figures, or say so
  and I will read them from GA4.
- **The cards show only to an empty CV**, decided once when the saved CV has been read.
  A returning visitor with details keeps today's screen. This was not in the brief; it
  keeps the cards from vanishing at the first letter typed.
- **On a phone the cards come before the name field**, which now starts about one screen
  down. "Fill by hand" jumps there and the Continue bar stays pinned, but someone who
  wants to type scrolls first. This is the main thing the next read should watch.
- **The "next: …" piece of the bar is hidden under 480px**, where the part's name would
  wrap the line.
- **What counts as "meaningful" for the score is my definition** (the four basics). It is
  in one file, `lib/scoreReadiness.ts`.
- **The share-score link on the Review step is hidden until the number shows.**
- **The Review step and the export dialog still say "required details"** for a missing
  name or email. The brief named the first screen and the soft gate; those sentences are
  about the download, where the details are still listed. Not changed.
- `describe-smoke` was updated for the card but not run (it needs the mock AI route).

## What this does to the measurements

- 1B's own events are unchanged; `import_clicked` and `describe_clicked` keep their
  meaning (now also sent from the cards).
- The first screen changes on release day: mark the date, and do not compare the Step 1
  kept rate across it without saying so.

## Expected conflicts with the held drafts

Trial merges of this branch with each held branch (21 Dec):

| Held draft | Text conflicts | What to do |
|---|---|---|
| 3A checker (#83) | `CLAUDE.md`, one line in the commands list | keep both lines, with the lint cap at 10 |
| 4A experience (#85) | `CLAUDE.md`, the same line | the same |
| 6B carry (#86) | none | |
| 5A (#87), 5B (#88), checker columns (#89), OCR checks (#90) | none | |

Not text, but needed at merge:

- **5A's `scripts/import-review-smoke.mjs`** looks for the button named "Import existing
  CV" on an empty CV. With the cards it is "Import my CV". One word in one pattern:
  `/Import (existing|my) CV/`, as already done here in the other check scripts.
- **3A puts a fix queue in the builder.** If it prints the score anywhere new, that place
  should read `useSharedScoreReadiness()` first. Someone arriving from a checker report
  has a baseline, so they see the number in any case.
- **The lint cap.** This branch lowers it to 10. A held branch that is at exactly 11 on
  its own still passes after the merge, because the warning that went away was in a file
  only this branch changes.
