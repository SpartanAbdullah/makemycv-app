# Real-device test pack (about 30 minutes, iPhone + one Android)

Written 21 Dec 2026. Everything below was checked in a desktop browser
pretending to be a phone. None of it has been tried on a real phone. This
pack is the missing check: five short tests, each with its steps, a pass or
fail box, and the one screenshot to send Muse.

**Before you start (2 minutes)**

- Use Safari on the iPhone and Chrome on the Android. Private / Incognito
  window on both, so nothing from an earlier visit is there.
- The held features are on preview addresses, not on app.makemycv.ae. If a
  preview asks you to sign in to Vercel, sign in once on each phone.
- Use a made-up CV. A two-page PDF of your own old CV is fine for the import
  and share tests; do not use anyone else's.
- For every screenshot: the whole screen, with the address bar showing.
- Write the phone model and OS version at the top of your notes
  (e.g. "iPhone 13, iOS 18.2" / "Samsung A54, Android 14").

Mark each box: P (pass), F (fail), or S (skipped, with why).

---

## Test 1. Experience step: keyboard and Continue (6 minutes)

Preview: `https://makemycv-app-kqie-git-experience-4b-abdullahs-projects-bb81c9b3.vercel.app/builder?step=experience`
(4A and 4B together; AI is off, so there is no "Improve this bullet" button.)

| # | Step | Expect | iPhone | Android |
|---|---|---|---|---|
| 1.1 | Tap "Job title". | The keyboard opens and the field you are typing in is visible above it, not under it. | [ ] | [ ] |
| 1.2 | Type "Sales Assistant". Scroll down with the keyboard still open. | You can reach "Continue →" without closing the keyboard, or it is visible as soon as you close it. It is never cut in half. | [ ] | [ ] |
| 1.3 | Tap the Start date month list, pick a month. Tap the year box. | The year box opens the NUMBER keyboard. | [ ] | [ ] |
| 1.4 | Set start year 2023 and end year 2021. | A yellow line says the end is earlier than the start, with "Swap the dates". Tapping it swaps them. | [ ] | [ ] |
| 1.5 | In the first achievement box type "Responsible for the shop floor and stock". | One plain grey line appears under the box naming "Responsible for". Nothing turns red. The Continue bar does not jump. | [ ] | [ ] |
| 1.6 | Tap "Add another role", type nothing in it, tap "Continue →". | You move to Education. A small message says "1 empty role removed" with "Undo", and it sits ABOVE the Continue bar, not on top of the buttons. | [ ] | [ ] |
| 1.7 | Tap "Undo" before the message goes. | Go back to Experience: the empty role is there again. | [ ] | [ ] |

**Screenshot for Muse:** step 1.6, the message and the Continue bar together.
If 1.1 or 1.2 fails, a screenshot of that too.

---

## Test 2. First screen and guided start (5 minutes)

Preview: `https://makemycv-app-kqie-git-guided-start-abdullahs-projects-bb81c9b3.vercel.app/builder`

| # | Step | Expect | iPhone | Android |
|---|---|---|---|---|
| 2.1 | Open the address in a fresh private window. | The start cards are shown (import first). You can read every card without sideways scrolling. | [ ] | [ ] |
| 2.2 | The cookie bar is at the bottom. Do NOT tap it yet. Scroll the page. | The cookie bar never covers the "Continue →" button or a start card's button. You can read "Continue" in full. | [ ] | [ ] |
| 2.3 | Tap "Opt out" (or "Decline"). | The bar goes. The Continue bar drops to its normal height. Nothing else moves under your finger. | [ ] | [ ] |
| 2.4 | Choose the "type it in" path. Tap "First name". | The keyboard opens; the field is visible; the "still to add" list and the buttons do not jump while you type. | [ ] | [ ] |
| 2.5 | Leave everything empty and tap "Continue →". | You move on. Nothing is red. | [ ] | [ ] |
| 2.6 | Look at the top bar while on step 1 and 2. | No score number is shown until the four basics are in (it reads as "builds as you type" or similar). | [ ] | [ ] |

**Screenshot for Muse:** step 2.2 with the cookie bar and the Continue bar
both visible.

---

## Test 3. Share sheet after a download (6 minutes)

Preview: `https://makemycv-app-kqie-git-share-first-abdullahs-projects-bb81c9b3.vercel.app/builder`

Fill the first step with a made-up name and email, add one job, go to Review.

| # | Step | Expect | iPhone | Android |
|---|---|---|---|---|
| 3.1 | Tap the main download button. | A PDF is saved or opens. The card that follows shows Open, WhatsApp, Email and Copy FIRST, and anything about support or the next step BELOW them. | [ ] | [ ] |
| 3.2 | Tap "Open CV". | The PDF you just made opens. It is your made-up CV, one or two pages, with no watermark. | [ ] | [ ] |
| 3.3 | Tap "WhatsApp". | The phone's share sheet (or WhatsApp) opens WITH THE FILE attached, and a short message. The file is named `CV_First_Last.pdf`. | [ ] | [ ] |
| 3.4 | Cancel. Tap "Email". | Your mail app opens with a short subject and message. Note whether the FILE is attached or only the text (on some phones a mail link cannot carry a file: write down which you got). | [ ] | [ ] |
| 3.5 | Tap "Copy recruiter message". Paste it into Notes. | The message pasted is the one shown. It has no CV text beyond the file name. | [ ] | [ ] |
| 3.6 | Look for "Email my CV to me". | It is NOT offered (there is no sending behind it). If you see it, that is a fail. | [ ] | [ ] |

