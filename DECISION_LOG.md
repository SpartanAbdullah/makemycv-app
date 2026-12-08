# DECISION LOG

This file documents major product/business decisions and the reasoning behind them.
Entries are append-only and chronological. Future-me, future-AI: read before changing direction.

---

## 2026-05-31 — Pricing Model Pivot: Paid Pro → Free + Voluntary Support

### What changed
MakeMyCV transitions from a "free + paid Pro tier" model to a fully free tool with voluntary support (tip jar) for users who wish to contribute toward hosting and AI costs.

### Why
1. **Legal (UAE).** Commercial activity from within the UAE requires a trade licence. Operating a paid SaaS as an unlicensed individual carries asymmetric risk: PayPal/Stripe 180-day fund holds, potential conflicts with Federal Commercial Companies Law and labour rules on outside employment. Solo founder is currently employed full-time at Interior360 General Trading LLC; no freelance permit yet obtained.
2. **Sequencing.** Founder is pre-launch, pre-revenue. Path B (obtain UAE freelance permit, then build commercial product properly) is the correct upgrade trigger AFTER product-market fit is validated, not before. Cost: AED 7,500–22,000/year depending on free zone.
3. **Honesty.** Existing "$5 per download" copy and disabled "Coming Soon" Pro buttons constitute false advertising. The earlier audit (AUDIT.md, AUDIT_APP.md) already flagged this as a trust/legal liability. This pivot resolves it.
4. **Operational focus.** Removes payment-processor compliance burden during validation phase. Effort redirects to growth, content, Arabic/RTL, UAE-specific CV fields.

### Payment infrastructure
- PayPal personal account upgraded to **Business account** on 2026-05-31.
- Operating identity: Individual (not Sole Proprietorship — UAE distinction).
- Business category: MCC 7372 (Computer Programming, Data Processing, and Integrated Systems Design Services).
- Primary currency: USD.
- Tip collection mechanism: `paypal.me/[handle]` link with optional preset amounts.
- No checkout integration, no PayPal SDK, no Stripe, no Tap.

### What this affects

**Marketing site (`makemycv-site`):**
- `/pricing` page repurposed → 301 redirect to `/support`
- New `/support` page: explains free model + houses tip jar
- New `/thanks` page: post-tip return destination
- New `TipJar` component (reusable across site and app)
- All "Pro", "Premium", "Upgrade", "$5", "subscription" copy removed
- Footer adds "Support" link

**Builder app (`makemycv-app`):**
- All paywall gates removed (AI rewriter, downloads, templates, etc.)
- "Coming Soon" disabled buttons removed entirely
- "$5 per download" copy removed
- AI features remain free but rate-limited per IP via Upstash
- Tip jar surfaces post-success: after PDF download, after ATS check
- localStorage `isPro` flag deprecated (handled in code, kept as no-op for one release for backward compat)

### What was deferred (post-licence Phase 2)
- Pro tier development
- Stripe + Tap integration
- Subscription / one-time payment flows
- Coupon / promo code system
- B2B features
- Multi-CV save (originally Pro-gated)

### Trigger conditions for revisiting (Path B activation)
Any one of:
- Sustained traffic > 1,000 MAU for 3 consecutive months
- Sustained monthly support tips > AED 1,500 for 3 consecutive months
- Clear B2B opportunity (HR partner, recruitment agency, etc.) with concrete commercial interest
- Specific UAE government / hiring program partnership

When triggered: obtain UAE freelance permit → reinstate Pro tier → integrate Stripe + Tap → migrate PayPal Business account under the licensed entity.

### References
- Original audit findings: `AUDIT.md`, `AUDIT_APP.md`
- Roadmap: `ROADMAP.md` (Pro tier moved to "Phase 2 — Post-Licence")

---

## 2026-05-31 — DownloadTipModal: Pre-Download Gate → Post-Download Surface

### What changed
The DownloadTipModal shipped in commit 116c4aa as a pre-download gate that blocked the download behind a tip choice with a `reminder` (guilt-trip) fallback phase. This was rolled back to a post-download non-blocking surface.

