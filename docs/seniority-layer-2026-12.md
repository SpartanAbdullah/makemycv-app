# Seniority layer: accept without a number, career stage, Board & Advisory, longer notice, print switches (2026-12-20)

**Status: built, NOT released.** Branch `seniority-layer`, a draft pull request off `main`.
It merges only on the owner's word after the 28 Dec read. No score point changed, no
checker or JD Match prompt changed, no title or description changed.

Brief (owner + Muse, 20 Dec): persona baselines Aisha 6/6/4, Rajesh 6/5/7, Fatima 6/6/4.
An AI bullet could not be accepted until its `{{number}}` was filled; the builder spoke to
everyone as a mid-level professional; there was no Board section; notice stopped at 90
days.

## What was built

### 1. An AI suggestion can always be accepted

- Each `{{number}}` is a small "How many?" box inside the suggestion (Experience step,
  and the bullet and summary cards of the AI results dialog).
- Filled, the person's own figure goes in. Left empty, the number phrase comes out and a
  clean sentence is inserted: "Reduced lead time by {{number}}% across {{number}}
  warehouses" becomes "Reduced lead time across warehouses".
- Under the suggestion a line shows what it will read with the boxes empty, from the
  start, so nothing appears on blur.
- No placeholder is ever inserted, and the AI still never supplies a figure. A sentence
  with its number phrase removed claims less than the suggestion did, never more
  (`resolvePlaceholders()` in `lib/ai/placeholders.ts`; a test checks that removing a
  number never adds a word).
- **A fault found on the way:** a suggestion with two placeholders showed only the second
  one highlighted. The shared search pattern remembered its position between calls. Fixed
  at the source, with a test.

### 2. Career stage

- One row on the first screen: "Where are you in your career?" with Early career,
  Mid-level, Senior or executive. Optional, editable, and a second tap clears it.
