# Describe addendum: date of birth, unplaced sentences, section state, grammar (2026-12-20)

**Status: built, NOT released.** Branch `describe-addendum`, a draft pull request off
`main`. It merges only on the owner's word after the 28 Dec read. No score rubric change,
no analytics change, checker and JD Match untouched. Synthetic data only.

## Root causes and fixes

### 1. A date of birth typed into a description vanished

- **Cause.** The model is told never to return an age or a date of birth, and the draft
  has no field for one, so the date was dropped by design. Nothing on the review said so.
  A file import, by contrast, shows the date as a field with a Remove button.
- **Fix.** The browser reads the typed text itself (`lib/describe/leftovers.ts`). A full
  date beside a birth cue ("born on", "DOB:", "date of birth") goes into the same field
  a file import fills, so the review shows it, editable, with Remove. A birth year alone,
  or an age, is not imported, and the review says so in a sentence.
- A job's date is never taken for a date of birth: the cue has to be there.
- What is sent to the AI service is unchanged (the text with emails, phone numbers and
  links removed). The date of birth was in that text before and still is.

### 1b. "We couldn't place this" never appeared for a description

- **Cause.** The review's list is fed by a file's unplaced lines. A description has none:
  pieces the checks refused were counted ("we left out 2 items") but the sentences the
  model simply did not use were neither counted nor shown.
- **Fix.** After the draft comes back, each typed sentence is compared with the draft's
  words. A sentence with fewer than half of its content words in any field is listed
  under "We couldn't place this", with a line that speaks of what was typed, not of a
  file. Short sentences ("Thanks.") are never listed.
- **Limit.** It compares words, so a sentence whose facts were used in different words can
  be listed too. That is the cheap error: the person reads it twice.

### 2. Imported sections read "not started", and the download said "2 required details missing"

Reproduced with a made-up description: one job with no dates, one degree with a
graduation year.

- **Cause A, the degree (a false "missing").** The rule asked for a start year. A draft
  from a description puts a single year in the end-year box (it is when the degree was
  finished); a file import puts a single year in the start-year box. So the same degree
  was complete from a file and "Start year is still empty" from a description.
- **Fix A.** One year is enough, in either box: in the list of missing details
  (`cvRequirements.ts`), in the Education step's own Continue rule (`educationSchema`) and
  in its field hint. A degree with no year at all is still asked for one.
- **Cause B, the job (a true "missing", wrongly described).** A job with no dates really
  is missing its start date. But the progress bar called the whole section "not started":
  it only knew "visited and left incomplete" from "never visited", and an imported section
  has never been visited.
- **Fix B.** A required section that holds content is never "not started"; it reads "needs
  attention" until its missing detail is filled (`sectionHasContent()`).
- **Result for that description:** Education complete, Experience "needs attention", and
  the download dialog lists one true item per job without dates.
- **File import, checked.** A file's single year already landed in the start-year box, so
  it did not show the false "missing". It did share cause B, and gets the same fix.

### 3. "1 role have no bullets"

- **Cause.** The sentence made the noun plural by count and left the verb as "have".
- **Fix.** "1 role has no bullets", "2 roles have no bullets". The words only; the check
  and its points are unchanged.

## Checks

- `tsc`, lint (11), `npm test` (6 suites), `next build`.
- `npm run smoke:describe-leftovers` (new, 390px, mocked AI route): 19 of 19. Date of birth
  field and Remove, the unplaced list, section states after import, the download dialog,
  the grammar, and the same checks after a file import.
- `smoke:builder` passes.
- Pictures: `_cowork/describe-addendum-2026-12-20/` in the parent folder.

## Deviations and things to know

- **The Education rule changed**, which is more than a state fix: Continue on the Education
  step now accepts an entry with an end year and no start year. It is the same rule
  everywhere, and nothing that passed before fails now.
- **The missing-item label reads "Year is still empty"** (was "Start year is still empty").
- **A birth year alone is not imported** ("born in 1995"). A year is not a date of birth,
  and printing a guess on a CV is worse than asking.
- **A job without dates is still reported missing.** That is true and unchanged; only the
  section's label changed.
- **Not run against the real model.** The route is mocked in the browser check; the
  unplaced list depends on what the model writes, so real drafts may list more or fewer
  sentences than the made-up one.
- No new analytics event or parameter. The review's existing counts are unchanged.

## Expected conflicts

- 5A (#87) rewrites the review's unplaced block and its header note: a text conflict in
  `components/import/MappingReview.tsx` is likely there. Keep 5A's block and carry over
  the description wording and the two "not imported" sentences.
- Guided start (#91) touches `BuilderShell.tsx` near the section states: check at merge.