### Why
1. **Brand consistency.** The marketing site's `/support` page states: "This is a tip jar, not a paywall. Every feature is free for everyone, tip or no tip." The pre-download gate, however soft, was structurally a paywall surface — the user had to acknowledge a tip ask before reaching the deliverable. Cross-property dissonance erodes trust.
2. **Confirmshaming pattern.** The `reminder` phase ("heart-break emoji," "I really can't right now 😢" skip button) is a recognized dark pattern. Short-term conversion lift, long-term brand damage.
3. **Wrong emotional moment.** UAE job seekers downloading a CV are typically anxious and time-pressed. Tip conversion is healthier at the gratitude peak (after success) than at the urgency peak (before success).
4. **Compliance posture.** A passive post-success tip prompt is unambiguously a tip jar. A pre-download tip-or-skip gate is ambiguously transactional, which carries higher risk for an unlicensed operating identity.

### What stayed (engineering preserved)
- Modal infrastructure
- Picking phase: presets, custom amount, emoji escalation
- Thanks phase: name personalization, spread-the-word with Copy share link, feedback link
- Print-hide CSS rule
- Suppression via `localStorage.mmcv_tipped_at` (90 days)

### What was removed
- `reminder` phase entirely (heart-break copy, sad-emoji skip button)
- `downloading` phase (download now runs in parent, modal appears after)
- `error` phase (parent handles download errors)
- `triggerDownload` prop on modal
- "Download without supporting 😔" secondary button
- Coupled "Tip $X · Download CV" primary CTA → decoupled to "Tip $X via PayPal"

### Trigger that prompted this revert
Post-implementation review flagged the brand-promise inconsistency and confirmshaming pattern before the change merged to `main`. Reverted while still on `stagingmmc`.

---

## 2026-05-31 — Final Tip Surface: Ko-fi Primary + PayPal Secondary

### Outcome
Tip rail consolidated to Ko-fi as primary (`ko-fi.com/makemycv_ae`), PayPal as secondary (`paypal.me/Abdullah2431`).

### Path taken to get here
1. Initial plan: PayPal-only via `paypal.me/Abdullah2431/[amount]USD` deep links with custom amount tiles + emoji feedback.
2. Incognito test revealed `paypal.me` does not offer guest card checkout — users without PayPal accounts are blocked.
3. Pivoted to Buy Me a Coffee (BMC). Onboarded via BMC's Stripe Connect Express path. Reached final KYC step where Stripe required a UAE trade licence / freelancer permit (Path B). Cancelled the BMC submission without uploading anything.
4. Pivoted to Ko-fi with PayPal as the payout method. Bypasses Stripe entirely. Onboarding completed cleanly. End-to-end test transaction $3 → $2.58 landed in PayPal Business balance (~14% combined PayPal processing + FX fee).

### Why Ko-fi-with-PayPal-payout works where BMC-with-Stripe didn't
Ko-fi offers PayPal as a payout method alternative. The supporter pays via Ko-fi's commercial PayPal checkout (which DOES offer guest card, unlike paypal.me's P2P rail). The PayPal Business account (already set up) acts as the merchant relationship. Stripe's UAE-individual trade-licence requirement is never hit because Stripe is not in the loop.

### Trade-offs accepted
- ~14% combined fee (PayPal processing + USD→AED FX conversion) vs Stripe's ~3-5% if Stripe were available
- Ko-fi's brand recognition is lower than BMC's — mitigated by the trust-anchor microcopy ("Built by Abdullah") and the in-app Ko-fi cup icon for instant recognition
- Amount picker is delegated to Ko-fi's page (we don't deep-link amounts) — simpler UI, slightly less conversion control

### What changed in code (this commit)
- All tip surfaces (TipJar, TipJarModal, DownloadTipModal, PostReportTipJar) now use Ko-fi as primary, PayPal as secondary
- Amount tiles + custom amount input + amount-based emoji feedback REMOVED (Ko-fi handles amount on their page)
- Added `KofiIcon` component using the brand asset in `public/`
- Added env var `NEXT_PUBLIC_KOFI_USERNAME=makemycv_ae`
- Kept env var `NEXT_PUBLIC_PAYPAL_ME_HANDLE=Abdullah2431`
- Microcopy rewritten to reference Ko-fi primary + PayPal alternative + Abdullah personally

### What stays from earlier iterations
- Post-download (not pre-download) surfacing pattern for DownloadTipModal (Prompt 3 refactor stands)
- 90-day `mmcv_tipped_at` suppression in localStorage
- Module-level session suppression (cross-component)
- All print-hide CSS rules for tip surfaces
- `isPro` flag in Zustand store (deprecated, forced true, NOT deleted for back-compat)