- With no choice, the stage is read from the headline when it says so plainly ("Chief
  Operating Officer", "Business Graduate"), live as it is typed. Nothing is written to the
  CV for that reading. With neither, it is mid-level: what the builder did before.
- It adjusts four things: the example headline chips, one sentence of advice on the
  Summary step, the templates the Review step points at, and the page-length sentence
  there. All of it is in `lib/seniority.ts`.
- It stays in the browser with the CV. It is not an analytics value and no AI route
  receives it. It changes no score and nothing that prints (tests hold each of these).

### 3. Board & Advisory

- A quiet row on the Experience step, open from the start for a senior CV or one that
  has seats: organisation, role, start, end or "I hold this seat now", up to four points.
- Prints on all 14 templates, in the preview, the PDF and the Word export, under "Board &
  Advisory", just before Projects.
- **How it prints.** Every renderer already draws a "title and bullets" block for
  Projects in its own type and spacing. Board seats are handed to that same block under
  their own heading, so the section looks like the template it is in. A seat's title line
  reads "Independent Board Member, Safa Tree Hotels (2021 – Present)".
- Optional everywhere: it never blocks Continue and is never listed as missing.
- **Move-to.** A seat has the same shape as a job (id, role, dates, bullets) with
  "organisation" where a job has "company". 5A's "Move to…" (held, #87) is not on this
  branch; adding "board" to its list of sections is a few lines at merge.

### 4. Notice and field

- Notice period adds "4 months notice" and "6 months notice". An imported "6 months" is
  now recognised; before, it matched nothing.
- The field list adds "Executive & General Management". Only titles that name the top
  seat are read as it (Chief Executive, Managing Director, General Manager, Country
  Manager); "Finance Director" stays Finance.

### 5. Print switches for date of birth, nationality and photo

- A switch beside each: "Print nationality on my CV", "Print date of birth on my CV",
  and the existing "Show photo on CV".
- **Off by default for something new:** a nationality or date of birth typed in the
  builder is kept and not printed until its switch is on; an uploaded photo is saved and
  not printed until switched on (it used to switch itself on).
- **What a CV already prints keeps printing:** a saved CV and an imported file are
  unchanged. Nobody's CV changes under them on release.
- **No data is deleted.** Switching off moves the text out of the field the templates
  read into a held field; switching on moves it back. No template, PDF or Word export
  reads the held field (a test checks all of them), so a switched-off detail cannot
  print by a miss.
- One plain note beside the switches says these details can be used to judge an
  application unfairly, that many UAE employers still expect them, and that the choice
  is the person's.

### 6. Analytics

One new event, `builder_layer_action`, with one word from a closed list of ten: that the
stage control was used (never which stage), that a board seat was opened, added or
removed, that a print switch went on or off, and whether an AI suggestion was accepted
with its numbers filled or with one dropped. No text, no stage, no organisation. **Not in
GTM**; it is added only at release, on the owner's yes.

## Checks

- `tsc`, lint (11), `npm test` (6 suites; 27 new unit tests).
- `smoke:pdf`: every template rendered once more with two board seats, and the text of
  each PDF checked for the heading, a seat's title, its dates and a bullet: 14 of 14.
- `npm run smoke:seniority` (new): three made-up people, on a laptop and a 390px phone,
  84 of 84.
  - Aisha, early career: stage chips, summary advice, an AI bullet accepted without its
    numbers and again with them, template and length advice.
  - Rajesh, mid-level: no stage chosen, notice options, a nationality and a date of birth
    kept and not printed until switched on, a photo not on the CV after upload.
  - Fatima, senior: stage read from her headline, the Executive field, 6 months notice,
    a board seat printed in her CV.
- `smoke:builder` passes (one step updated: it now switches the date of birth on before
  checking the template notice about it).
- The AI route is mocked in the browser check. The real model was not called.
- Pictures: `_cowork/seniority-layer-2026-12-20/` in the parent folder.
- The persona baselines (6/6/4, 6/5/7, 6/6/4) were not re-scored: I do not have the sheet
  they were scored on.

## Deviations and things to know

- **Board & Advisory prints just before Projects, not beside Experience**, and a seat's
  dates sit in its title line rather than in a right-hand column. That is the price of
  printing through each template's existing block instead of 30 new section designs.
- **"Off by default" applies to what is newly typed or uploaded, not to what a CV already
  prints.** A file import keeps printing the nationality and date of birth the file had
  (the import review shows both, with Remove for the date of birth).
- **An uploaded photo no longer switches itself on.** The line under the switch says the
  photo is saved but not on the CV. Some people will miss it at first.
- **A nationality that is typed but not printed** still counts as filled in for the UAE
  Essentials step.
- **The rules for dropping a number phrase are word patterns**, tested on a dozen
  sentence shapes. An unusual sentence can come out clumsy; the line under the box shows
  the result before it is accepted.
- **"Board & advisory" is not asked about by the score**, and nothing else about scoring
  moved.
- **The Executive field has no skill bank, summary starters or tip of its own yet**; it
  falls back to the general ones.
- Cover letter and LinkedIn message still hold back a copy until their numbers are
  filled. The brief named AI bullets; those two are sent to an employer as they stand.

## Expected conflicts with the held drafts

Trial merges of this branch with each held branch (20 Dec):

| Held draft | Text conflict | What to do |
|---|---|---|
| 4A experience (#85) | `components/builder/steps/ExperienceStep.tsx`, `lib/analyticsEvents.ts`, `package.json` | the step: both change the AI suggestion card, keep 4A's layout with this branch's boxes and Accept rule. The other two: both add lines in the same place, keep both |
| 6B carry (#86) | `package.json` | both add a script line in the same place, keep both |
| 3A (#83), 5A (#87), 5B (#88), checker columns (#89), OCR checks (#90), guided start (#91), fictional samples (#92), describe addendum (#93) | none | |

Not text, but needed at merge:

- **5A's "Move to…"**: add `board` to its list of sections so an entry can be moved into
  Board & Advisory. A few lines; the shapes already match.
- **Guided start (#91)** hides the score until four basics are in and counts first-screen
  taps. No clash, but the first screen will then carry the start cards AND the career
  stage row: look at it on a phone after both merge.
- **Fictional samples (#92)**: the board seats used in this branch's PDF check and
  browser check take their names from that branch's checked list (Safa Tree Hotels,
  Thames Bridge Business School).
