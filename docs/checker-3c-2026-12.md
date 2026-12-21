# Checker 3C: share a report without the CV, report PDF (design + build, 21 Dec 2026, NOT released)

Branch `checker-3c`, stacked on `checker-3b` (#96). Draft. One switch, off
everywhere:

- `NEXT_PUBLIC_CHECKER_SHARE`: the share card on the report and the page
  `/resume-checker/shared`.

## Owner's decisions of 21 Dec 2026 (applied to this branch)

1. **The shared page is labelled "self-reported".** Its heading reads
   "Self-reported ATS score" and it says: everything comes from the link
   itself, a score and one letter for each check; MakeMyCV stores nothing
   about it and cannot confirm it; anyone can make a link like this with any
   score. The browser tab's title says the same, and the card on the report
   says so before sharing. The words "verified", "certified" and "official"
   appear nowhere (a test fails on one).
2. **One way to share.** With the switch on, the header's old "Share report"
   button is not drawn. It shared the report's own address, CV included.
   With the switch OFF it is still there, exactly as on production today:
   removing it there too would have taken away the only share production has
   and changed production before the switch.
3. **No email-a-report.** The box, its switch `NEXT_PUBLIC_REPORT_EMAIL` and
   the `email_interest` word are removed. There is no field for an address
   anywhere on the report or the shared page, no sending and no backend.
   Points 4 and question 3 further down are kept as the record of what was
   considered and are no longer built.

## The problem

"Share report" shares the report's own address. Whoever holds it can open
the report and, through the builder's import, the whole CV. The button's
tooltip says so, but that is the only share there is, so a score sent to a
group chat takes the CV with it.

## What 3C adds

1. **Share my score, not my CV.** The link is
   `/resume-checker/shared#r=1.<score>.<one letter per check>`: a version,
   the score and 23 letters, about 30 characters. No report id, so it opens
   nothing; no name, contact detail, employer or word of the CV; no evidence
   sentence. It lives in the link's fragment, which is not sent to our
   server and is dropped before analytics sees an address. Nothing is stored.
   The card says, before sharing, what the link shows and that it DOES show
   which checks are not met (a visa status that is not stated, for example).
2. **The shared page** shows the score, its label and the 23 checks by name
   with "Passes", "Partly", "Not met" or "Not scored", then one button to
   check your own CV. It fetches no report and calls no API. A cut-off link
   says so.
3. **Download report (PDF).** Made in the browser from what is on the report
   page: the score, and for each check what was found and how to fix it. No
   text of the CV (the layer it is built from never repeats what the person
   typed). It is a report, not a CV: it is not counted as a CV export.
4. **Email me this report (screen only).** A field, a tick box and a button.
   Pressing it counts one anonymous "interested" and says: "Not sent:
   emailing a report is not switched on yet. Your address was not sent or
   kept." The address never leaves the component. It exists so the screen
   can be judged; a real version needs a route that receives an email
   address, which is a new place personal data goes and the owner's call.

## Analytics

`report_share_action { action }`: `summary_shared`, `summary_copied`,
`pdf_downloaded`, `pdf_failed`, `shared_page_viewed`, `shared_page_invalid`,
`shared_page_check_cta` (seven words; `email_interest` was removed on 21
Dec). One parameter, `action`, already a key in `PARAM_KEYS` with its Data
Layer Variable in GTM. The function refuses a word that is not on the list.
Never sent: the score, the shared string, a report id, an address or anything
typed (the browser check reads every event on both pages for exactly two
keys, `event` and `action`). Not in GTM.

## Options considered

| Option | Why not (or why) |
|---|---|
| Keep one share, add a warning | The warning is already there; the CV still travels. |
| A second stored record (redacted) under its own id, 24 hours | Works, but stores something new on the server and needs a route. Not needed for a score and 23 letters. |
| **The summary inside the link's fragment (chosen)** | Nothing stored, nothing sent, cannot open anything. The cost: the link never expires, and anyone can type a link with any score. The page therefore says "a shared score", not "verified". |
| An image of the score | Good for WhatsApp previews, but a picture cannot be read by a screen reader and needs a server to draw. Could be added later. |

## Checks

- typecheck clean, lint at the cap, `npm test` 6 suites pass
  (`sharedSummary.test.ts`: 15 tests, round trip on all five made-up CVs).
- `npm run smoke:report-share` (new): 42 checks with both switches on at 1280
  and 390 px; 4 with the switches off (no card, the page answers 404).
  axe: nothing serious or critical on the card.
- `smoke:queue` (3A) passes on this branch.
- Not done: the PDF was not read by eye; a real phone's share sheet (the
  browser check uses the clipboard path); a screen reader.

## Decisions needed

1. Is "anyone can make a link with any score" acceptable for a share that is
   only a boast or a question to a friend? If a shared score must be
   checkable, it needs the stored-record option.
2. Should the old "Share report" button stay in the header once this is on,
   be renamed ("Send the full report to myself"), or go?
3. Emailing a report for real: yes or no. If yes, it needs a route, a sender
   (Resend is already used), a retention rule and a policy sentence.
4. The fragment and Clarity: the shared page's address holds no key, so
   Clarity may record it like any page, masked. Say if it should not.