### Path B triggers (revisit if any hit)
- Sustained traffic >1,000 MAU for 3 consecutive months
- Sustained monthly tips >AED 1,500 for 3 consecutive months
- Concrete B2B opportunity
- → When triggered: obtain UAE freelance permit, reinstate Pro tier, integrate Stripe direct

---

## 2026-06-12 — Path B UNLOCKED: Trade Licence Obtained; Pro/Coupon Deletion Cancelled

### What changed
1. **Founder obtained a UAE business licence (June 2026); corporate bank account opening starts next.** The legal blocker behind the 2026-05-31 free pivot is resolved.
2. **The planned deletion of the Pro/coupon scaffolding is CANCELLED.** `isPro`, `proAccessSource`, `lib/config/coupons.ts`, `/api/coupons/apply`, and `lib/server/couponRedemptions.ts` stay in the codebase. They will be revived for the paid tier rather than rebuilt. Code comments updated from "TODO: remove" to "KEEP".
3. Tip jar remains live during the transition; paid plans/models/offers to be designed next (Stripe + Tap, UAE-localized pricing).

### Why
- The free pivot was a licensing workaround, not a business-model conviction. With the licence in hand, monetization work resumes deliberately: payment plans, models, offers — sequenced after the cvtoolspro-style builder upgrade and JD Match.
- Keeping the dormant scaffolding saves rebuild effort and preserves the documented access-state patterns (localStorage keys, coupon validation, redemption flow). Known caveat to fix on revival: JSON-file coupon redemptions are broken on serverless — move to Vercel KV/DB before any real gating.

### Also shipped today (2026-06-12)
- Error boundaries across both repos: `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx` in both; `app/builder/error.tsx`, `app/resume-checker/error.tsx`, and a reusable `components/ui/ErrorBoundary.tsx` isolating the template preview island in the app. All copy reassures users their CV data is browser-local and safe.
- Stale-doc banners added: AUDIT_APP.md (historical), smoke-test docs ($5 CTA renamed).

### New product directions registered (specs/strategy to follow)
- cvtoolspro.com-style split-screen builder UX with custom actions + user-controlled CV formatting (UAE essentials retained).
- JD Match (existing spec) with a hardened parser.
- Soft-skills mapping for UAE work culture (expat-focused).
- Admin portal (founder), Partner program (typing centers + HR professionals).
- Pipeline (explicitly deferred): cover letter generator, application tracker.

---

## 2026-08-02 — Rate limiter: IP retention stopped, fail-open closed

Arising from the external technical audit (Audit A, findings A-W3-001, A-W2-001, A-W1-019).
Recorded here because both defects were **invisible from the code that appeared to handle
them** — the comments claimed protection that did not exist, which is exactly the failure
mode a decision log is for.

### What was wrong

**1. We were retaining client IP addresses forever, against our own privacy policy.**

All eight `Ratelimit` constructors (two windows × four AI routes) were built with
`analytics: true`. That flag is an **Upstash feature flag, not a telemetry tool** — the name
misled. `@upstash/ratelimit` asks `@upstash/core-analytics` for `retention: "90d"`, but
core-analytics 0.0.10 never reads that option. Its `ingest` is a single `ZINCRBY` and issues no
`EXPIRE` — verified: `grep -c -i expire node_modules/@upstash/core-analytics/dist/index.js`
returns **0**.

The identifier it records is the raw client IP. So every rate-limited request since that flag
was added wrote a personal identifier into KV permanently, while
`makemycv-site/app/privacy/page.tsx` told users their IP is "held briefly in short-lived
storage" and granted an erasure right we could not service. Nothing in the product ever read
that data back. It was also the only unbounded growth in KV.

**2. Per-IP rate limiting silently disengaged whenever Upstash was slow.**

`@upstash/ratelimit@2.0.8` defaults to `timeout: 5000`, and on expiry it **resolves**
`{ success: true, limit: 0, remaining: 0, reset: 0, reason: "timeout" }` — it does not throw.
Verified directly in `node_modules/@upstash/ratelimit/dist/index.mjs`
(`this.timeout = config.timeout ?? 5e3`, and the `setTimeout` that resolves `success: true`).

Consequences we had not seen:
- `parse/route.ts` wrapped `.limit()` in a `try/catch` that fell back to a bounded in-memory
  bucket. A resolved promise never enters a catch, so **that fallback was dead code for the
  exact scenario it was written for** — Upstash slow rather than refused.
