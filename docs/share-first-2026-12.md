# Share first: the card after a download leads with the file (2026-12-20)

**Status: built, NOT released.** Branch `share-first`, a draft pull request off `main`.
It merges only on the owner's word after the 28 Dec read. The download is never held
back, no score or checker prompt is touched, no title or description is changed.

Brief (owner + Muse, 20 Dec): after a download the card led with an offer and gave no way
to open or send the file. Share baseline: 34 in 30 days.

## What was built

1. **The order of the card.** "Your PDF downloaded", then a row of actions, then the
   support line (karak or the paid review), then the one ask for this export (next step,
   rating, email or follow), as before but lower.
2. **The row:** Open CV, WhatsApp, Email, Copy recruiter message, Copy cover note, Tailor
   for a job. On a browser that can share files (most phones), "Share file" is added and
   hands the CV itself to the phone's share sheet.
   - WhatsApp and Email open with one line: "Hello, please find my CV attached:
     CV_First_Last.pdf". Nothing else of the CV is in the link, and no recipient is chosen.
   - A link cannot carry an attachment, and the line under the buttons says so: attach
     the file from Downloads.
   - The two copy buttons put a short ready-made note on the clipboard, with blanks
     ("[job title]") and no figure.
3. **"Check this CV in the ATS checker"** on the Review step. The PDF is made in the
   browser and walked to the checker page, so there is nothing to upload again. The
   checker shows a card ("Check the CV from your builder?") that says what checking
   sends, and reads nothing until its button is pressed. "Use another file" drops it.
4. **"Tailor for a job"** goes to JD Match, which already reads the builder's CV. It was
   on the Review step; it is now in the card as well.
5. **"Email me this CV": the screen exists, the sending does not.** See the gap below.
6. **Analytics:** every tap is the existing `cta_click` with a `cta_id` from a closed list
   of nine and the location `post_export` (or `review` for "Check this CV"). No new event,
   no new parameter, nothing to add in GTM. Never the message, the name or the file.

## The gap: emailing a CV

- **There is no backend for it and none was built.** The server has never received a CV
  file. Sending one to our mail provider is a decision about the privacy promise ("your
  CV stays in your browser") and needs the policy on www changed first.
- What exists: behind `NEXT_PUBLIC_EMAIL_MY_CV` (off everywhere), a link "Email me this
  CV", an explicit tick ("Yes, send this CV to my own email address, once.") and a button.
  With no backend the button says plainly that emailing is not available and nothing was
  sent. It never pretends.
- With the switch off, as it is, none of this is drawn.
- What a real one needs: a route that takes the file and an address, a size limit, rate
  limits per caller and per address, the mail provider's attachment call, no storage and
  no logging of the file or the address, a sentence above the button, and the policy
  paragraph. About two days, after the owner's yes.

## Checks

- `tsc`, lint (11), `npm test` (6 suites; 14 new unit tests), `next build`.
- `npm run smoke:share` (new), laptop and 390px: 52 of 52.
  - The file still downloads under its usual name.
  - Order of the card; the six buttons in order; each at least 44px tall.
  - The WhatsApp and Email links hold the one line and no address.
  - Open CV opens the file in a new tab. Copy puts the note on the clipboard.
  - Fallbacks: no "Share file" where the browser cannot share files; with it, the file
    itself reaches the share sheet; a refused clipboard shows the text to copy by hand; a
    blocked new tab is said.
  - Check this CV: nothing is sent before the press; after it, the same request an upload
    makes; "Use another file" sends nothing.
- `smoke:builder` passes.
- The checker's AI route is mocked in the browser check. WhatsApp and a mail app were not
  opened: the links were read, not followed.
- Pictures: `_cowork/share-first-2026-12-20/` in the parent folder.

## Deviations and things to know

- **"WhatsApp" opens a chat picker with the message, not the file.** A web page cannot
  attach a file to a WhatsApp or mailto link. On a phone, "Share file" does send the file
  itself, and WhatsApp is on that sheet.
- **"Copy cover letter" is a short cover note**, not a letter written for a job. The full
  letter is the cover letter tool's, and it needs the job ad.
- **The card is taller.** On a 390px phone it takes roughly the top half of the screen
  until dismissed. The button just pressed still does not move (the existing rule in
  `BuilderShell.tsx`).
- **"Open CV" is offered for a PDF only.** A Word file has nothing to open in a tab.
- **"Check this CV" always makes a fresh PDF**, so it checks the CV as it is now, not an
  older download.
- **A fault found on the way:** opening a tab with the "noopener" option reports failure
  even when the tab opened, so "Open CV" would have told people their browser blocked it.
  Fixed before it shipped.
- JD Match's card gets the same row, without "Tailor for a job" (it is that page).

## Expected conflicts with the held drafts

Trial merges with every held branch (#83, #85 to #94), 20 Dec:

- **Code: none.** #89 (checker columns) and this branch both change the checker's upload
  box and merge cleanly; so do #91 and #94 on the Review step.
- **`COWORK_CHANGELOG.md`:** every branch adds its entry at the top of the same file, so
  each merge asks to keep both entries. Nothing to decide.

Not text, but worth a look after the merges:

- **3A (#83)** restyles the checker page; the "Check the CV from your builder?" card sits
  above its upload box.
- **Guided start (#91)** hides the score until four basics are in. "Check this CV" is on
  the Review step either way.
