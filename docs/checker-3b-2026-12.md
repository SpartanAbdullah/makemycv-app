# Checker 3B: AI-guided fixing (built 20 Dec 2026, NOT released)

Branch `checker-3b`, stacked on `checker-3a` (PR #83). Draft pull request.
It merges only on the owner's yes after the 28 Dec read of Step 1 experiment
1B, and only after 3A. The AI rewrites are behind `NEXT_PUBLIC_AI_FIXES`,
which is off everywhere.

## What it adds

1. **AI rewrite of the person's own line, per finding** (switch
   `NEXT_PUBLIC_AI_FIXES`). In the builder's fix queue, for the findings
   about wording (action verbs, figures, long bullets, filler words, the
   summary), the person's own lines that the finding is about are listed,
   each with "Rewrite with AI". A rewrite is shown under the original with
   **Accept** (replaces that line), **Edit**, **Skip**, and after an Accept,
   **Undo** (puts back the exact line, and only if the line has not been
   changed since). A figure the model cannot know is a "How many?" box;
   Accept is never blocked: left empty, the line is saved without the blank
   and without a figure.
2. **Summary rewrite from the person's facts only**: the summary, the
   headline, the job titles with their years and up to 12 skill names. No
   name, contact details or employers.
3. **The job the person is aiming for, on the report** (not behind the
   switch; it sends nothing new). Two optional boxes. A job title: which of
   its words are in the headline or job titles, elsewhere in the CV, or
   nowhere (worked out in the browser). A job ad: the ad comes back with the
   words the CV shows and the words it does not, marked in the ad's own text.
   Only the ad is sent (the existing `/api/jd-match`); the CV is compared in
   the browser. No percentage is promised, and a place ("Dubai", "UAE") is
   never listed as a skill (`lib/jdMatch/locations.ts`, which JD Match now
   uses too). "Tailor my CV to this job" opens the builder's import review
   and then JD Match with the ad in the box (`lib/jdMatch/carry.ts`,
   sessionStorage, never the address).
4. **"Not mine"** on JD Match (the coach, the chips, the ad view, the pack's
   list, the gaps sent to the tailoring prompt): a term the person says is
   not true of them still counts as a gap and is never offered again
   (`lib/jdMatch/declined.ts`, this browser only, cleared by "Start a new CV").
5. **An exact Undo after "Accept all"** on JD Match, with the CV score
   either side ("Your CV score went from 67 to 69", counted, never promised).
   The intro says so, and says that "Download for this job" gives a copy and
   leaves the main CV untouched.

## The checks on a rewrite (`lib/fixRewrite/reply.ts`)

The model proposes; the code decides. A rewrite is dropped, never repaired,
when it has: a figure that was not sent; a tool or licence that was not sent;
a stronger claim ("managed", "improved", "senior") than the source; a
capitalised name that was not sent; a month that was not sent; more blanks
than the finding allows (two for the figures finding, one for the summary,
none elsewhere); or nothing but a cosmetic change. A dropped rewrite and the
model's own "no" are both a 422 that the page shows in plain ink ("There was
no honest way to reword this line…"). What the checks cannot see: a change
of meaning made of the person's own words. That is why nothing is written
before Accept and the original stays on screen beside the suggestion.

## What is sent, and when

Nothing before the consent press: the first "Rewrite with AI" in a browser
shows the sentence and two buttons (`mmcv_ai_fix_consent`, a "1").

| Request | Sent | Never sent |
|---|---|---|
| A bullet | that bullet, the job title of its role, which finding | name, contact details, employer, dates, any other line |
| The summary | summary, headline, job titles with years, up to 12 skill names | name, contact details, employers, education, bullets |
| The job ad (report) | the ad's text | anything from the CV |

Nothing is stored or logged. Each call writes one anonymous row to the cost
log under the label `fix_rewrite`.

## Cost (real model, made-up CVs, 20 Dec 2026)

`node scripts/fix-rewrite-eval.mjs`, claude-haiku-5-5 at low effort, list
prices of `lib/config/aiPricing.ts`. One press is one call (two when the
first reply cannot be read).

| Made-up CV | calls | shown | honest "no" | unreadable | input tok | output tok | cost (USD) | median time |
|---|---|---|---|---|---|---|---|---|
| Weak bullets: every wording fix pressed once | 14 | 13 | 1 | 0 | 9,226 | 2,689 | 0.00227 | 1.1 s |
| Clean CV | 3 | 1 | 2 | 0 | 2,230 | 981 | 0.00071 | 1.8 s |
| Fresher (summary only) | 1 | 1 | 0 | 0 | 800 | 767 | 0.00046 | 3.5 s |
| All | 18 | 15 | 3 | 0 | 12,256 | 4,437 | 0.00344 | |

- A bullet: about USD 0.00008 to 0.00023. A summary: about USD 0.0005 to 0.0006.
- A whole fix session on the worst made-up CV: about a quarter of a US cent.
- A report costs nothing new. The job panel's one call is the existing JD
  Match read, already logged as `jd_match`; it was not measured here.
- Limits: 20 rewrites a day and 4 a minute per IP, one spend unit a call.
- The first run found a fault the mocked browser check could not: with room
  for 600 tokens all three summaries came back cut off (the model's thinking
  counts against the limit). The limits are now 1,500 and 3,000
  (`FIX_MAX_TOKENS`); the second run had no unreadable reply.
- 18 calls are a smoke test, not a rate. The share of honest "no" answers
  will differ on real CVs.

## Before it is switched on

- The owner's yes.
- The privacy policy on www names it in the "AI features" paragraph (not
  written; the site has no change for 3B yet).
- `supabase/migrations/20261220_ai_usage_fix_rewrite.sql` applied to the
  production project, or the cost rows for `fix_rewrite` are refused (the
  feature still works; its cost is not logged).
- GTM: `fix_rewrite_action` is in no trigger. `ai_helper_used` already is, and
  gets a new `helper` value, `fix_rewrite`.

## Checks

- `npm test`: 6 suites pass. New: `lib/fixRewrite/fixRewrite.test.ts`,
  `lib/jdMatch/threeB.test.ts`.
- `npm run smoke:fix-rewrite` (new): 120 checks with the switch on (weak
  bullets, fresher, manager with a job ad, each at 1280 and 390 px), 46 with
  a build without the switch (`SMOKE_FIXES=off`). axe: no serious or
  critical finding on the queue panel or the report's job panel.
- `npm run smoke:queue` (3A) and `npm run smoke:builder` pass on this branch.
- Not done: a real screen reader; a real phone; real-model calls through the
  browser (the browser check answers the two AI routes itself).

## Not changed

The rubric and every score; the checker's parse prompt (the January prompt
question is untouched); titles and meta; the paywall code; the JD Match
coach's own "+N%" beside a gap (it is the share of the match score that term
carries, and it was there before; whether it stays is the owner's call).