- The other three routes had no fallback at all; a thrown limiter error would have landed in
  their outer catch and returned a generic 500, not a 429.
- No route inspected `.reason`, so a timeout was indistinguishable from a genuine pass.
- `@upstash/redis` retries 5 times with exponential backoff (~4.29s of sleeps) before it would
  throw, so during a real outage the 5s race almost always resolved into the fail-open first.

During any Upstash slowdown, one IP could therefore spend the entire 1500-unit daily AI budget.

### How it was fixed

New `lib/server/rateLimit.ts` now owns limiter construction and the limit check:

- `makeLimiter()` — the only place a `Ratelimit` is constructed. Hardcodes `analytics: false`
  and an **explicit `timeout` (3s)**, so no future route can inherit the fail-open default by
  forgetting to pass one.
- `getClientIp()` — one copy replacing four near-duplicates (three byte-identical, one
  differing only by a comment). Carries a written note about the `x-forwarded-for` caveat
  still open as Audit A question A1.
- `checkRateLimit()` — runs both windows and treats `reason === "timeout"` **and** a thrown
  error identically: as *limiter unavailable*, degrading to `takePerIpFallback` in
  `spendGuard.ts`. All four routes now share that behaviour; previously only `parse` had any
  fallback, and it did not work.

Also corrected: `spendGuard.ts`'s header claimed the per-IP limiters had already been fixed to
not fail open. They had not. The comment now says what is actually true, including the honest
caveat that the in-memory bound is per lambda instance and therefore unbounded in aggregate
(A-W9-002).

### Deliberately not done
- **Retry-After is never computed from `reset` on the timeout path.** The library returns
  `reset: 0` there, so `reset - Date.now()` goes hugely negative.
- **The four 429 response bodies stay per-route.** Their copy differs on purpose ("AI
  improvements" / "JD Match checks" / "bullet rewrites" / the checker's plain-English string,
  which also carries a `requestId`). Only the limiter is shared.
- **Analytics was not re-enabled with a purge.** Nothing reads it. If it is ever wanted back,
  it needs a scheduled purge of `<prefix>:events:*` and a privacy-policy edit in the same PR.

### Open, not closed by this change
- Whether Vercel overwrites or appends to `x-forwarded-for`. If it appends, the first entry is
  attacker-controlled and every per-IP window here is bypassable with a random header per
  request. See Audit A open question A1 — this is the single highest-value thing left to settle.
- Whether existing `mmcv_*:events:*` keys should be purged from KV. They contain historical IPs
  and are no longer written to, but they do not expire on their own.

---

## 2026-09-18 — Post-export tip surface: modal → inline card, shown every export

### What changed
`DownloadTipModal` is deleted. `components/builder/DownloadSupportCard.tsx` takes its
place: a full-width, in-flow strip in the builder's header stack, mounted between the
download-error bar and the main area in `BuilderShell.tsx`.

### Why
The trigger was never the problem — post-download, non-JSON, after the await — and it is
unchanged. The *presentation* was. A `zIndex: 200` overlay with a backdrop and a body
scroll lock is the most interruptive surface in the product, and it fired at the one
moment the user had just succeeded. The card makes the same ask with no overlay, no
scroll lock, and no possibility of covering the Download button (which lives in the
sticky TopBar above this slot).

Not bottom-anchored: below `xl` that band is already owned by the fixed Edit|Preview pill
(`bottom: 20`) and the Toaster (`bottom: 96`).

### This reverses two earlier decisions — deliberately, by Abdullah, 2026-09-18
1. **Frequency.** The modal was suppressed by `mmcv_tipped_at` (90 days) plus a
   module-level `dismissedThisSession`. The card has **no suppression at all** and
   re-arms on every `runDownload` call, so it appears on *every* successful PDF/DOCX
   export, including for someone who has already tipped. The trade accepted: the card is
   so much cheaper than the modal that showing it more often is still a net reduction in
   interruption. Revisit if anyone reports it as nagging.
2. **Link target.** The modal fired Ko-fi and PayPal directly. The card sends people to
   `SUPPORT_URL` (`www.makemycv.ae/support`), which presents both properly via
   `<TipJar variant="full">`. One link keeps the mobile row to one line and one control,
   and keeps the card from matching the Download button's visual weight.

