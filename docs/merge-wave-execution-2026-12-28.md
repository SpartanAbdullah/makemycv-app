# Merge-wave execution pack for the 28 Dec read (written 21 Dec 2026, rules locked 21 Dec)

A plan to be carried out only on Abdullah's word. Writing it merged nothing,
switched nothing on and published nothing. Every pull request named here is
still a held draft.

Sources: the merge rehearsal (`docs/merge-train-2026-12-28.md`, held draft
#102), the Karak documents on `karak-finish` (#112), and the repository as it
stood on 21 Dec (app `main` 8ef2fa7).

**Read this first: what is and is not known.**

- The rehearsal covered 18 app branches and 5 site branches. It did NOT cover
  the Karak stack (#108 to #112), checker 3C (#104) or site #74. Their
  conflicts below come from a file-level comparison against single branches,
  not from a build of the combined tree. A second rehearsal that includes all
  of them is now a gate for waves 3A and 3B (section 1.7). It has not been
  run.
- `next build`, the PDF checks and every browser check have never been run on
  a combined tree. They run on merge day, per wave.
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

### 1.7 The second rehearsal (gate for waves 3A and 3B; not run yet)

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
- When: #104's three changes are on its branch since 22 Dec, so it can run
  any day before wave 3A's. Proposed 31 Dec or 1 Jan. Claude Code runs it on Abdullah's word; it
  merges nothing.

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
| 58.0% to 60.4% | stays; read extended one week | goes on his word | goes on his word (the rule holds back only #91) | goes without #91 | waits |
| Below 58.0% | soft gate rolled back, Skip removed, guardrail kept | goes on his word | paused for review | paused for review | waits |
| Under about 300 Step 1 users in either part | no decision; read extended one week | may go with his approval | waits | waits | waits |

One reading of mine in that table, for him to confirm: in the 58.0% to
60.4% row the locked rule names only #91 as waiting, so waves 2 and 3A are
shown as going on his word. If he meant them to wait for the extended read
too, the row changes.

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
- **Open for him:** whether the existing one-time dialog before a download
  is replaced by this field or kept beside it. Recommended: replaced, so a
  person is asked in one place.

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
| 1 | Combined tree never built or browser-checked | A wave can fail on merge day | Claude Code | Each wave day, before "done" |
| 2 | Karak stack, #104 and site #74 not in any rehearsal yet | Unknown conflicts in 3A and 3B | Claude Code runs the second rehearsal (1.7) on Abdullah's word | 31 Dec or 1 Jan; gate for 3A and 3B |
| 3 | Low-rate rule locked 22 Dec. Open: whether waves 2 and 3A wait in the 58.0% to 60.4% band (4.3) | A wave could go or wait against his intent | Abdullah | 28 Dec, before the numbers are opened |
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
| 24 | Below 58.0% the 1B rollback is a new code change, not a revert | Days between the read and the rollback going live | Claude Code builds on Abdullah's word | 28 Dec, the same day if it applies |
| 25 | `audit_check` marking in GA4 not confirmed | The exclusion in rule 1 may not be possible as stated | Claude Code confirms in the property | 28 Dec |
| 23 | A shared score link never expires and can be hand-made | Someone shows a score they did not get | Accepted with the "self-reported" label (21 Dec) | Closed |

## 7. Record to fill in

For each wave: the yes (who, when, words), rollback deployment ids, each
merge (pull request, time, commit), deployment time, annotation text and
time, GTM version, synthetic check result, anything reverted.