**Screenshot for Muse:** the share sheet from 3.3 showing the file name, and
the mail draft from 3.4.

---

## Test 4. JD Match with no CV (6 minutes)

Preview: `https://makemycv-app-kqie-git-tools-6c-abdullahs-projects-bb81c9b3.vercel.app/jd-match`
(fresh private window, so there is no CV.)

| # | Step | Expect | iPhone | Android |
|---|---|---|---|---|
| 4.1 | Open the address. | One screen: three numbered lines, the job ad box, and three buttons (Upload, Paste, Build) all visible without scrolling, or with one short scroll on a small phone. | [ ] | [ ] |
| 4.2 | Tap "No ad to hand? See an example first". | An example opens, labelled "made up", with green and yellow words in the ad. | [ ] | [ ] |
| 4.3 | Tap "Put this made-up ad in the box to try it". | The ad box fills. | [ ] | [ ] |
| 4.4 | Tap "Upload my CV (PDF / Word)". On the next screen tap the import button and pick your PDF from Files. | The phone's file picker opens and lets you choose a PDF from Files / Downloads / Drive. A review screen follows. | [ ] | [ ] |
| 4.5 | Tap the Import button on the review screen. | You are brought BACK to JD Match, and the ad is still in the box. | [ ] | [ ] |
| 4.6 | Tap "Find my gaps". | A result appears. Scroll to the end: "Copy result", "Open my CV" and "Check my CV" are there. No button shows a "+13%" style figure. (On this preview the coach may still show one: that removal is in another draft. Note it, it is not a fail here.) | [ ] | [ ] |

**Screenshot for Muse:** 4.1 (the whole first screen) and 4.5 (back on JD
Match with the ad in the box).

---

## Test 5. Scanned CV (OCR): the switch-on criteria (7 minutes, needs a decision first)

OCR is switched OFF everywhere, also on the preview, so it cannot be tested
on a phone today. To test it, the owner sets `NEXT_PUBLIC_OCR_IMPORT=1` for
the **Preview environment, branch `ocr-5c` only** in Vercel and redeploys
that branch. That does not touch production. I did not do this: switching a
feature on is your call.

Preview after that: `https://makemycv-app-kqie-git-ocr-5c-abdullahs-projects-bb81c9b3.vercel.app/builder?import=1`

Take a photo of a printed one-page CV (made-up or your own), save it as a
PDF ("Print" → pinch out → Share → Save to Files on iPhone; "Print" → "Save
as PDF" on Android). Use mobile data, not Wi-Fi, for 5.1 and 5.2.

| # | Step | Expect (this is the bar for switching it on) | iPhone | Android |
|---|---|---|---|---|
| 5.1 | Import the scanned PDF. Start a stopwatch when you pick the file. | A line says the file is a scan and that reading it takes longer. | [ ] | [ ] |
| 5.2 | Stop the watch when the review screen shows. Write the seconds down. | **Under 30 seconds for one page on mobile data.** (Desktop measured 1.2 to 5.5 seconds a page plus a 3 MB download.) | [ ] ___ s | [ ] ___ s |
| 5.3 | While it reads, do nothing. | The page does not reload, the browser does not close the tab, the phone does not show a memory warning. (It needs about 220 MB more memory while it reads.) | [ ] | [ ] |
| 5.4 | On the review screen read the name, the email and the phone number. | The name is right. The email and phone are either right or clearly marked "check every letter". **A wrong email shown with no warning is a fail.** | [ ] | [ ] |
| 5.5 | Read the job titles and employers. | At least the latest job's title and employer are right. | [ ] | [ ] |
| 5.6 | Try once more with a two-column CV photo if you have one. | Expect this to be poor (desktop read 8 of 27 fields). It must SAY so or show the warning, not look confident. | [ ] | [ ] |
| 5.7 | Turn on Low Power Mode (iPhone) / Battery Saver (Android) and repeat 5.1. | It still finishes, or it stops with a clear message. It never hangs for more than 90 seconds. | [ ] | [ ] |

**Switch it on in production only if**, on BOTH phones: 5.2 is under 30
seconds, 5.3 passes, 5.4 passes, and 5.7 does not hang. One fail on either
phone means it stays off, and the fail goes to Muse with the screenshot.

**Screenshot for Muse:** the review screen from 5.4 (made-up CV only), and
your two stopwatch times.

---

## What to send Muse

One message with: phone models and OS versions; this table filled in; the
screenshots named above (seven or eight); and for any F, one sentence on what
you saw instead.

| Test | iPhone | Android | Worst thing seen |
|---|---|---|---|
| 1 Experience keyboard | | | |
| 2 First screen + cookie bar | | | |
| 3 Share sheet | | | |
| 4 JD Match | | | |
| 5 OCR | | | |

## Not in this pack

A screen reader pass (VoiceOver / TalkBack) is a separate half hour. The
checker's fix queue on a phone (3A / 3B) needs a stored report on a preview,
which needs the report store's key on that preview: ask before that test.