### Deliberate losses
- The post-tip "thanks / share with a friend" phase is gone. It only ever appeared after
  someone clicked a tip link; with the card linking out, the thank-you belongs on
  `/support`.
- The card does **not** write `mmcv_tipped_at`. A click-through is not proof of a tip, and
  that key also suppresses `TipJarModal` on the resume-checker for 90 days — writing it
  here would silently disable an unrelated surface.

### Not touched
`track("cv_export", …)`, the try/catch and awaits in `runDownload`, `downloadCV`,
`exportToDocx`, `downloadCvBackup`, any template, `components/pdf/CVDocument.tsx`, or the
resume-checker tip surfaces (`TipJar`, `TipJarModal`, `PostReportTipJar`), which keep
their own suppression.

### Incidental fix
The old `window.setTimeout(… , 1500)` that opened the modal was never cleared and leaked
if the shell unmounted inside the window. The card opens synchronously; the timer is gone.

---

## 2026-11-28 — User feedback of 26 Nov: two requests built, three things on hold

### Context
A user emailed `hello@makemycv.ae` on 26 Nov 2026 with four requests. New features had been on
hold since 5 Nov 2026, until the paid-test checkpoint. On 28 Nov the owner lifted the hold for two
of the four requests only.

### Built (released 5 Dec 2026, PR #50)
- **F3:** skills print as separate items instead of one line that read like a sentence.
- **F4:** technical skills under their own heading on every template and in the Word export, and a
  General / Technical switch for any skill in the Skills step.

### On hold (owner, 28 Nov 2026)
1. **Custom or renamable sections (F1).** A user-named section in place of, for example, Projects.
2. **User section reordering (F2).** A user-chosen section order.
3. **A hint line for the General / Technical switch.** The switch sits in the panel that opens when
   a skill is tapped, with no line on the step pointing to it.

### Why
F1 and F2 are large: each touches the store, the builder, all 14 live templates, every
`CVDocument.tsx` layout and the Word export, and two-column templates cannot simply reorder. One
user asked for them, during a hold on new features. The hint line was left out to keep the change to
exactly what was approved.

### Revisit when
More users ask for F1 or F2, or after the paid-test checkpoint; add the hint line only if users
don't find the switch. In every case ask the owner first. The items are listed under
"⏸️ On hold" in `ROADMAP.md`; the fuller record is backlog section F in
`docs/ai-mission/FEATURE_BACKLOG.md` in the project folder (outside this repo).

---

## 2026-12-06 — Where data lives: Pro on the server, free in the browser

### Decision
The owner decided on 6 Dec 2026: **the Pro version always keeps its data on the server; the free version can stay in the browser.**

### What that means
- **Free (MakeMyCV):** the builder, templates, downloads, the checker and JD Match keep working with no account, and the CV stays in the browser's local storage, as it always has.
- **Pro (MakeMyCV Pro):** anything a person pays for, or gets through Pro, is tied to them and stored server-side so it follows them to any device: their credits, their saved applications (the tailored CV, the job ad, the name) and their base CV where Pro needs it. That needs a sign-in (email and a one-time code is the planned form) and server storage (Supabase is already in use for ratings and the email list).

### Why
The owner asked where a saved CV lives and what happens on another device. In the browser it is lost on another device, in a private window, or when browser data is cleared. That is acceptable for a free tool and not for something paid: a person who buys packs on a laptop must find their credits and applications on their phone.

### Consequences
- The saved applications released on 6 Dec 2026 are device-only (`makemycv:applications`). That is a preview while the pack is free. **Before Pro is sold, saved applications and credits move to the server.** Do not build further Pro features on browser storage.
- Storing a Pro user's CV on the server ends "the CV stays in your browser" for Pro users. The privacy policy on www, the builder's footer promise and `CLAUDE.md`'s privacy section must say exactly who that applies to, in the same release. The free version's promise is unchanged.
- PDPL applies to the stored data: the purpose, retention, deletion on request and the region have to be stated. The existing Supabase project is in the EU region.
- Sign-in stays optional. Nobody is asked to create an account to build or download a free CV.

---

## 2026-12-07 — The pack offer after a download: a button, on every other download

### Decision
With the application pack on, the post-download card's "next step" is the pack, drawn as a button with one sentence on what the person gets, and it shows on every odd download (1, 3, 5...). Email, stars and follow keep their order and share the even downloads. The owner asked on 7 Dec 2026 to "make the pack link after download more visible".

