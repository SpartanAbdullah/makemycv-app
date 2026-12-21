# Merge-wave execution pack for the 28 Dec read (written 21 Dec 2026, rules locked 21 Dec)

**CARRIED OUT on 21 Dec 2026**, on Abdullah's approval of that day, in one day
and without waiting for the read: see `docs/release-record-2026-12-21.md` for
what shipped, when, and what differed from this plan. The text below is the
plan as it stood.

A plan to be carried out only on Abdullah's word. Writing it merged nothing,
switched nothing on and published nothing. Every pull request named here is
still a held draft.

Sources: the merge rehearsal (`docs/merge-train-2026-12-28.md`, held draft
#102), the Karak documents on `karak-finish` (#112), and the repository as it
stood on 21 Dec (app `main` 8ef2fa7).

**Read this first: what is and is not known.**

- A second rehearsal was run on 22 Dec on throwaway copies of both
  repositories (deleted afterwards, nothing pushed): all 24 app branches in
  wave order, including checker 3C (#104) and Karak #108 to #112, and all 6
  site branches including #74. The combined app builds, typechecks, lints
  and passes every unit suite and every browser check that was run, but only
  after the fixes listed in section 1.8. **Seven of those fixes are things
  git does not report**, on top of the five already known.
- Still not done on a combined tree: the www-to-builder carry check, the
  account sign-in check, the cookie-banner check, the OCR check, the
  preview-against-PDF comparison, a real phone and a screen reader. A tree
  WITHOUT guided start (#91) was not built: if rule 2 or rule 4 holds #91
  back, wave 3A is a different tree from the one rehearsed.
- Whether `20261220_ai_usage_fix_rewrite.sql` is on the production database
  was NOT confirmed while writing this: the dashboard session in the browser
  pane had expired. The check is one read-only query (section 1.0). The two
  Karak migrations ARE on production (applied and verified 22 Dec).
- The 28 Dec decision rules were locked by Muse and Abdullah on 21 Dec and are
  in section 4.3 as given. The 61.4% figure there is theirs; it is re-read
  from GA4 on the day, not copied.

---

## 1. The three merge waves

Dates are proposals. Each wave is a separate day so that each GA4 annotation
means something; a wave starts only after Abdullah's yes for that wave.

| Wave | Proposed day | What goes live | What stays off |
|---|---|---|---|
| 1 | Mon 28 Dec, after the read | Fictional samples, import 5A / 5B, checker columns, OCR checks | `NEXT_PUBLIC_OCR_IMPORT` |
| 2 | Wed 30 Dec | Checker 3A + 3B, Experience 4A + 4B, Education, carry 6B, tools 6C, Describe addendum | `NEXT_PUBLIC_AI_FIXES` |
| 3A | Sat 2 Jan | Guided start (only if rule 2 allows), seniority layer, share first, checker 3C, CTA wording, year-only dates, policy | `NEXT_PUBLIC_EMAIL_MY_CV` (no backend: must stay off); `NEXT_PUBLIC_CHECKER_SHARE` until Abdullah's yes for it |
| 3B | Mon 4 Jan, or with 3A | Karak code #108 to #112, **switch off**: nothing visible | `NEXT_PUBLIC_KARAK_CREDITS` in Production |

Docs-only drafts (#102, #103, #105, #106, #107 and this one) change no code
and can merge at any point; each conflicts only in `COWORK_CHANGELOG.md`.
Checker 3C (#104) is in wave 3A by the decision of 21 Dec, after the second
rehearsal (1.7) and after three changes to its branch (1.4).

If the read has too little data (rule 3), wave 1 may still go with
Abdullah's approval: it touches neither Step 1 nor the builder's steps. Waves
2 and 3A then wait for the extended read.

### 1.0 Before every wave

1. Abdullah's yes for this wave, in his own words, naming the wave.
2. Write down the current production deployment of each Vercel project (id and
   time). That is the rollback target.
3. Write down the live GTM version (Version 15 on 21 Dec).
4. `main` is green in CI in both repositories.
5. Read-only, in Supabase → project makemycv → SQL Editor:

```sql
select pg_get_constraintdef(oid) from pg_constraint where conname = 'ai_usage_route_check';
```

   If `'fix_rewrite'` is not in the list, the migration is not applied.
   Locked on 21 Dec: this check stays a read-only one-liner and gates ONE
   thing, switching `NEXT_PUBLIC_AI_FIXES` on. It blocks no wave and no
   merge. Nobody applies the migration as part of a wave.

### 1.1 How each merge is done

- Stacked drafts: merge the base, delete the base branch so GitHub retargets
  the child to `main`, wait for the child's CI on the new base, then merge it.
  `base-3b-4a` has no pull request: after #96 and #85 are in `main`, change
  #97's base to `main` by hand.
- A draft that conflicts is resolved on its own branch (merge `main` into it,
  apply the rule from the tables below, push, wait for CI), never in the
  GitHub editor.
- App and site drafts that belong together merge within minutes of each
  other, site first when the app links to something new on www, app first
  otherwise.
- After the last merge of a wave: `next build`, `npm run smoke:pdf`,
  `npm run smoke:builder` and the wave's own browser checks on a local
  production build of `main`, before the wave is called done.
- Record for each merge: pull request, merge time (+04), `main` commit,
  production deployment time. The annotation time is the deployment time.

### 1.2 Wave 1: samples and the import stack

**Order and dependencies**

| # | Merge | Depends on | Conflicts and rule |
|---|---|---|---|
| 1 | app #92 fictional samples | none | none |
| 2 | site #70 fictional samples | with #92 | none |
| 3 | app #87 import 5A | none | changelog: keep both entries, newest on top |
| 4 | app #88 import 5B | #87 | changelog, same rule |
| 5 | app #89 checker columns | #88 | changelog, same rule |
| 6 | app #90 OCR checks | #88, after #89 | changelog; `package.json` line 14: keep both script lines |

**Breaks git does not report:** none found for this wave.

**Annotations to record** (GA4, with deployment time): "Fictional samples
live"; "Import review 5A/5B + checker columns live; OCR off".

**GTM:** `import_review_action` (section 2). The event is sent from the merge
whether or not GTM listens; GA4 sees it only after the version is published.

**Production synthetic check** (rules in 1.6):

- www home and gallery: no real employer name in the sample cards
  ("NasimRide" present).
- Builder: import the made-up two-column PDF and the Word fixture; the review
  opens, shows "not sure" marks, both columns in order; Undo restores.
- Checker: upload the same two-column PDF; the report opens; no merged-column
  text.
- A scanned PDF still fails with the plain "no text layer" message (OCR off).
- One download from the builder; the file name and the card are as before.

**Rollback:** Vercel "Promote" of the deployment written down in 1.0 (both
projects if the samples are involved), then revert the merge commits on
`main` by pull request, newest first (`git revert -m 1`). The import stack
reverts as a unit (#90, #89, #88, #87). No data and no migration to undo.

### 1.3 Wave 2: checker, experience, education, tools, describe

**Order and dependencies** (owner's order #83 → #96 → #85 → #97 is kept)

| # | Merge | Depends on | Conflicts and rule |
|---|---|---|---|
| 1 | app #83 checker 3A | none | `analyticsEvents.test.ts` line 281: one `action:` line holding every list; `package.json`: keep both script lines |
| 2 | site #65 checker landing | with #83 | changelog only |
| 3 | app #96 checker 3B | #83 | changelog; `lib/analyticsEvents.ts` line 335: keep both blocks, check the closing `}` above the seam |
| 4 | app #85 experience 4A | none | `CLAUDE.md`, changelog, `docs/analytics-events.md`: keep both; `analyticsEvents.test.ts` lines 97 and 309: one `action:` line |
| 5 | app #97 experience 4B | #96 and #85 (retarget from `base-3b-4a` to `main` by hand) | changelog; `analyticsEvents.test.ts` lines 97 and 310: one `action:` line |
| 6 | app #98 education | #85 | changelog; `lib/analyticsEvents.ts` line 375: keep both blocks, check the `}` |
| 7 | app #86 carry 6B | none | changelog; `package.json`: keep both script lines |
| 8 | site #69 carry 6B | with #86 | changelog only |
| 9 | app #99 tools 6C | #86, after #96 | changelog; `JdMatchPanel.tsx` lines 39 and 233: keep 3B's imports and state and 6C's; `takeJdCarry` imported once |
| 10 | app #93 describe addendum | after #98 and #87 | `EducationStep.tsx` lines 416 and 488: take #98's markup, drop #93's two edits to the old input; `MappingReview.tsx` line 926: take 5A's `UnplacedBlock`, port #93's one sentence; `cvRequirements.ts` line 162: take #93's lines, delete "Start date is still empty" |

**Breaks git does not report (three of the five are in this wave)**

1. A missing `}` in `lib/analyticsEvents.ts` where two end-of-file blocks
   meet (steps 3 and 6). Read the function above each seam.
2. Three `action:` lines in `lib/analyticsEvents.test.ts` (steps 1, 4, 5).
   One line, all lists: `...STEP1_ACTIONS, ...QUEUE_ACTIONS,
   ...EXPERIENCE_ACTIONS`.
3. Education's date rule (step 10). `lib/utils/educationEntries.ts` merges
   cleanly and still asks for the start date. Change it by hand to #93's
   rule, the owner's choice: a started entry needs a qualification, a school
   and a year in EITHER box; message "Start date or end date is required: the
   year is enough". The unit tests pass either way, so add a test with it.

**Annotations to record:** "Checker 3A live; AI fixes OFF"; "Experience 4A/4B
+ Education live"; "Carry 6B + tools 6C live"; "Describe addendum live".

**GTM:** `fix_queue_viewed`, `fix_queue_action`, `fix_rewrite_action`,
`builder_experience_action`, `bullet_coach_action`,
`builder_education_action` (section 2).

**Policy:** site #72 commit 2 goes with 6C (step 9). Commit 3 waits for the
AI fixes switch. See wave 3A for commit 1.

**Production synthetic check**

- Checker: upload the made-up CV; the report shows checks with evidence and
  the fix queue; no AI fix button anywhere; `/api/fix-rewrite` answers 404.
- Builder Experience step: an empty role, month and year dates, one AI
  button; Continue is never lost with a field focused.
- Education step: month and year controls, city; an entry with only an end
  year is accepted (the hand-changed rule).
- www calculator → builder: what was entered arrives (6B).
- `/jd-match` landing, cover letter from a typed summary (6C): pages open,
  "Build my CV" / "Check my CV" pair present once each.
- Describe: the draft's review shows the unplaced-sentences line. One real
  call at most (it costs about 0.0005 USD).
- One download; `cv_export` count is watched in GA4 realtime by Abdullah's
  own later use, not by the synthetic run (analytics blocked, 1.6).

**Rollback:** Vercel "Promote" of the 1.0 deployment in both projects, then
reverts newest first. Units that revert together: #93 with the hand change;
#99 then #86 with site #69; #98, #97, #85; #96 then #83 with site #65. If
site #72 commit 2 went out, revert it with #99. GTM: republish the version
written down in 1.0.

### 1.4 Wave 3A: guided start, seniority, share, words, dates, policy

**Order and dependencies**

| # | Merge | Depends on | Conflicts and rule |
|---|---|---|---|
| 1 | app #91 guided start | none | `CLAUDE.md`, changelog: keep both; `package.json`: keep both script lines |
| 2 | app #94 seniority layer | after #83 and #85 | changelog; `globals.css` line 429: keep both blocks, `.ff-number-fill` once; `ExperienceStep.tsx` line 1346: 4A's markup with the seniority behaviour (Accept never blocked by an empty number box, one `aria-label="Accept suggestion"`, no `title`); `docs/analytics-events.md`: keep both; `lib/analyticsEvents.ts` line 313: keep both blocks, check the `}`; `package.json`: keep both |
| 3 | app #95 share first | none | changelog; `lib/store/cvStore.ts` lines 30 and 614: keep both imports and both lines in `reset()` |
| 3a | app #104 checker 3C | #96 in `main` (wave 2); the three changes below; the second rehearsal (1.7) | Not known until 1.7. Expected from a file comparison: changelog, `lib/analyticsEvents.ts` (end-of-file block: check the `}`), `package.json` (keep both script lines), the report page (#96 and #104 both edit it) |
| 4 | app #101 CTA | after #99 | changelog; `CoverLetterPanel.tsx` line 240: take 6C's card, apply the CTA words to its build button; `JdMatchPanel.tsx` line 1699: take 6C's side, `JdEmptyGuide` stays deleted; `LinkedinMessagePanel.tsx` line 222: take 6C's two buttons, apply the words |
| 5 | site #73 CTA | with #101, after site #69 | changelog only |
| 6 | app #100 year-only dates | none | `CLAUDE.md` line 1227, changelog: keep both |
| 7 | site #72 policy | see below | changelog only |

**Breaks git does not report (the other two of the five)**

4. Two different `SUMMARY_GUIDANCE` (step 2): checker 3A exports a sentence
   from `lib/summaryGuidance.ts`, the seniority layer a per-stage table from
   `lib/seniority.ts`; `SummaryStep.tsx` imports both and does not compile.
   Rename it on the seniority branch to `STAGE_SUMMARY_GUIDANCE` BEFORE the
   merge.
5. CTA meeting 6C (step 4): keeping both sides leaves the old single "Build
   my CV" button under 6C's card on the cover letter and recruiter message
   pages and brings back `JdEmptyGuide`. It compiles. Take 6C's side and
   re-apply the words.

By eye on the site after step 5: the buttons read "Build my UAE CV — free" /
"See what ATS sees" and 6B's carry attributes are still on them.

**Checker 3C (#104): the three decisions of 21 Dec are on its branch**
(commit of 22 Dec on `checker-3c`, still a held draft, switch off):

- The shared page is headed **"Self-reported ATS score"** and says that
  everything comes from the link itself (a score and one letter for each
  check), that MakeMyCV stores nothing about it and cannot confirm it, and
  that anyone can make such a link with any score. "Verified", "certified"
  and "official" appear nowhere; a test fails on one.
- **One way to share.** With `NEXT_PUBLIC_CHECKER_SHARE` on, the old "Share
  report" button (it shares the report, CV included) is not drawn. With the
  switch OFF it stays, so merging #104 changes nothing on production.
- **No email-a-report.** The box, `NEXT_PUBLIC_REPORT_EMAIL` and the
  `email_interest` word are removed. No address field exists on the report
  or the shared page.
- `report_share_action` has ONE parameter, `action`, from a closed list of
  seven words: `summary_shared`, `summary_copied`, `pdf_downloaded`,
  `pdf_failed`, `shared_page_viewed`, `shared_page_invalid`,
  `shared_page_check_cta`. No score, report id, address or shared string;
  the function refuses a word that is not on the list and the browser check
  reads every event for exactly the keys `event` and `action`.

**Guided start (#91) waits when rule 2 says so:** if more than 10% of exports
have no email, #91 leaves this wave until the stronger email ask before a
download is built and merged. The rest of 3A does not depend on it.

**Site #72:** commit 1 (cost log, Clarity sentence) is true today. Commit 2
is true once 6C is live, commit 3 once the AI fixes switch is on. Merge only
the commits that are true that day and set "Last updated" to that day. The
Clarity cookie question outside the EU is still Abdullah's open decision.
**Nothing about payments is in #72**, and nothing about payments is published
before the accountant's confirmation (section 3).

**Annotations to record:** "Guided start (1C) live"; "Seniority layer live";
"Share first live"; "CTA wording changed"; "Checker year-only dates; policy
updated".

**GTM:** `builder_layer_action` (section 2).

**Production synthetic check**

- Fresh browser on `/builder`: start cards, four-part progress, score only
  after the four basics. Continue and "Skip for now" still always go on, and
  the email is still asked once before a download (1B must survive 1C).
- Experience: Accept works with an empty number box.
- Download: the card leads with open, share and copy; no "Email my CV".
- Checker report: with `NEXT_PUBLIC_CHECKER_SHARE` off, `/resume-checker/shared`
  answers 404 and the report keeps today's "Share report" button and nothing
  else (unchanged from before the merge). If Abdullah switches it on: one
  share control, the old button gone, the page says "self-reported", the link
  holds no name, contact detail or CV text, and no email box exists anywhere.
- www and app buttons carry the new words; all 86 click ids unchanged
  (compare the `cta_id` list before and after).
- Checker: a CV with "2019" alone as a date shows 2019, not January 2019.
- www privacy page shows the day's date and only the true paragraphs.

**Rollback:** Vercel "Promote" in both projects, then reverts newest first:
#100; #101 with site #73; #104; #95; #94 with its rename; #91. Site #72 reverts on
its own. Guided start changes what a first-time visitor sees, so if the kept
rate falls below the 1B figure after it (section 4), #91 is the first revert
to consider, alone.

### 1.5 Wave 3B: Karak code, switch off

Not rehearsed on a combined tree. The second rehearsal (1.7) is the gate:
no merge of this wave before it has been run and its findings written into
this document.

**Order:** #108 → #109 → #110 → #111 → #112, each retargeted to `main` as its
base lands. Site #74 is NOT part of this wave (section 3).

| Meets | Files | Rule |
|---|---|---|
| #96, #97, #98, #94 | `COWORK_CHANGELOG.md`, `lib/analyticsEvents.ts` | Keep both blocks; check the `}` above the seam. `PARAM_KEYS` gains nothing |
| #99 | changelog reported; `JdMatchPanel.tsx`, `CoverLetterPanel.tsx`, `LinkedinMessagePanel.tsx` merge cleanly but both sides edit the headers and panels | By eye: the credits pill and "My dashboard" sit in 6C's header once; the gate hooks still wrap the one send call; 6C's letter from a typed summary has no credits option yet (switch-on step, section 3) |
| #95 | changelog reported; `DownloadSupportCard.tsx` is rebuilt by #95 | Move the "Go to my dashboard" row directly under the share actions and change the order test in `spendGate.test.ts` to match, on purpose |
| #101 | button words in the tool panels | Take the CTA words; keep the gate |
| #91 | `BuilderShell.tsx` top bar | By eye at 390px: the house link fits beside the four-part progress |

**After the merges, all must hold:** `spendGate.test.ts` passes (no builder,
export or checker file imports credits code); `payments.test.ts` passes (test
mode only); `SMOKE_CREDITS=off npm run smoke:gates` passes on a build without
the switch.

**Annotation to record:** "Karak code merged, switch OFF (no visible
change)".

**Production synthetic check:** `/credits`, `/dashboard`, `/admin/refunds`,
`/api/credits`, `/api/credits/checkout` all answer 404. Builder, checker, JD
Match, cover letter and recruiter message answer 200 and show no price, pill,
dashboard link or credits wording. One download with a two-row card.

**Rollback:** nothing is visible, so a fault here is a build or free-flow
fault: Vercel "Promote", then revert #112 down to #108, newest first. The
database tables stay (they are empty of real rows and read by nothing while
the switch is off).

### 1.6 Rules for every production synthetic check

- A fresh browser profile with the analytics hosts blocked
  (`googletagmanager.com`, `google-analytics.com`, `clarity.ms`,
  `vercel-insights`), so the check adds nothing to the numbers being read.
- Made-up CVs from the fixtures only. Never a real person's file.
- Never tap a rating face on production. Never send a sign-in code to an
  address that is not Abdullah's.
- AI calls: at most the ones named in the wave's list.
- Record: time, pages, pass or fail, and one screenshot per changed screen,
  in `_cowork/merge-waves-2026-12/wave-N/`.

### 1.7 The second rehearsal (run 22 Dec; results in 1.8)

Locked on 21 Dec: before #104 joins wave 3A, one throwaway combined merge
and build that includes **everything**: the 18 app branches of the first
rehearsal, #104, Karak #108 to #112, and on the site the 5 branches plus
site #74.

- Where: throwaway worktrees with a real `node_modules` copy (a junction is
  enough for typecheck, lint and tests, not for `next build`). Nothing is
  pushed; the worktrees are deleted afterwards.
- Order: the waves' order, #104 after #95, then #108 to #112.
- Run on the result: typecheck, lint at the cap, all unit suites,
  **`next build`**, `smoke:pdf`, `smoke:builder`, `smoke:gates` with the
  Karak switch on and off, `smoke:pack`, and 3C's `report-share-smoke`.
- Output: every conflict with file, line and rule, and every break git does
  not report, added to sections 1.4 and 1.5 of this document. The site
  build with #74 is checked by eye for the home card.
- Run on 22 Dec. What it found is section 1.8. It is worth running once
  more, in an hour, on the eve of wave 3A if any source branch changed. Proposed 31 Dec or 1 Jan. Claude Code runs it on Abdullah's word; it
  merges nothing.

### 1.8 Second rehearsal: results (22 Dec 2026)

**What was merged.** App, onto `main` 8ef2fa7, in this order: #92, #87, #88,
#89, #90, #83, #96, #85, #97, #98, #86, #99, #93, #91, #94, #95, #104, #101,
#100, then #108, #109, #110, #111, #112. Site: #70, #65, #69, #73, #72, #74.
The combined app is 360 files changed against `main`.

**Final state of the combined tree (after the fixes below)**

| Check | Result |
|---|---|
| Typecheck | Clean. Before the fixes: 1 break (the two `SUMMARY_GUIDANCE`) |
| Lint | 10 warnings. The cap is 11; guided start (#91) is the branch that removes one, so the cap goes to 10 in the wave that merges it |
| Unit suites | 6 of 6 pass; 1,939 unit tests. Before the fixes: 2 tests failed |
| `next build` | Passes in three configurations: no switches; production's switches with Karak off; Karak, the 3C share and AI fixes on |
| PDF checks (`smoke:pdf`) | Pass, every template |
| Browser, no switches | 795 checks pass, 0 fail: builder 68, import 79, import review 72, fix queue 114, share-first 52, education 69, experience 105, seniority 84, tools 84, checker 8, 3C off 8, credits off 6, AI fixes off 46 |
| Browser, production's switches, Karak off | 465 pass, 0 fail: gates off 28, credits off 6, application pack 252, guided start 78, describe 82 and 19 |
| Browser, Karak + 3C share + AI fixes on | 781 pass, 0 fail: gates 423, credits 72, 3C share 50, AI fixes 120, bullet coach 116 |
| Site | Lint 2 warnings (its cap), 102 tests and the carry check pass, build passes. Typecheck is clean once the build has generated the blog content (a fresh checkout fails it before that) |

Every browser check runs at a laptop size and at 390px, on made-up CVs,
with the AI and payment routes answered by the check itself. First-run
failures, before the fixes: 22 checks in 6 scripts (plus 4 in a seventh
that fail by design on a build without AI fixes).

**The five known breaks, each checked**

| # | Break | Seen again? | What was done |
|---|---|---|---|
| 1 | Two `SUMMARY_GUIDANCE` | Yes, typecheck failed at #94 | Imported as `STAGE_SUMMARY_GUIDANCE` in `SummaryStep.tsx`. Better: rename on `seniority-layer` first |
| 2 | Missing `}` in `lib/analyticsEvents.ts` | Yes, at three seams: #96, #98, #104. Not at #94 or #108 | Brace restored at each. With the brace the file compiled first time |
| 3 | Several `action:` lines in `analyticsEvents.test.ts` | Yes, at #85 | One line: `...STEP1_ACTIONS, ...QUEUE_ACTIONS, ...EXPERIENCE_ACTIONS` |
| 4 | Education date rule | Yes | `educationProblems()` and its message changed by hand to "a year in either box" |
| 5 | CTA (#101) meeting 6C (#99) | Yes, three files | 6C's side taken, the words re-applied to its build buttons, `JdEmptyGuide` stays deleted |

**New breaks git does not report (seven)**

| # | Break | How it showed | Fix in the rehearsal | Where it belongs |
|---|---|---|---|---|
| 6 | #112's dashboard row is last on a card that #95 rebuilt, and #112's order test pins the old order | 2 unit tests failed | Row moved directly under the share actions; the order test and the rotation test rewritten | `karak-finish`, after #95 is in `main` |
| 7 | `spendGate.test.ts` reads source files and searches for `"\n"`; on a Windows checkout the files have CRLF | 1 unit test failed on this machine only (CI is Linux and passes) | `read()` normalises line endings | `karak-gates` (#109), any time |
| 8 | The Education rule change (break 4) makes `smoke:education` wrong: it expects the old message | 2 browser checks failed | The check's sentence updated | With #93's merge |
| 9 | Guided start (#91) renames the empty-CV import button to "Import my CV"; `smoke:review` (#87) and `smoke:tools` (#99) wait for "Import existing CV" | `smoke:review` stopped at its first step; 2 checks in `smoke:tools` | Both accept either name | `import-5a` and `tools-6c`, any time (harmless before #91) |
| 10 | CTA (#101) renames the Review step's download button and the empty-state build buttons; `smoke:gates` (Karak), `smoke:tools` and `smoke:carry` look for the old names | 2 checks in `smoke:gates`, 2 in `smoke:tools`; `smoke:carry` was edited the same way but not run | Names accepted in both forms | `karak-finish` and `cta-pass` |
| 11 | Karak's checks count the rows of the post-download card (2 signed out, 3 signed in); share-first makes it 3 and reorders it | 8 checks in `smoke:gates` (on and off) | The checks now assert position (share actions, dashboard row, support line, the one ask) | `karak-finish`, with break 6 |
| 12 | 3C's check says "sharing sends nothing to any API"; with Karak on, the report's dashboard link asks `/api/account` who is signed in | 2 checks in `smoke:report-share` | That one request is excluded, with a comment | `checker-3c`, any time |

None of the seven is a fault a visitor would see: 6 is a placement and its
tests, 7 to 12 are checks that pin a word or a count another branch changes.
They matter because a wave is not "done" until its checks pass, and each of
these would have stopped a wave on the day.

**Other findings**

- `smoke:start` (#91) failed 3 checks in one run of three and passed the
  other two. It measured a card's position while the form was still
  scrolling, and wrote its test CV before the builder's own save had landed.
  Fixed on the branch on 22 Dec with two waits; three runs in a row pass.
- `smoke:bullet-coach` needs a build with `NEXT_PUBLIC_AI_FIXES=1`, or
  `SMOKE_FIXES=off` on a build without it. Run the wrong way in the
  rehearsal, 4 of its checks failed; the header now says so first.
- On a 390px phone the post-download card is now about 520px tall (share
  actions, the dashboard row, the support line and the pack button): more
  than half the screen. Nothing overflows and the pressed button still holds
  its place. For Abdullah to look at on the Preview before 3B.
- 6C's own "Build my CV / Check my CV" pair at the foot of the tool pages
  keeps its words: the CTA pass was written before that pair existed. The
  three empty-state buttons took "Build my UAE CV — free". Whether the pair
  should too is his call (it is `cta_id`-neutral).
- The site's price sentence (#74) is in the built home page
  unconditionally. The site cannot see the Karak switch, so the only gate is
  the merge itself: #74 stays out of every wave and merges in step S9.

**Every conflict git reported (app, second rehearsal)**

| Merging | Files | Rule applied |
|---|---|---|
| #92 | none | |
| #87, #88, #89 | changelog | keep both |
| #90 | changelog, `package.json` | keep both |
| #83 | `analyticsEvents.test.ts` (event-name list), `package.json` | keep both |
| #96 | changelog, `analyticsEvents.ts` | keep both blocks, restore the `}` |
| #85 | `CLAUDE.md`, changelog, `docs/analytics-events.md`, `analyticsEvents.test.ts` (two places) | keep both; one `action:` line |
| #97 | changelog, `analyticsEvents.test.ts` (event-name list) | keep both |
| #98 | changelog, `analyticsEvents.ts` | keep both blocks, restore the `}` |
| #86 | changelog, `package.json` | keep both |
| #99 | changelog, `JdMatchPanel.tsx` (two places) | keep both sides |
| #93 | changelog, `EducationStep.tsx` (two), `MappingReview.tsx`, `cvRequirements.ts` | #98's markup; 5A's `UnplacedBlock` with #93's sentence as a prop; #93's rule; then `educationEntries.ts` by hand |
| #91 | `CLAUDE.md`, changelog, `package.json` | keep both |
| #94 | changelog, `globals.css`, `ExperienceStep.tsx`, `docs/analytics-events.md`, `analyticsEvents.ts`, `package.json` | 4B's CSS block kept once; 4A's Accept markup with one `aria-label` and no `title`; keep both elsewhere |
| #95 | changelog, `cvStore.ts` (two) | keep both imports and both `reset()` lines |
| #104 | changelog, `analyticsEvents.ts` | keep both blocks, restore the `}` |
| #101 | changelog, `CoverLetterPanel.tsx`, `JdMatchPanel.tsx`, `LinkedinMessagePanel.tsx` | 6C's side, words re-applied |
| #100 | `CLAUDE.md`, changelog | keep both |
| #108 | changelog, `analyticsEvents.ts` | keep both blocks (no brace lost here) |
| #109, #110, #112 | changelog | keep both |
| #111 | changelog, the report page, `BuilderShell.tsx` | report header: the dashboard link, then the old Share button only when the 3C switch is off; builder bar: `ScoreChip` keeps #91's `readiness` and the dashboard link follows it |

Site: changelog only, at #70, #69, #72 and #74. #65 and #73 merged clean.

The fixes made after the last merge are kept as a patch for merge day, not
as a branch: `_cowork/merge-waves-2026-12/rehearsal-2/post-merge-fixes.patch`
in the parent folder (7 files).

**Source-branch fixes: six done on 22 Dec, three left for merge day**

Done on the held drafts (each still a draft, nothing merged; none changes
what the product does):

| Branch (PR) | What was changed | Checked |
|---|---|---|
| `seniority-layer` (#94) | Its per-stage table is exported as `STAGE_SUMMARY_GUIDANCE` (break 1 cannot happen now) | Typecheck, lint, all suites |
| `karak-gates` (#109) | The `read()` helper of the three Karak test files normalises line endings (break 7) | All suites on a Windows checkout |
| `import-5a` (#87) | `smoke:review` accepts "Import my CV" as well (break 9) | `smoke:review` 37 pass |
| `tools-6c` (#99) | `smoke:tools` accepts "Import my CV" as well (break 9) | `smoke:tools` 84 pass |
| `checker-3c` (#104) | Its check sets a bare `GET /api/account` apart, and a new check fails if any request to our routes carries the shared string, the report id, the score or a personal detail (break 12) | `smoke:report-share` 52 pass |
| `guided-start` (#91) | Two waits in `smoke:start`, each with its reason | Three runs in a row, 78 pass each |
| `experience-4b` (#97) | The check's header says first which build it needs | Comment only |

Two notes on those. The line-ending fix reaches #110, #111 and #112 only
when #109 merges (their CI is Linux and is not affected meanwhile). And the
bullet-coach header already named the build lower down: the four failures
in the rehearsal came from running it the wrong way, not from the script.

**Left for merge day, because each needs its base in `main` first.** The
changes are in the patch named above.

| Branch (PR) | Change | When |
|---|---|---|
| `cta-pass` (#101) | Against 6C (#99): take 6C's side in the three panels, re-apply the words to its build buttons, update `smoke:tools` and `smoke:carry` (break 5, break 10) | Its own merge, wave 3A |
| `describe-addendum` (#93) | Against Education (#98): the hand change to `educationEntries.ts`, a unit test for it, the `smoke:education` sentence (break 4, break 8) | Its own merge, wave 2 |
| `karak-finish` (#112) | Against share-first (#95) and CTA (#101): the dashboard row directly under the share actions, the order and rotation tests, the `smoke:gates` checks of the card and of the download button's name (breaks 6, 10, 11) | Wave 3B |

**Two things that are not fixes**

- **Site #74 is gated by its merge only.** The price sentence is in the
  built home page unconditionally; the site cannot see the Karak switch. It
  stays out of every wave and merges in step S9, with the switch.
- **The post-download card is about 520px tall on a 390px phone** once
  share-first and the dashboard row are both in. Abdullah looks at it on the
  Preview before wave 3B; nothing is trimmed without his word.

**Revised effort (estimates, one person, from the time this rehearsal took)**

| Wave | Merging and resolving | Build and checks | Total |
|---|---|---|---|
| 1 | 30 min | 40 min | about 1 h 10 |
| 2 | 1 h 45 | 1 h | about 2 h 45 |
| 3A | 1 h 30 | 1 h 15 | about 2 h 45 |
| 3B | 45 min | 1 h 15 (three builds: off, production's switches, all on) | about 2 h |

About eight and three-quarter hours in all, against five and a half in the
first rehearsal, which counted no build and no browser check. Each wave
still fits a day with room for the production check and a rollback.
Waiting for CI on every stacked draft as it is retargeted adds about 5
minutes a merge and is included.

---

## 2. GTM: triggers, tags and Abdullah's publish steps

Nothing here is published by this document. Version 15 is live (rollback
Version 14). All Data Layer Variables below already exist; no new parameter
key is needed.

### 2.1 Held-stack events (nine event names, one tag)

| Event name | From | Parameters | Wave |
|---|---|---|---|
| `import_review_action` | #87 | `action`, `changes` | 1 |
| `fix_queue_viewed` | #83 | `surface`, `changes` | 2 |
| `fix_queue_action` | #83 | `action`, `fix_type`, `surface` | 2 |
| `fix_rewrite_action` | #96 | `action`, `fix_type` | 2 (sent only with AI fixes on) |
| `builder_experience_action` | #85 | `action`, `error_reason` | 2 |
| `bullet_coach_action` | #97 | `action`, `fix_type` | 2 |
| `builder_education_action` | #98 | `action` | 2 |
| `builder_layer_action` | #94 | `action` | 3A |
| `report_share_action` | #104 | `action` only (confirmed on the branch, 22 Dec: seven closed-list words) | 3A, sent only with the share switch on |

Simplest build: ONE trigger, custom event, regex
`^(import_review_action|fix_queue_(viewed|action)|fix_rewrite_action|builder_(experience|education|layer)_action|bullet_coach_action|report_share_action)$`,
and ONE GA4 event tag on it with event name `{{Event}}` sending `action`,
`changes`, `surface`, `fix_type`, `error_reason` from their existing
variables. An event not yet in production simply never fires, so the whole
list can be published once, with wave 1.

Existing events gain values only (`builder_step1_action`, `ai_helper_used`,
`cta_click`, `cv_import` with `file_type=pasted_text`): nothing to do in GTM.

### 2.2 Karak events (publish only at switch-on, section 3)

| Event name | Parameters | Values |
|---|---|---|
| `pricing_view` | none | |
| `checkout_started` | `variant`, `rail` | pack id; `ziina` / `paypal` |
| `checkout_completed`, `checkout_pending`, `checkout_failed` | `rail` (optional), `outcome` | the return word |
| `credits_spent` | `action`, `context` | `trial`, `tailor`, `job_pack`, `cover_letter`, `linkedin_message`; balance band `none` / `under_1000` / `1000_to_4999` / `5000_plus` |
| `credits_refused` | `action`, `outcome` | action; `sign_in` / `top_up` |
| `dashboard_action` | `action`, `outcome` (optional) | `view`, `tailor_new`, `top_up`, `status`, `company`, `open_application`, `open_master`, `check_cv`, `build_cv`; for `status` the status chosen |

One trigger, custom event, regex
`^(pricing_view|checkout_(started|completed|pending|failed)|credits_(spent|refused)|dashboard_action)$`;
one GA4 event tag sending `variant`, `rail`, `outcome`, `action`, `context`.
Never in any event: an email address, a job ad, CV text, a company, a title,
a balance or price as a number, a payment id.

### 2.3 Publish steps for Abdullah

1. GTM → the MakeMyCV web container → Workspace. Note the live version
   number at the top right of Versions.
2. Triggers → New → Custom Event → tick "Use regex matching" → paste the
   regex → name it `CE - held stack events` → Save.
3. Tags → New → Google Analytics: GA4 Event → the existing measurement id
   variable → Event name `{{Event}}` → add the parameters, each with its
   existing `DLV - <key>` variable → trigger from step 2 → name it
   `GA4 - held stack events` → Save.
4. Preview → open `app.makemycv.ae/builder` → do one action from the wave →
   the tag shows "Fired" with the parameters filled. Tag Assistant not
   opening is a known fault here: the method in the analytics audit note
   (reading the `collect` requests) is the fallback.
5. Submit → Version name `v16: held stack events` → Publish. Record the
   time; it is an annotation ("GTM v16: held events").
6. Rollback: Versions → the version noted in step 1 → Publish.

GA4: no new custom dimension is required for these (their keys are already
registered). A report by the new events works the day after publishing.

---

## 3. Switch-on sequence (separate from the merges)

Merging wave 3B changes nothing a visitor can see. Switching Karak on is a
second decision with its own yes, and each step below is a gate: the next
does not start until the one before is done and recorded.

| # | Step | Who | Done when |
|---|---|---|---|
| S1 | **Master CV immutability** (decision 7): accepting a tailoring plan stops updating the CV in the builder; the tailored copy lives only in the saved application | Claude Code, on a branch after wave 2 and 3A (they touch the JD Match panel); a held draft, reviewed | Merged on Abdullah's yes; `smoke:pack` proves the builder's CV is byte-identical before and after "Accept all" |
| S2 | **Bullet-fix gate** on `/api/fix-rewrite` (100 credits a session) | Claude Code, after #96 is in `main` | Same gate tests as the other three routes; with `NEXT_PUBLIC_AI_FIXES` off the route is still 404 |
| S3 | Merge follow-ups: credits option on 6C's typed-summary letter; dashboard row under #95's share actions; builder bar at 390px | Claude Code | `smoke:gates` on and off pass on `main` |
| S4 | **Accountant confirms the 5-year payment-record period** | Abdullah | His written yes, with the period. If the answer differs, `RETENTION` in `lib/credits/policy.ts` changes first |
| S5 | **Privacy wording, terms and refund page** on www (draft: part 2, section 5) | Claude Code drafts a site draft; Abdullah approves the words | Held site draft, merged only in S9 |
| S6 | **Test-row cleanup** (section 5) | Abdullah | Block 3 reads all zeros, users unchanged |
| S7 | **Launch offer date**: `NEXT_PUBLIC_KARAK_LAUNCH_START` = the switch-on day (YYYY-MM-DD) in Production. The offer runs 28 days from it; prices and the offer itself are in `lib/credits/pricing.ts` and are not touched | Abdullah sets the variable | Preview with the same value shows the offer dated correctly, and no crossed-out price outside the window |
| S8 | **Production variables**, test mode: `NEXT_PUBLIC_KARAK_CREDITS=1`, `PAYMENTS_MODE=test`, `ZIINA_API_TOKEN` (test), `TRIAL_HASH_SECRET`, `ADMIN_EMAILS`. Abdullah types them into Vercel himself; no value is ever pasted into a chat, a file or a log | Abdullah | Variables present (names only are checked) |
| S9 | **One release:** redeploy the app with S8, merge site #74 (home card sentence) and the S5 site draft, publish the GTM trigger and tag of 2.2 | Abdullah's switch-on yes; Claude Code merges, Abdullah publishes GTM | Production: `/credits` 200; a test purchase by Abdullah credits once; builder and checker still show no pill and still download with zero credits; www home card and policy say the same thing as the app |
| S10 | Daily re-check of recent Ziina payments for disputes | Claude Code builds before S11 | Runs and reports |
| S11 | **Real money** | Abdullah's separate yes | See below |

**S9 in test mode is Abdullah's test only (locked 21 Dec).** With
`PAYMENTS_MODE=test` a visitor's payment is a Ziina test payment: credits
are granted and no money moves. So the rule is: the switch goes on in
Production in test mode for Abdullah's own test purchase and nothing else,
and the same day ends one of two ways. Either the real-money pull request
(S11) is reviewed, merged and live, or the switch is taken off again and
site #74 and the policy text are reverted with it. **Test credits are never
left on sale to the public**, not overnight and not "for a few hours". If
anyone but Abdullah bought during the test, those rows show in block 1 of
the cleanup (section 5) and are removed before S11.

**S11, the real-money gate.** The code has no live mode on purpose:
`PAYMENTS_MODE` must be `test` and `payments.test.ts` fails otherwise. So
"`PAYMENTS_MODE=live`" is not a setting change. It is:

1. A pull request of its own that adds the live path (Ziina without
   `test: true`, the live token read from the same variable, the tests that
   pin test mode rewritten to pin both), reviewed line by line by Abdullah.
2. Preconditions: S1 to S10 done; no test rows (`test = true`) in
   `pro_payments`; a refund made by hand once in the Ziina dashboard on a
   test payment, to prove the route in `/admin/refunds` end to end.
3. Abdullah sets the live token and `PAYMENTS_MODE=live` in Production
   himself. One real AED 29 purchase by him, checked in the ledger, then
   refunded by hand.
4. Vercel Pro from the first sale (his earlier decision).

Rollback of the switch at any step: remove `NEXT_PUBLIC_KARAK_CREDITS` from
Production and redeploy, and revert site #74 and the policy text in the same
hour. Once a real customer holds credits the switch cannot simply go off:
their balance and the refund promise stand, so the routes must stay up or
every holder is refunded by hand first.

Known and accepted (Abdullah, 21 Dec): Ziina was not asked for written
approval of prepaid credits. PayPal's UAE fee page could not be read
(bot check); the sandbox test is fine to run, and PayPal stays secondary.

---

## 4. The 28 Dec read: inputs

### 4.1 Numbers to supply

Read-only in GA4 and Search Console. No figure is typed from memory: each
comes from a report, with its date range and filters written beside it.

| # | Number | Source | Who |
|---|---|---|---|
| 1 | Kept rate Step 1 → Step 2: users with `builder_step` `personal` vs `uaeEssentials`, in TWO parts: 18 Dec 14:18 to 20 Dec 13:29, and 20 Dec 13:29 to 27 Dec end of day. Step 1 users in each part (rule 3 needs about 300) | GA4 Events, slot 10 | Claude Code |
| 2 | The comparison: the clean days 12 to 17 Dec (61.4%, Muse and Abdullah's figure), re-read with the same filters. Also the 18 Dec read's 60.5% and the pre-1A 55.9%, for the record | GA4 | Claude Code |
| 2a | Filters on every number here: hostname is `app.makemycv.ae` (no `localhost`), and `audit_check` traffic is excluded (named in the locked rule; how it is marked in GA4 is confirmed on the day and written down). Each number is written with its filters beside it | GA4 | Claude Code |
| 3 | `builder_step1_action` by value: `next_clicked`, `skip_clicked`, `missing_shown` (with `error_reason`), `email_prompt_shown` / `_accepted` / `_skipped` | GA4, slots 23 and 12 | Claude Code |
| 4 | **Guardrail:** `cv_export` by `email_present` (`yes` / `no`), from 18 Dec 14:30 on; share of `no` | GA4, dimension "Email present" | Claude Code |
| 5 | `cv_export` per day and exporting users per day, 4 to 27 Dec | GA4 | Claude Code |
| 6 | Step 1 → export rate (users reaching `personal` who export) for the same three periods | GA4 | Claude Code |
| 7 | Kept rate by device (phone / desktop) and by start method (the saved exploration "18 Dec read - Step 1 by start method") | GA4 | Claude Code |
| 8 | Builder arrivals from www redirects after 20 Dec 12:53, and sessions landing on the home page after the title change of 20 Dec 13:54 | GA4 landing page | Claude Code |
| 9 | Search Console: clicks, impressions, CTR and position for the home page and for the site, 7 days before and after 20 Dec; the brand-query count | GSC | Claude Code |
| 10 | Clarity: ten Step 1 sessions after 20 Dec 13:29, what people do at the email field and at "Skip for now" | Clarity | Muse or Abdullah |
| 11 | Reply rate or any message from users who could not be contacted (no email on the CV) | inbox, reviews | Abdullah |
| 12 | Whether Abdullah's own sessions are in the window (no internal-traffic rule exists) and roughly how many | his memory | Abdullah |

### 4.2 Annotations that split the window (already recorded)

18 Dec 14:18 1B live; 14:23 GTM v15 (`email_present` readable from 14:30).
20 Dec 12:53 www redirects to the app; 13:29 cookie banner no longer covers
Continue; 13:54 home title and description changed; 15:20 free tools 6A.

### 4.3 Decision rules (locked by Muse and Abdullah, 21 Dec 2026)

These replace the proposals of the first version of this document.

1. **Keep 1B** if the Step 1 → Step 2 kept rate AFTER the banner fix of
   20 Dec 13:29 is at or above about 60.5%, and the guardrail (rule 2)
   holds.
   - Compare with the clean days 12 to 17 Dec: 61.4%.
   - The window is split at 18 Dec 14:18 (1B live) and at 20 Dec 13:29
     (banner fix). The part between the two is reported, not decided on.
   - `localhost` and `audit_check` traffic is excluded.
   - There is no internal-IP rule in the stream, so Abdullah's and Muse's own
     sessions cannot be removed. **The read therefore claims no proven
     lift**: it says whether 1B held the rate, in those words.
2. **Guardrail.** If more than 10% of `cv_export` events from 18 Dec 14:30
   have `email_present = no`, 1B stays only with a stronger email ask before
   the download, and guided start (#91) waits for that fix. The stronger ask
   is not designed or built; it would be a new held draft on Abdullah's
   brief.
3. **Too little data.** Under about 300 Step 1 users in either part of the
   window: extend the read by one week instead of deciding. Merges of the
   non-builder work (samples, import: wave 1) may still proceed with
   Abdullah's approval.

4. **Low kept rate** (locked 22 Dec; "post-banner" is the part after
   20 Dec 13:29):
   - **58.0% to 60.4%:** 1B stays. The read is extended one week. Guided
     start (#91) waits.
   - **Below 58.0%:** 1B's soft gate is rolled back to a required name and
     email on the first screen, "Skip for now" is removed, the
     `email_present` guardrail on `cv_export` is kept, and waves 2 and later
     are paused for a review by Muse and Abdullah.

The rollback under rule 4 is a code change, not a revert of PR #82: a plain
revert would also remove `email_present`. It would be its own held draft
(validation back on the Personal step, Skip removed, `recordCvExport()`
untouched), merged on Abdullah's yes, with an annotation. Not built. Still
his to say at that point: whether the one-time email question before a
download stays, since with a required email it would rarely show.

Order of the rules when more than one applies: rule 3 first (too little
data means no decision at all), then the rate (rules 1 and 4), then the
guardrail (rule 2) on top of whatever the rate says.

What follows for the waves:

| Read result | 1B | Wave 1 | Wave 2 | Wave 3A | #91 |
|---|---|---|---|---|---|
| 60.5% or above, guardrail holds | kept | goes | goes | goes | in 3A |
| 60.5% or above, over 10% of exports with no email | kept, with the stronger email ask (4.5) | goes | goes | goes without #91 | waits for the stronger ask |
| 58.0% to 60.4% | stays; read extended one week | goes on his word | goes on his word | goes on his word, without #91 | waits |
| Below 58.0% | soft gate rolled back, Skip removed, guardrail kept | goes on his word | paused for review | paused for review | waits |
| Under about 300 Step 1 users in either part | no decision; read extended one week | may go with his approval | waits | waits | waits |

Locked on 22 Dec: in the 58.0% to 60.4% band, waves 2 and 3A go on
Abdullah's word; only guided start (#91) waits for the extended read.

### 4.5 The stronger email ask (design brief, only if the guardrail breaks)

Not built. Built only if more than 10% of exports from 18 Dec 14:30 have
`email_present = no`, as a held draft on Abdullah's word.

- **Where:** the Review step, directly above the Download buttons. An inline
  field, not a dialog.
- **What it says:** one plain reason, in the words already used:
  "Recruiters use it to contact you. It is saved in this browser."
- **What it does:** typing an address saves it to the CV like the Personal
  step's field. A half-typed address gets the amber line, never red, with
  its room reserved so the Download buttons do not move.
- **"Download anyway" remains.** The download is never held back, no button
  is ever disabled, and nothing is charged, gated or delayed. This is a
  question, not a paywall or a gate.
- **Asked once per CV:** shown while the CV has no email and this CV has not
  been asked. After an answer or one download without it, it is not shown
  again for that CV. "Start a new CV" clears the mark. (Today's mark is once
  per browser; once per CV is the change.)
- **Not changed:** JD Match's download, the first screen (still never
  blocks), `getMissingItems()`, the Review step's amber list.
- **Measured by:** the same `email_present` share, plus the existing
  `email_prompt_shown` / `_accepted` / `_skipped` values. No new event name
  and no new parameter key.
- **It replaces the existing one-time dialog** (locked 22 Dec). A CV with
  no email no longer opens `ExportGateDialog` for that reason; the person is
  asked in one place, on the Review step. The dialog stays for what it
  lists today (a malformed email, unfilled blanks, missing items), and a
  download from the top bar, where there is no Review field, goes through
  with the same "once per CV" mark.

### 4.6 To confirm on the read day

- **`audit_check`:** how that traffic is marked in GA4 (a source, a query
  key, a campaign) is confirmed in the property and written beside every
  number. If it cannot be separated, the read says so.
- **`report_share_action`:** confirmed on 22 Dec after the 3C changes: one
  parameter, `action`, seven closed-list words. Nothing to confirm on the
  day; it reaches GA4 only after the GTM version of 2.1 and only with the
  share switch on.

### 4.7 After the waves

The next read needs one quiet week after wave 3A. Home title: no other title
change before the read of about 17 Jan 2027.

---

## 5. Cleanup SQL: timing and guard

**When:** after Abdullah's last Preview sitting (the N1 to N7 steps on the
`karak-finish` Preview, and any PayPal sandbox test), and **before S8**. It
is step S6. Never after a real customer has bought: block 2 deletes every
ledger line.

**Where:** Supabase → project makemycv → SQL Editor. Preview and production
share this database.

**Block 1, the guard. Stop unless `live_payments` is 0.**

```sql
select
  (select count(*) from public.pro_credit_ledger)                   as ledger_rows,
  (select coalesce(sum(delta), 0) from public.pro_credit_ledger)     as credits_total,
  (select count(*) from public.pro_payments)                         as payment_rows,
  (select count(*) from public.pro_payments where test is not true)  as live_payments,
  (select count(*) from public.pro_credit_marks)                     as marks,
  (select count(*) from public.pro_users)                            as users;
```

Expected today: `ledger_rows` 2, `credits_total` 24000, `payment_rows` 2 or
more, **`live_payments` 0**, `marks` 0, `users` 7. A tailoring run during a
sitting changes the first two or adds a mark; a later sign-up changes
`users`. If `live_payments` is anything but 0, do not run block 2: tell
Claude Code what the row is.

**Block 2, remove the test rows.**

```sql
delete from public.pro_credit_ledger;
delete from public.pro_payments where test = true;
delete from public.pro_credit_marks;
```

**Block 3:** run block 1 again. Expected: 0, 0, 0, 0, 0, and `users` as it
was. Record the time and the two results in the switch-on record.

Left alone on purpose: accounts, saved applications, tracking statuses. If a
sitting happens after the cleanup, run the three blocks again before S8.

---

## 6. Risks and deviations

| # | Risk or deviation | Effect | Owner | Decide or do by |
|---|---|---|---|---|
| 1 | Combined tree built and checked once (22 Dec); five kinds of check not run on it (1.8) | A fault in carry, sign-in, the banner, OCR or the PDF comparison could still show on the day | Claude Code | Each wave day, before "done" |
| 2 | Seven breaks git does not report, found on 22 Dec. Six source-branch fixes are done; three remain for merge day, as a patch (1.8) | A wave stops at its checks if the patch is forgotten | Claude Code applies the patch at #93, #101 and #112 | Waves 2, 3A, 3B |
| 3 | Rules locked, band included (22 Dec): in 58.0% to 60.4% waves 2 and 3A go on his word, #91 waits | None open | Abdullah, Muse | Closed |
| 4 | `email_present = no` share unknown until read; over 10% holds #91 and needs the stronger email ask (brief in 4.5, not built) | #91 leaves wave 3A; a new held draft is needed | Claude Code reads it and builds on Abdullah's word | 28 Dec |
| 5 | 1B window is split at 20 Dec 13:29, has three other changes on 20 Dec, and no internal-IP rule | No proven-lift claim can be made (rule 1) | Muse and Abdullah, locked 21 Dec | 28 Dec |
| 6 | Three waves within a week | The next read cannot separate them | Abdullah (spacing) | With each wave's yes |
| 7 | Education rule changed by hand, tests silent | Wrong rule ships unnoticed | Claude Code (adds a test) | Wave 2 |
| 8 | `fix_rewrite` migration state unverified | AI fixes' cost not logged if absent | Claude Code runs the read-only one-liner (1.0); Abdullah decides on applying | Only before the AI fixes switch; gates nothing else (locked 21 Dec) |
| 9 | `NEXT_PUBLIC_EMAIL_MY_CV` has no backend | A dead form if switched on | Abdullah (keep off) | Standing |
| 10 | Master CV still updated by "Accept all" | Dashboard promise untrue for the builder | Claude Code builds S1 | After wave 3A |
| 11 | 5-year record period unconfirmed | Privacy wording cannot be published | Abdullah (accountant) | Before S5; no date given yet |
| 12 | Ziina written approval declined | Account could be paused by the provider | Abdullah (accepted, 21 Dec) | Closed; revisit if Ziina writes |
| 13 | PayPal UAE fees unread; PayPal never sandbox-tested | Net-per-pack table is unverified for PayPal | Abdullah runs the sandbox test or drops PayPal | Before S9 |
| 14 | S9 in test mode gives free credits to anyone | Credits with no money behind them | Abdullah: his test only, then S11 the same day or the switch off again (locked 21 Dec) | The switch-on day, before it ends |
| 15 | Site sentences typed by hand ("from AED 29") | A price change must be made in two repositories | Claude Code | At any price change |
| 16 | Test rows in the production database | A cleanup after a real sale would delete real credits | Abdullah | Before S8 |
| 17 | Vercel Hobby limits; Pro at first sale | A build or function limit on a busy day | Abdullah | At S11 |
| 18 | Clarity cookie outside the EU, CTA wording, OCR preview switch, NOC field (the 3C questions were answered 21 Dec) | Open owner decisions carried from earlier briefs | Abdullah | Before the wave that contains each |
| 19 | Real phone and screen reader never used on any held draft | Faults only a device shows | Abdullah, with the device pack (#103) | Before wave 3A |
| 20 | Proposed wave dates fall in a holiday week | Fewer visitors, slower reads | Abdullah, Muse | 28 Dec |
| 21 | #104 now matches the 3C decisions (22 Dec), checked in a browser at desktop and 390px, not on a real phone | A phone-only fault on the shared page | Abdullah, with the device pack | Before wave 3A |
| 22 | Too little data on 28 Dec | Read extended one week to 4 Jan; waves 2 and 3A move with it | Muse, Abdullah | 28 Dec |
| 26 | Wave 3A without #91 was not rehearsed | If #91 is held back, 3A's tree differs: fewer conflicts expected, but untested | Claude Code re-runs the 3A part without #91 once the read says so | 28 Dec to 1 Jan |
| 27 | Post-download card is about 520px tall at 390px once share-first and the dashboard row are both in | More than half a phone screen after a download | Abdullah looks on the Preview; Claude Code trims on his word | Before wave 3B |
| 28 | Lint is at 10 once #91 is in, cap 11 | The cap can drift back up | Claude Code lowers it in the wave that merges #91 | Wave 3A, or later if #91 waits |
| 24 | Below 58.0% the 1B rollback is a new code change, not a revert | Days between the read and the rollback going live | Claude Code builds on Abdullah's word | 28 Dec, the same day if it applies |
| 25 | `audit_check` marking in GA4 not confirmed | The exclusion in rule 1 may not be possible as stated | Claude Code confirms in the property | 28 Dec |
| 23 | A shared score link never expires and can be hand-made | Someone shows a score they did not get | Accepted with the "self-reported" label (21 Dec) | Closed |

## 7. Record to fill in

For each wave: the yes (who, when, words), rollback deployment ids, each
merge (pull request, time, commit), deployment time, annotation text and
time, GTM version, synthetic check result, anything reverted.
