# 5C: OCR checks for scanned CVs (2026-12-20)

**Status: checks only. `NEXT_PUBLIC_OCR_IMPORT` stays OFF in production.** Branch `ocr-5c`,
a draft pull request on top of `import-5b` (#88). The OCR import itself was built on
2026-11-21 and has sat behind the switch since; this branch measures it and changes two
small things (below). Nothing merges before the owner's word after the 28 Dec read.

## 1. Field accuracy

Five scans made by `scripts/make-scan-fixtures.mjs` from people already in the corpus,
each a picture of a page inside a PDF with no text layer. `npm run check:ocr` reads them
with the product's own OCR code (`lib/importers/ocr.ts`, `ocrBrowser.ts`, unchanged) in a
real Chrome and keeps the text beside each scan; `npm run accuracy:import` scores it
against the answer key. Same table as 5A and 5B.

| Scan | Fields | Right | Wrong | Marked on the field | Only under a file warning | Silent | File warnings |
|---|---:|---:|---:|---:|---:|---:|---|
| the 5A "scanned" row (typed-up stand-in for a bad read) | 23 | 3 (13%) | 20 | 2 | 18 | 0 | scan, much unplaced |
| clean flatbed scan | 30 | 30 (100%) | 0 | 0 | 0 | 0 | scan |
| photo of a printed page | 30 | 30 (100%) | 0 | 0 | 0 | 0 | scan |
| low contrast (faded photocopy) | 30 | 30 (100%) | 0 | 0 | 0 | 0 | scan |
| Arabic name line above the Latin one | 27 | 26 (96%) | 1 | 1 | 0 | 0 | scan |
| two-column scan | 27 | 8 (30%) | 19 | 9 | 10 | 0 | two columns, scan, sections not found |
| **the five scans** | 144 | 124 (86%) | 20 | 10 | 10 | 0 | |

How to read it:

- **The 13% was never a measurement of the OCR.** 5A's "scanned" row is a text file typed
  to look like a bad read (l for I, O for 0, headings included). It shows what the parser
  does with damaged text, and it is unchanged. The five rows under it are the first real
  reads.
- **Today, with the switch off, every one of these five files imports nothing**: the import
  stops with "this PDF is a scanned image". That is the real "before": 0 of 144 fields.
- **Three of five read perfectly.** These are clean, typed pages in one common font. The
  photo is mildly turned (2.4 degrees) and unevenly lit. A creased page, a stamp over the
  text, handwriting, a steeper angle or a second page were not tested.
- **The Arabic name is the one wrong field.** The English model turns the Arabic line
  into three lower-case fragments and that line became the name. This branch marks it:
  "Read from a scan, and this does not look like a name…" (new, see section 5). The Latin
  name on the next line is not picked up as the name.
- **The two-column scan is the weak row: 30%.** The reader goes straight across the page,
  as the PDF reader did before 5B, and a tinted sidebar cost three skill words. Every wrong
  field is marked or under a warning (both the scan and the two-column warnings show);
  nothing is wrong in silence.
- **A trial, not built:** the OCR also reports where each word sits. Feeding those
  positions to 5B's column reader split the two-column scan correctly and scored 19 of 27
  (70%), with the name and the sidebar order still to fix. On the tilted photo the same
  trial dropped from 100% to 87%, so it must only be used where the column reader is sure.
- Every scan gets "check every letter" on the email and the phone number even when they
  are right. That is on purpose (the 5A table counts them as false flags: 2 a scan).

## 2. Download, time, memory

Measured by `npm run check:ocr`. Chrome is given each file from disk at the addresses the
app serves them from; no server is involved.

**Download for a first scan (nothing for a visitor who never picks a scan):**

| File | As stored | As sent |
|---|---:|---:|
| tesseract.js (part of the app's own chunk in the build) | 0.06 MB | 0.01 MB |
| `/ocr/tesseract-7.0.0/worker.min.js` | 0.11 MB | 0.03 MB |
| `/ocr/tesseract-7.0.0/tesseract-core-relaxedsimd-lstm.wasm.js` | 3.72 MB | 1.07 MB |
| `/ocr/lang/4.0.0_fast/eng.traineddata.gz` | 1.87 MB | 1.87 MB |
| **total** | 5.76 MB | 2.98 MB |

"As sent" is brotli, which Vercel applies; the language data is already gzipped. At 1.6
Mbit/s (slow 4G) that is about 16 seconds, at 9 Mbit/s about 3 seconds: worked out from
the size, not measured. A second scan on the same device downloads nothing (the scripts
are cached and tesseract.js keeps the language data in the browser).

**Time for one page:**

| | Load the reader | Read one page |
|---|---:|---:|
| This computer (Core Ultra 7 255H) | 0.3 to 0.5 s | 1.2 to 1.5 s |
| The tab held to a quarter of one core (measured 7 to 9 times slower) | 1.2 to 2.3 s | 4.5 to 5.5 s |

Chrome's own "CPU 4x slowdown" does not reach a worker, and the OCR runs in one. So the
slow run pins the tab's process to one core and pins three busy programs beside it; a
fixed loop timed in a worker before and after gives the real slowdown, which came out at
7 to 9 times, harsher than the 4 times aimed for. The budget in the code is 90 seconds
for up to 3 pages. At the slow figure three pages take about 17 seconds plus the download.

**Memory:** the tab's process peaks at 365 to 390 MB while a page is read, from about 155
MB idle: roughly 220 MB for the reader, the page picture (2340 pixels on the long edge)
and the language model.

**The gap to a real phone (stated, not measured):**

- No real device was used. Slowing a laptop core is not a phone: a mid-range Android has
  slower memory and storage, heats up and slows itself down, and may have 3 to 4 GB of
  memory shared with everything else. 220 MB more in one tab is where a low-memory phone
  may close the tab; that is the failure to look for.
- Only Chrome was run. Safari on an iPhone and in-app browsers (a CV opened from WhatsApp
  or LinkedIn) were not.
- The download times are arithmetic.
- **One real check is still needed before a switch-on:** one scan on one mid-range Android
  phone and one iPhone, on mobile data, on a preview build with the switch on.

## 3. Privacy

- **In the browser: confirmed.** In all ten runs (five scans, two speeds) Chrome asked for
  six files, all from the page's own origin, and made **no request to any other origin**
  (`check:ocr` aborts and fails on one). The page pictures and the text never leave the
  device. `SMOKE_OCR=1 npm run smoke:import` makes the same check against a running build
  with the switch on: run on 21 Dec on a local build, all cases passed (the scan imports,
  the notice and the review note show, nothing is requested off the origin, the three
  files come from `/ocr/`).
- **What downloads from where:** the three files in the table above, from `/ocr/` on
  app.makemycv.ae itself. The worker and the core are copied from `node_modules` at
  install; the English model is in the repository. No CDN. No change to the security
  policy.
- **What the person is told.** While a scan is read: "This PDF is a scan, so the text is
  being read from the page images. That takes longer: up to a minute, and a little more
  the first time." This branch adds: "It is read on this device: the file is not
  uploaded." On the review: "This PDF was a scan, so the text was read from the page
  images. Check every field against your CV, especially your email address and phone
  number: a dot or a digit can be misread." There is no consent step, and none is needed
  for something that stays on the device; the builder's footer promise already covers it.
  The privacy policy on www does not mention scans and does not need to. Whether the new
  sentence stays is the owner's call.
- **Analytics:** unchanged from November. `cv_import` carries `import_path = ocr`, a failed
  read carries one of four outcome words. No text.
- **Paste-text fallback: there is none.** When a scan cannot be read the message says to
  export a text-based PDF from Word or Google Docs, or to fill in the form. There is no
  box to paste a CV's text into. ("Describe yourself in your own words" is a different
  thing: it sends what is typed to the server.) A paste box that runs the same parser in
  the browser is about half a day; not built, not asked for.

## 4. Go or no-go, and what is left

**Recommendation: go for a switch-on after the 1B read, for what it is: one-column scans.**
With the switch off a scan imports nothing, and scans were 57 failed imports in the last
30 days. With it on, a clean one-column scan reads fully on this corpus, every field
carries the scan warning, the email and phone are always marked, and a file that reads
badly ends with the same message as today. The risk is on phones, not in accuracy.

Before the switch:

| What | Effort |
|---|---|
| One scan on a real mid-range Android and an iPhone, on a preview build (needs the owner's phone or a borrowed one) | 1 hour |
| `SMOKE_OCR=1 npm run smoke:import` and the 390px pictures | done 21 Dec on a local build: passed; three scans imported at 390px with their warnings and no sideways scroll (`_cowork/import-5a-2026-12-20/11-scan-*.png` in the parent folder) |
| GTM: nothing new. `import_path` and `ocr_outcome` have been in the container since November | none |

Worth doing, not blocking:

| What | Effort |
|---|---|
| Two-column scans through 5B's column reader (word positions from the OCR; trial gave 30% → 70%) | about 2 days |
| Take the next line as the name when the first line is unreadable (Arabic name above a Latin one) | half a day |
| A paste-your-text box as the fallback when a scan cannot be read | half a day |
| A harder corpus: creased, stamped, steeper angle, two pages | half a day |

Not planned: reading Arabic. The Arabic model is another 1 to 2 MB of download and the
parser does not read Arabic CVs anyway.

## 5. What this branch changes

- `lib/importers/reviewFlags.ts`: on a scan, a name with no capital letter is marked
  (reason `read_from_scan`, already on the list).
- `components/builder/BuilderShell.tsx`: one sentence added to the scan notice ("It is
  read on this device: the file is not uploaded.").
- New: `scripts/make-scan-fixtures.mjs`, `scripts/ocr-check.mjs` (`npm run check:ocr`),
  five scans with answer keys and the text read from each, five rows in
  `npm run accuracy:import`, two tests.
