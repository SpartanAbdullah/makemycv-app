# The ATS checker reads two columns the way the import does (2026-12-20)

**Status: built, NOT released.** Branch `checker-columns`, a draft pull request on top of
`import-5b` (5B, #88) and so of `import-5a` (5A, #87). It merges only on the owner's word
after the 28 Dec read. Nothing here changes how a CV is scored: the rubric
(`lib/scoreEngine.ts`) and the model's prompt (`lib/resumeChecker/parseReply.ts`) are not
touched. What changes is the text the checker extracts from a file with two columns, a
layout table or text boxes, and one note in the "What the ATS sees" panel.

## What was built

- **Same reading as the import.** `UploadDropzone` passes `columns: true` to the PDF
  reader and `layout: true` to the Word reader. A PDF page with one sure gutter is read
  column by column; a Word layout table or text boxes are read in reading order. Every
  rule and safety check is 5B's, unchanged (`docs/import-5b-2026-12.md`).
- **Same fallback.** Three zones, or a full-width line between the columns, are read
  straight across as before.
- **Same warning, in the checker's own place.** The panel under the upload box and on the
  report says one of two things (`lib/resumeChecker/columnsVerdict.ts`):
  - columns read one after the other: "This file has two columns. Here they were read one
    after the other, not line by line. Software that reads straight across the page would
    mix the two."
  - not read safely, or the text looks woven: "The text looks like two columns read
    straight across the page, so lines from different sections may sit next to each other.
    Findings about sections, dates and job titles can be off for that reason: read the text
    below before acting on them."
  Both describe the text on screen. Neither says what an employer's software does with
  the file.
- **Nothing new leaves the browser** and nothing new is measured: the request body is
  still the text and the file name, and the verdict is never an analytics parameter
  (`columnsVerdict.test.ts` checks both).

## Score movement (for the merge annotation)

`npm run score:checker-columns` extracts every PDF and Word file in the two fixture
folders both ways and, where the text differs, builds a report from each. With
`ANTHROPIC_API_KEY` set it uses the real route (the model reads the text, three times per
text; the median is shown). 27 files: 16 give the same text either way, 5 cannot be opened
either way, 6 change.

| File | Reader | Score before | Score after | Move | Errors before → after | To review before → after | Note in the panel |
|---|---|---:|---:|---:|---|---|---|
| two-column PDF | split | 68 (runs 68/68/71) | 75 | +7 | 4 → 2 | 10 → 9 | mixed → columns read |
| Canva-style PDF | split | 72 | 78 | +6 | 2 → 1 | 11 → 9 | none → columns read |
| Word layout table | split | 66 | 69 | +3 | 4 → 4 | 11 → 9 | none → columns read |
| Word text boxes | split | 68 | 69 | +1 | 3 → 3 | 12 → 11 | none → columns read |
| Word table (older fixture) | none | 75 | 76 | +1 | 2 → 2 | 10 → 9 | none |
| Word header table (older fixture) | none | 95 | 95 | 0 | 0 → 0 | 3 → 3 | none |
| three-zone PDF | unsure | same text | same text | 0 | | | mixed → mixed |
| dates at the right margin | none | same text | same text | 0 | | | none |
| the other 14 readable files | none | same text | same text | 0 | | | none |

- **Every move is up or flat**, between 0 and +7 points. No file lost points.
- **The same numbers under held 3A.** The run was repeated on a local merge of this
  branch with `checker-3a` (#83): the after column is identical, and the before column
  differs by the model's own run-to-run variation on one file (two-column PDF 68 or 71).
- **Without the model** (the text parser alone, which a report falls back to when the
  model's reply cannot be used) the moves are larger and one is down: two-column PDF 50 →
  72, Canva-style 40 → 67, Word table 63 → 66, Word text boxes 70 → 66. The last one drops
  because the old reading found one job and the new one finds both, and the second job
  has a finding of its own. Both readings of that file score 68 → 69 with the model.
- **What to expect on release:** the average checker score of two-column and table CVs
  rises by a few points on the day, with no rubric change behind it. The files in this
  table were made by us; the size of the move on real CVs is not known.

## Promises kept

- Rubric and prompt untouched; `npm test` (all suites) and the import corpus are as on 5B:
  silent wrong 0, clean 100%.
- A one-column CV gets the same text as before, byte for byte (the 11 readable PDFs in
  `__fixtures__/import/`, and `dates-right`).

## Merge notes

- Needs 5A and 5B first (it uses their code).
- 3A (#83) and 5A (#87) already conflict with each other in two places, one line each
  (`package.json` scripts, the event list in `lib/analyticsEvents.test.ts`): keep both
  lines. This branch adds no conflict of its own with 3A; all 1,532 unit tests pass on
  the merge of the three.

## Browser check (390px, a local production build, 21 Dec)

Four files dropped on `/resume-checker` at 390px: the two-column PDF and the Word layout
table show "columns read", the three-zone PDF shows "mixed", the one-column PDF with
dates at the right shows no note; nothing is wider than the phone. Pictures are in
`_cowork/import-5a-2026-12-20/` (`20-checker-*.png`) in the parent folder. The report page
was not opened: the local build has no model key, so the upload stops after the panel.