### Why
In its first two days (5 and 6 Dec 2026) 50 people downloaded a CV, none clicked the pack link and none started a pack. The link was underlined text beneath the paid-review sentence, shown on one download in four, so a person saw it once at most, and anyone who had downloaded before the pack existed did not see it until their fifth download. The pack is the product's paid direction and the free pack is its demand test; a test nobody sees answers nothing.

### What it changes from 2026-11-21
The order "next step, email, stars, follow" still holds with the pack off. With it on, each of the three asks comes round once in six downloads, down from once in four. The first download is still never an ask.

### What it does not change
The sentence above the row (karak / paid review) and its alternation. The review offer's exposure count for the 21 Dec gate is unaffected. No price, "free" or "Pro" appears on the button.

### Revisit when
The pack read in `docs/monetisation-plan-2026-11/DAILY_PULSE.md` has a week of "Link clicks". If the review page's visits drop against `human_review_view` after this date, say so in the 21 Dec gate read.

## 2026-12-07 — Pro accounts: email and a one-time code, built and switched off

### Decision
Sign-in for Pro is an email address and a 6-digit code sent to it. No password, no "sign in with Google", no third-party sign-in service. Signing in for the first time creates the account. Built on what the product already uses (Supabase in the EU, Resend), behind `NEXT_PUBLIC_PRO_ACCOUNTS`, which is off.

### Why this form
- **No password** means nothing to forget, reset or leak, and no password rules to explain to a job seeker on a phone.
- **No third-party sign-in** keeps the list of companies that learn who uses MakeMyCV unchanged, and adds no new cookie from someone else.
- **Our own tables, not a sign-in product**: five small tables that only the server key can read. The same thin client that already serves ratings and the email list; no new dependency.

### What is stored, and what is not
An email address, when the person signed in, which notice they agreed to, and their saved applications (the tailored CV as it was for that job without the photo, the job ad, a title). Not the CV in the builder: the free product's promise is unchanged. "Delete account" removes everything at once.

### Consequences
- Signing in is optional. Nothing on the page needs it, and a save still lands in the browser first, so a bad connection never loses an application.
- **Switch-on needs four things together**: the tables in the production project, the privacy policy on www, GTM tags for the four account events, and the owner's yes. The wording and the steps are in the parent folder, `docs/monetisation-plan-2026-11/pro/PRO_ACCOUNTS_SWITCH_ON.md`.
- Credits have a table and a balance and nothing else. Payments come next and are a separate decision.

