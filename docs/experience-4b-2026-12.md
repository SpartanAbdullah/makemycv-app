# Experience 4B: coaching on a bullet, and no promised percentage on JD Match (built 20 Dec 2026, NOT released)

Branch `experience-4b`. Draft pull request against `base-3b-4a`, which is
nothing but the merge of the two held branches it needs: `checker-3b` (#96,
itself on `checker-3a`, #83) for the rewrite route and its guards, and
`experience-4a` (#85) for the reworked Experience step. Release order:
#83, #96, #85, then this. Nothing merges before the owner's yes after the
28 Dec read of Step 1 experiment 1B.

## Part A: JD Match states no uplift

The coach's chip beside each gap read "+13%": that term's share of the match
score, which looked like a promised result. It now names the kind of
requirement ("Hard skills", "Tools & software", …) and no figure. Nothing
else on JD Match or on the report's job panel stated an uplift.

Proof (also a unit test, `lib/bulletCoach.test.ts`, "JD Match states no
uplift", which reads every file of `components/jdmatch/` and the report's
job panel with comments removed):

```
grep -rnE '\+\s*\{[^}]*\}\s*%|\+\s*[0-9]+\s*%' components/jdmatch components/resume-checker/ReportJobTarget.tsx   → no match
grep -rniE 'boost|guarantee|more likely|increase your chances|higher chance' components/jdmatch components/resume-checker/ReportJobTarget.tsx   → no match
grep -n 'lift(' components/jdmatch/JdCoach.tsx   → no match
```

The match score itself (a number out of 100 for this ad) is unchanged, and
gaps are still put forward in the same order. The browser check reads the
JD Match page and finds no "+N%" on it.

## Part B: the Experience step

1. **A tip under a weak bullet** (`lib/bulletCoach.ts`, `BulletCoach.tsx`).
   One plain line, the most useful first: a duty opener ("Responsible for",
   "Duties included", "Worked on"…, named in the person's own capitals), no
   action at the start, a line over 40 words, or no figure. It follows what
   is in the box, never blur, so nothing moves during a click. "Hide tip"
   hides it for that kind of line. It never blocks: the box is not marked as
   an error, nothing is red, Continue and the save are untouched. A line of
   fewer than four words, or with a blank still to fill, gets no tip.
2. **Improve this bullet** (behind `NEXT_PUBLIC_AI_FIXES`, off everywhere).
   The 3B rewrite of that one bullet: the same route, the same guards on the
   server (no figure, tool, licence, name, month or stronger claim that was
   not sent), the same consent press and mark. The suggestion sits under the
   line with **Accept** (replaces the line; never blocked, a "How many?" box
   left empty is dropped with no figure), **Edit**, **Skip**, and after an
   Accept, **Undo** back to the exact line. The line is untouched until
   Accept. A suggestion is dropped when the person types something else in
   the box.
3. **Example bullets on the first job**, while it has a job title and no
   bullet. Up to three from the existing bank for that kind of job, each
   with "__" where a figure would go; an example that holds a digit is never
   shown. The card says they are examples, not facts about the person.
4. **Number chips** on a line with no figure: "How many a day?", "How many a
   month?", "Team size?", "Worth how much (AED)?", "By what %?". A chip
   opens one box for the person's number and shows how the line will read;
   nothing is added without a number, and no phrase holds a figure of its own.
5. **Consent, analytics, cost.** Consent before the first call (shared with
   3B). `bullet_coach_action { action, fix_type }`, closed lists, never the
   text or the number; `nudge_shown` once per page load. Each call is logged
   through the existing cost log under `fix_rewrite` (the label is shared
   with 3B: the log cannot tell the two screens apart).

## Cost

No new measurement: it is the same request as 3B's bullet rewrite. From the
real-model run of 20 Dec (`docs/checker-3b-2026-12.md`): about USD 0.00008
to 0.00023 a bullet, 20 a day and 4 a minute per IP. The tips, examples and
chips cost nothing and send nothing.

## Checks

- typecheck clean, lint at the cap (11), `npm test` 6 suites pass
  (`lib/bulletCoach.test.ts` is new), `next build` ok.
- `npm run smoke:bullet-coach` (new): 116 checks with the switch on (a
  made-up fresher and a made-up manager, each at 1280 and 390 px), 62 with a
  build without the switch. axe: no serious or critical finding.
- On this branch the older checks still pass: `smoke:experience` (4A, 105),
  `smoke:fix-rewrite` (3B, 120), `smoke:queue` (3A), `smoke:builder`.
- Not done: a real screen reader, a real phone, real-model calls through
  the browser, the Projects step (its bullets get no tip).

## Before release

Everything on 3B's list (the owner's yes, the policy on www, the migration)
before `NEXT_PUBLIC_AI_FIXES` is switched on. GTM: `bullet_coach_action`.
The tips, examples and chips are not behind a switch: they go live with the
merge.
