# Merge-train rehearsal for the 28 Dec read (done 21 Dec 2026, nothing pushed)

Every held draft was merged locally, in the order below, into a throwaway
copy of `main` of each repository. No merge was pushed and no pull request
was changed, except one fix this rehearsal found (see "Found and fixed").
The throwaway copies were deleted afterwards.

**Result.** After the resolutions listed here, the combined app (18
branches, 284 files) typechecks, lints at its cap (10 warnings) and passes
all 6 unit suites. `next build` and the browser checks were NOT run on the
combined tree: they need a real `node_modules` copy and a server per check,
and belong to merge day (see the sequence). The combined site (5 branches)
has changelog conflicts only.

## Order rehearsed

App: fictional samples (#92) → import 5A (#87) → 5B (#88) → checker columns
(#89) → OCR checks (#90) → checker 3A (#83) → 3B (#96) → 4A (#85) → 4B (#97)
→ Education (#98) → 6B (#86) → 6C (#99) → Describe addendum (#93) → guided
start (#91) → seniority layer (#94) → share first (#95) → CTA (#101) →
year-only dates (#100).

Site: fictional samples (#70) → 6B (#69) → CTA (#73) → privacy (#72) →
checker 3A landing (#65).

## Found and fixed

- **Education (#98) had `CLAUDE.md` with Windows line endings** (doubled, in
  fact). On merge it conflicted as one 1,400-line block. Fixed on the branch
  (two commits, line endings only). No other changed file on any held branch
  has this.

## Breaks that git does NOT report (clean merge, broken build)

1. **Two different `SUMMARY_GUIDANCE`.** Checker 3A exports a sentence from
   `lib/summaryGuidance.ts`; the seniority layer exports a per-stage table
   from `lib/seniority.ts`. `SummaryStep.tsx` imports both after the merge
   and does not compile. Rule: import the seniority one under another name
   (`SUMMARY_GUIDANCE as STAGE_SUMMARY_GUIDANCE`) and use that name for the
   per-stage line. Better, before merge day: rename it on the seniority
   branch.
2. **A missing `}` in `lib/analyticsEvents.ts`**, twice. Each branch appends
   its block at the end of the file; where two appends meet, the closing
   brace of the earlier function ends up inside the conflict and is easy to
   drop. Check the function above each seam.
3. **Three `action:` lines in `lib/analyticsEvents.test.ts`.** Keeping both
   sides leaves an object with the same key three times. One line, all lists.
4. **Education's date rule.** #98 keeps "start date required"; #93 says "one
   year in either box" and the owner chose #93. The conflict in
   `cvRequirements.ts` is reported by git, but `lib/utils/educationEntries.ts`
   merges cleanly and still asks for the start date: change it by hand (rule
   in the table). The unit tests pass either way, so nothing will remind you.
5. **CTA (#101) meeting 6C (#99).** Keeping both sides leaves the old single
   "Build my CV" button under 6C's new card on the cover letter and LinkedIn
   pages, and brings back the deleted `JdEmptyGuide`. It compiles. Take 6C's
   side and re-apply the words.

## Every conflict git reports (app)

Line numbers are in the file as it stands at that point of the train.

| Merging | File : line | Size (ours / theirs) | Rule |
|---|---|---|---|
| import-5a | `COWORK_CHANGELOG.md` : 9 | 13 / 13 lines | Keep both entries, newest on top. |
| import-5b | `COWORK_CHANGELOG.md` : 9 | 13 / 14 lines | Keep both entries, newest on top. |
| checker-columns | `COWORK_CHANGELOG.md` : 9 | 13 / 14 lines | Keep both entries, newest on top. |
| ocr-5c | `COWORK_CHANGELOG.md` : 9 | 26 / 14 lines | Keep both entries, newest on top. |
| ocr-5c | `package.json` : 14 | 1 / 1 lines | Keep both script lines. |
| checker-3a | `lib/analyticsEvents.test.ts` : 281 | 1 / 1 lines | One `action:` line holding every list (`...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS`); keep every event name in the name list. |
| checker-3a | `package.json` : 27 | 1 / 1 lines | Keep both script lines. |
| checker-3b | `COWORK_CHANGELOG.md` : 9 | 69 / 16 lines | Keep both entries, newest on top. |
| checker-3b | `lib/analyticsEvents.ts` : 335 | 23 / 13 lines | Keep both blocks. Each block is appended at the end of the file: check that the function before the seam still has its closing `}` (it was lost twice in the rehearsal). |
| experience-4a | `CLAUDE.md` : 1085 | 1 / 1 lines | Keep both lines / both notes. |
| experience-4a | `COWORK_CHANGELOG.md` : 9 | 85 / 18 lines | Keep both entries, newest on top. |
| experience-4a | `docs/analytics-events.md` : 250 | 15 / 20 lines | Keep both sections. |
| experience-4a | `lib/analyticsEvents.test.ts` : 97 | 1 / 1 lines | One `action:` line holding every list (`...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS`); keep every event name in the name list. |
| experience-4a | `lib/analyticsEvents.test.ts` : 309 | 2 / 1 lines | One `action:` line holding every list (`...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS`); keep every event name in the name list. |
| experience-4b | `COWORK_CHANGELOG.md` : 9 | 69 / 16 lines | Keep both entries, newest on top. |
| experience-4b | `lib/analyticsEvents.test.ts` : 97 | 2 / 1 lines | One `action:` line holding every list (`...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS`); keep every event name in the name list. |
| experience-4b | `lib/analyticsEvents.test.ts` : 310 | 1 / 0 lines | One `action:` line holding every list (`...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS`); keep every event name in the name list. |
| education-4a | `COWORK_CHANGELOG.md` : 9 | 101 / 13 lines | Keep both entries, newest on top. |
| education-4a | `lib/analyticsEvents.ts` : 375 | 55 / 11 lines | Keep both blocks. Each block is appended at the end of the file: check that the function before the seam still has its closing `}` (it was lost twice in the rehearsal). |
| carry-6b | `COWORK_CHANGELOG.md` : 9 | 131 / 18 lines | Keep both entries, newest on top. |
| carry-6b | `package.json` : 36 | 2 / 1 lines | Keep both script lines. |
| tools-6c | `COWORK_CHANGELOG.md` : 9 | 131 / 13 lines | Keep both entries, newest on top. |
| tools-6c | `components/jdmatch/JdMatchPanel.tsx` : 39 | 10 / 3 lines | Keep both: 3B's imports and state (`takeJdCarry`, `buildChecks`, declined terms, `accepted`) and 6C's (`JdLanding`, `BuildCheckPair`, `resultCopied`). `takeJdCarry` is imported once. For the CTA branch: take 6C's side (the `JdEmptyGuide` component is gone); do not bring it back. |
| tools-6c | `components/jdmatch/JdMatchPanel.tsx` : 233 | 3 / 1 lines | Keep both: 3B's imports and state (`takeJdCarry`, `buildChecks`, declined terms, `accepted`) and 6C's (`JdLanding`, `BuildCheckPair`, `resultCopied`). `takeJdCarry` is imported once. For the CTA branch: take 6C's side (the `JdEmptyGuide` component is gone); do not bring it back. |
| describe-addendum | `COWORK_CHANGELOG.md` : 9 | 162 / 14 lines | Keep both entries, newest on top. |
| describe-addendum | `components/builder/steps/EducationStep.tsx` : 416 | 59 / 6 lines | Take Education's (#98) markup (month and year controls, city). Drop #93's two edits to the old "Start year" input, then apply #93's RULE in `lib/utils/educationEntries.ts`: a started entry needs a qualification, a school and a year in EITHER box (owner's decision). Message: "Start date or end date is required: the year is enough". |
| describe-addendum | `components/builder/steps/EducationStep.tsx` : 488 | 7 / 7 lines | Take Education's (#98) markup (month and year controls, city). Drop #93's two edits to the old "Start year" input, then apply #93's RULE in `lib/utils/educationEntries.ts`: a started entry needs a qualification, a school and a year in EITHER box (owner's decision). Message: "Start date or end date is required: the year is enough". |
| describe-addendum | `components/import/MappingReview.tsx` : 926 | 4 / 17 lines | Take 5A's `UnplacedBlock`. Then port #93's one sentence into it: for a draft made from a description the help line reads "Sentences from what you typed that did not end up in any field." |
| describe-addendum | `lib/validation/cvRequirements.ts` : 162 | 2 / 6 lines | Take #93's lines (one year in either box, "Year is still empty"). Delete Education's "Start date is still empty" check. |
| guided-start | `CLAUDE.md` : 1213 | 3 / 1 lines | Keep both lines / both notes. |
| guided-start | `COWORK_CHANGELOG.md` : 9 | 176 / 14 lines | Keep both entries, newest on top. |
| guided-start | `package.json` : 35 | 1 / 1 lines | Keep both script lines. |
| seniority-layer | `COWORK_CHANGELOG.md` : 9 | 190 / 14 lines | Keep both entries, newest on top. |
| seniority-layer | `app/globals.css` : 429 | 8 / 0 lines | Keep both blocks (`.ff-bullet-coach*` and the seniority block). `.ff-number-fill` must appear once. |
| seniority-layer | `components/builder/steps/ExperienceStep.tsx` : 1346 | 3 / 15 lines | 4A's markup (the word "Accept", class `cv-btn-suggestion--accept`) with the seniority layer's behaviour (Accept is never blocked by an empty number box; one `aria-label="Accept suggestion"`, no `title`). |
| seniority-layer | `docs/analytics-events.md` : 371 | 11 / 15 lines | Keep both sections. |
| seniority-layer | `lib/analyticsEvents.ts` : 313 | 39 / 27 lines | Keep both blocks. Each block is appended at the end of the file: check that the function before the seam still has its closing `}` (it was lost twice in the rehearsal). |
| seniority-layer | `package.json` : 38 | 4 / 1 lines | Keep both script lines. |
| share-first | `COWORK_CHANGELOG.md` : 9 | 204 / 13 lines | Keep both entries, newest on top. |
| share-first | `lib/store/cvStore.ts` : 30 | 1 / 1 lines | Keep both imports and both lines in `reset()` (`clearDeclined()` and the two `forget…()` calls). |
| share-first | `lib/store/cvStore.ts` : 614 | 2 / 4 lines | Keep both imports and both lines in `reset()` (`clearDeclined()` and the two `forget…()` calls). |
| cta-pass | `COWORK_CHANGELOG.md` : 9 | 218 / 11 lines | Keep both entries, newest on top. |
| cta-pass | `components/coverletter/CoverLetterPanel.tsx` : 240 | 63 / 3 lines | Take 6C's card. Apply the CTA wording to its build button ("Build my UAE CV — free" when the boxes are empty). Do not keep the old single button. |
| cta-pass | `components/jdmatch/JdMatchPanel.tsx` : 1699 | 0 / 83 lines | Keep both: 3B's imports and state (`takeJdCarry`, `buildChecks`, declined terms, `accepted`) and 6C's (`JdLanding`, `BuildCheckPair`, `resultCopied`). `takeJdCarry` is imported once. For the CTA branch: take 6C's side (the `JdEmptyGuide` component is gone); do not bring it back. |
| cta-pass | `components/linkedin/LinkedinMessagePanel.tsx` : 222 | 9 / 3 lines | Take 6C's two buttons; apply "Build my UAE CV — free" to the build one. Do not keep the old single button. |
| checker-year-only | `CLAUDE.md` : 1227 | 15 / 9 lines | Keep both lines / both notes. |
| checker-year-only | `COWORK_CHANGELOG.md` : 9 | 229 / 14 lines | Keep both entries, newest on top. |

Changelog conflicts happen at every step (17 of 18) and are always "keep both
entries". They are in the table once per step for completeness.

## Site

Only `COWORK_CHANGELOG.md` conflicts (three times, keep both). Two things to
check by eye after the merges, because git cannot:

- CTA (#73) rewrites the words in `components/seo/BuildOrCheck.tsx` and the
  tool components that 6B (#69) also edits. The merge was clean; confirm the
  buttons read "Build my UAE CV — free" / "See what ATS sees" and that 6B's
  carry attributes are still on them.
- Privacy (#72): if 6C or the AI fixes are not released the same day, merge
  its first commit only (the cost log and the Clarity sentence).

## What merge day needs outside git

**GTM (one trigger and tag each, none exists yet):**

| Event | From | Parameters |
|---|---|---|
| `import_review_action` | 5A (#87) | `action`, `changes` |
| `fix_queue_viewed`, `fix_queue_action` | 3A (#83) | `surface`, `changes`; `action`, `fix_type`, `surface` |
| `fix_rewrite_action` | 3B (#96) | `action`, `fix_type` |
| `builder_experience_action` | 4A (#85) | `action`, `error_reason` |
| `bullet_coach_action` | 4B (#97) | `action`, `fix_type` |
| `builder_education_action` | Education (#98) | `action` |
| `builder_layer_action` | seniority (#94) | `action` |

No new parameter key: every key above already has its Data Layer Variable.
Existing events gain values only (`builder_step1_action`, `ai_helper_used`,
`cta_click`, `cv_import` with `file_type=pasted_text`): nothing to do in GTM,
but GA4 reports that list values will show new ones.

**Database:** one migration,
`supabase/migrations/20261220_ai_usage_fix_rewrite.sql` (the cost log's label
list gains `fix_rewrite`). Apply it before `NEXT_PUBLIC_AI_FIXES` is switched
on. Without it the feature works and its cost is not logged.

**Switches (all stay off unless the owner says otherwise):**
`NEXT_PUBLIC_AI_FIXES` (3B, 4B), `NEXT_PUBLIC_OCR_IMPORT` (OCR),
`NEXT_PUBLIC_EMAIL_MY_CV` (share first; there is no backend, so it must stay
off).

**Policy:** site #72 commit 2 with 6C, commit 3 with the AI fixes switch.
Set "Last updated" to the day it ships.

## Estimated merge-day sequence

Times are estimates for one person; each step ends with CI green on `main`
and a look at production. Annotate GA4 at each numbered step.

| # | Step | Merges | Est. | Annotation |
|---|---|---|---|---|
| 0 | Read 1B. Decide what ships. | none | - | "1B read" |
| 1 | Samples | app #92 + site #70 together | 20 min | "Fictional samples live" |
| 2 | Import stack | #87, #88, #89, #90 (retarget each to `main` as its base lands) | 45 min | "Import review 5A/5B + checker columns live; OCR off" |
| 3 | Checker | #83 with site #65, then #96 | 40 min | "Checker 3A live; AI fixes OFF" |
| 4 | Experience | #85, then #97 (retarget from `base-3b-4a` to `main`), then #98 | 45 min | "Experience 4A/4B + Education live" |
| 5 | Tools | #86 with site #69, then #99 | 30 min | "Carry 6B + tools 6C live" |
| 6 | Describe | #93, then the Education rule by hand (table) | 25 min | "Describe addendum live" |
| 7 | Guided start | #91 | 20 min | "Guided start (1C) live" |
| 8 | Seniority | #94 (rename `SUMMARY_GUIDANCE` first) | 40 min | "Seniority layer live" |
| 9 | Share | #95 | 20 min | "Share first live" |
| 10 | Words | app #101 + site #73 | 25 min | "CTA wording changed" |
| 11 | Dates and policy | #100; site #72 (the commits that are true that day) | 20 min | "Checker year-only dates; policy updated" |
| 12 | GTM | the seven events above, in one version | 40 min | "GTM vNN: held events" |

About five and a half hours of merging, plus checks. Steps 1, 10 and 11 do
not depend on the others and can go first or last. Doing all twelve in one
day makes the next read impossible to attribute: two or three days, grouped
as (1-2), (3-6), (7-11), keeps each annotation meaningful.

Stacked pull requests: when a base merges, GitHub retargets its child to
`main` only if the base branch is deleted. `base-3b-4a` has no pull request:
after #96 and #85 are in `main`, change #97's base to `main` by hand.

## What this rehearsal did not cover

- `next build`, the PDF checks and every browser check on the combined tree.
- The owner's choice of which drafts ship: the rehearsal assumes all of them.
- A different order. The conflicts above are for this order only.