### Switched on, 2026-12-07 (late evening)
The owner said yes to the wording and to the switch the same day. The tables were made in the production project (`makemycv`, EU), the four events were published in GTM, `NEXT_PUBLIC_PRO_ACCOUNTS=1` was set in Vercel, and the privacy policy on www went out in the same hour. Switching it off is more than removing the variable: that also takes "Delete account" away while the data is still stored. Either the five tables are emptied first (the owner's call) and the policy section goes in the same release, or the section stays and says that sign-in is paused and deletion is by email.

---

## 2026-12-08 — Describe yourself in plain words: the model sorts, the code decides, and it stays off until the policy names it

### What was built
The owner asked for the plain-words intake (phase 4 of the Pro plan). On the builder's first step, under the file import: "No CV yet? Describe yourself in your own words". The person types a few sentences; a draft opens on the import review screen they already know; nothing reaches the CV until they confirm. Behind `NEXT_PUBLIC_DESCRIBE_CV`, off.

### Choices made while building (Claude's, for the owner to overrule)
- **Free and with no sign-in.** The Pro concept lists it as free because it brings people in. It writes to the CV in the browser, so the rule of 6 Dec (Pro on the server, free in the browser) is not touched.
- **The small model.** The task is sorting what a person typed, and every field is checked in code against their text, so the larger model has nothing to earn. About 0.0005 USD a draft.
- **"Nothing is invented" is enforced in code, by dropping.** A name must be made of the person's own words; a sentence may not add a figure, a tool, a licence, a stronger claim or a name. A piece that fails is left out and counted, never repaired. A missing field costs the person ten seconds; an invented one can cost them the job.
- **Contact details never go to the model.** Email addresses, phone numbers and links are taken out of the text in the browser and put straight into the contact fields.
- **The reply is schema-checked by the API.** Without it about four real replies in ten were broken JSON.
- **English only in the first version.** Other scripts are turned away with a sentence.

### What switching it on needs
The owner's yes, and the privacy policy on www naming it (proposed sentence in `COWORK_CHANGELOG.md`, entry of 2026-12-08). Then `NEXT_PUBLIC_DESCRIBE_CV=1` in Vercel, in the same release as the policy. No GTM change: it reuses `cta_click`, `cv_import` and `cv_import_failed`.

### What it cannot do
The checks see words, not meaning: a fact moved from one job to another, or a sentence made of the person's own words that says something different, passes. The review screen says the draft goes out under their name and asks them to read every line.

### Switched on, 2026-12-08
The owner said yes to the feature and to the privacy sentence the same morning. `NEXT_PUBLIC_DESCRIBE_CV=1` was set in Vercel, the app was released from a branch of its own (the staging branch held a rating change that was not ready to go live), and the privacy page on www went out in the same hour. Switching it off is the variable and the policy's sentence in one release; nothing is stored, so there is nothing to clear.

---

## 2026-12-08 — User feedback of 8 Dec: bold labels for everyone, "Highlights" as an opt-in switch

### Context
The user whose 26 Nov email led to F3 and F4 wrote again on 8 Dec 2026, with four PDFs (ATS Clean
and Classic, before and a mock-up of after). Two requests: (1) on ATS Clean the personal-details
labels ("Visa:", "Available:", "Driving licence:", "Nationality:") should be bold or coloured so the
line scans; (2) ATS Clean and Classic should keep their structure but look more modern, like the
design-led templates: skills in boxes, bold labels, subtle colour, and a colour the user can choose.
The owner asked for both to be built the same day.

### Decided
1. **Bold labels on ATS Clean are for everyone.** Preview, PDF and (for every template) the Word
   export. Classic already printed them bold. The text is unchanged, so nothing a parser reads moves.
2. **The modern look is one opt-in switch, "Highlights", in the Design panel**, on ATS Clean and
   Classic only (`settings.highlights`, `lib/templates/highlights.ts`). On: skills print as chips,
   and the personal-details labels and section headings take the accent colour. Off, which is the
   default and every CV saved before today, nothing changes.
3. **Classic takes the user's colour only with Highlights on.** Its colour swatches appear with the
   switch; off, the panel keeps the "fixed colours" line and now points to the switch.

### Why opt-in and not a new default
- Classic is the default template and ATS Clean the plainest one. Changing them in place would
  restyle the CV of every person already using them, on their next download, without their say.
- The stored accent defaults to teal (`#1e5b54`). If Classic simply started reading it, every Classic
  CV would turn teal overnight.
- ATS Clean's skills were chips in the preview until the 2026-10 template audit (defect 9) made both
  renderers print a plain line, as the form a parser splits most reliably. That stays the default.
  With chips the names are still real text in reading order, but there is no separator character
  between them in the file; a person who wants the boxes chooses them.

### Not done
- The other five templates that print skills inline (Banner, Chronicle, Gulf Standard, Harvard,
  Professional) have no switch: nobody asked, and each is two more render paths.
- His mock-up also renamed "Certifications" to "Software". That is renamable sections (F1), still on
  hold from 28 Nov; this is the second time the same user has reached for it.

## 2026-12-08 (later) — The user's direction is applied across the templates

**Context.** The first build of the day answered the user's email literally: ATS Clean and Classic. The owner's response: "he just pointed us into a direction, doesn't mean that we should only do what he said, we should explore it across our templates."

**Decided.**
1. The personal-details labels are emphasised on every template. Harvard and the two Professionals were the ones that printed them plain or lighter than the value; they are bold now, for everyone.
2. Every template whose skills print as a line of text offers the Highlights switch: Banner, Chronicle, Gulf Standard, Professional and Professional Photo joined ATS Clean and Classic.
3. Every template except Harvard lets the user choose a colour. Modern was the last one with fixed colours; it takes the colour through the same switch, so no existing Modern CV changes.
4. Harvard gets the bold labels only. Its plainness is the format people pick it for.
5. Executive, Executive Split, Corporate, Onyx and Sandstone are unchanged: they already do all three by design.

**The rule this leaves behind.** When a user asks for something on one template, the answer is checked against all 14 before it is called done: put them side by side with the same CV and read them for the thing that was asked.

