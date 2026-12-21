# Education step: parity with the Experience step (built 20 Dec 2026, NOT released)

Branch `education-4a`, on `experience-4a` (PR #85). Draft pull request. It
merges only on the owner's yes after the 28 Dec read of Step 1 experiment
1B, and after 4A.

## What changed

1. **Labels and messages.** One list (`EDUCATION_FIELD_LABELS` in
   `lib/utils/educationEntries.ts`) draws the labels and writes the
   messages, so a message can never name a field by another word:
   Qualification (required), School or university (required), Field of
   study (optional), Start date (required), End date (optional), City
   (optional), Achievement or grade (optional). "Start year", "End year"
   and "Notes" are gone. The Review step's list says "Start date is still
   empty".
2. **Month and year**, the Experience step's control. What is stored is the
   same string as before: a year alone ("2018") is still a whole date, and
   every CV saved with years reads as it did. A date the control cannot read
   stays as the text it is.
3. **Reversed dates** get the same line and "Swap the dates" as a job's
   dates. Nothing is blocked.
4. **Empty cards are ignored.** Continue no longer stops on a card nobody
   typed in: it takes it off the list with a toast and an Undo (the toast
   sits above the Continue bar, 4A's rule). When every card is untouched
   the step goes on as it is.
5. **A started entry** still needs the same three things as before (a
   qualification, a school, a start date; the year is enough). No rule was
   loosened or tightened; the shared `educationSchema` is unchanged.
6. **Achievement or grade** (the old "Notes" box, same stored field) is
   optional, with one gentle line that is always there, so nothing moves,
   and is never an error.
7. **City** is new: an optional free-text box with suggestions (the
   emirates and common cities), any text taken. It is stored as
   `education[].location` and printed after the school's name ("Example
   University, Sharjah") by every template, the PDF and the Word file
   through one function, `schoolLine()`. With no city, the school prints
   exactly as before. A city already in the school's name is not repeated.

## Analytics

`builder_education_action { action }`: `continue_blocked`,
`empty_entries_removed`, `empty_entries_restored`, `dates_swapped`,
`skip_clicked`. One closed-list word, nothing typed. Not in GTM.

## Checks

- typecheck clean, lint at the cap, `npm test` 6 suites pass
  (`lib/utils/educationEntries.test.ts` is new: 15 tests, among them that
  no template, the PDF or the Word file reads `edu.school` directly).
- `npm run smoke:education` (new): 69 checks, a made-up fresher and a
  made-up manager, each at 1280 and 390 px. axe: nothing serious or
  critical.
- `smoke:experience` (105) and `smoke:builder` pass on this branch
  (`builder-smoke` now fills the new labels).
- Not done: a real phone, a real screen reader; the PDF and Word file with
  a city were not opened by eye (the unit test pins the one function they
  all call).

## Deviations and open points

- The brief asked for "Emirate/city suggestions". Education had no city
  field, so one was added and printed. If the brief meant another field,
  the box and `schoolLine()` come out in one commit.
- The imports do not fill the city (the parsers do not read one for a
  school), so the import review has no field for it.
- The held describe addendum (#93) changes the rule to "one year in either
  box". This branch keeps today's rule (a start date). The two will conflict
  in `cvRequirements.ts` and `EducationStep.tsx`; which rule wins is the
  owner's call.
- "1C" (rewording Step 1) is not built, so parity was taken from 4A alone.
