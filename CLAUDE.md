# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Conventions and constraints for `makemycv-app` that are **not** derivable from
the code, the git history, or `README.md` (which is still create-next-app
boilerplate). Read this before changing anything.

---

## What this product is — and what it is not

MakeMyCV helps a job seeker produce and sharpen their own application material.
Three things, and only these three:

1. **CV builder** — the core, shipped (`/builder`).
2. **Cover letter** — v1 shipped 2026-10-24 (`/cover-letter`, audit WP-9).
   Written from an *excerpt* of the CV (`lib/coverLetter/payload.ts` is the
   one place that decides what leaves the browser); `{{number}}` placeholders
   block copy/download until the user fills them in. Entry points: the Review
   step and a nudge under the JD Match score.
3. **Customised LinkedIn recruiter outreach message** — v1 shipped 2026-10-31
   (`/linkedin-message`). Same architecture as the cover letter with a smaller
   excerpt (`lib/linkedinMessage/payload.ts`: headline, latest role + ≤2
   bullets, ≤3 skills, visa/availability — no name, no summary) plus the pasted
   job / recruiter text (required). 60–90-word message or a ≤200-character
   connection note, copy-only, `{{number}}` placeholders block copy, and the
   route answers 422 when the model refuses because the paste is not a job /
   recruiter context. Entry points: the Review step and the JD Match nudge.

**We are not a job board and we do not aggregate job postings.** Features that
ingest, list, search or recommend live vacancies are out of scope. A job
description enters the product only as text the user pastes about a role they
are personally applying to (`/jd-match`), and it is used to tailor *their*
document — never to present them with opportunities.

Direction worth knowing when touching builder UX: the intended growth path is
**friendly in-flow discovery**, not new surfaces. While a user is building their
CV, a light, warm nudge — *"did you know you can also get a tailored cover
letter and a LinkedIn message for this role?"* — is how the other two products
should be introduced. Tone is a peer offering help, never an upsell interstitial.

---

## Branch and release workflow

- **Work on `stagingmmc`.** It is the working branch. Do not commit directly to
  `main`.
- `main` is updated by **pull request** from `stagingmmc` (see the PR merge
  commits in history). Expect `origin/stagingmmc` to occasionally carry
  content-free merge commits from a `stagingmmc → main → stagingmmc` round
  trip; merge them down rather than force-pushing over them.
- `.claude/settings.local.json` is machine-local. Do not commit it.
- **Every change gets a `COWORK_CHANGELOG.md` entry before the task is done.**
  Newest on top, using the Goal / Files / Notes-risks / Suggested-commit format
  shown at the head of that file. It is the shared handoff record between
  Cowork, Claude Code and the founder.

---

## Sibling repo and route map

`../makemycv-site` is the marketing/content site (makemycv.ae, branch
`staging`, its own CLAUDE.md). It links into this app via `APP_URL` in its
`lib/seo.ts`, and it is the **design source of truth**: the 2026-08-20 reskin
copied CSS and font files byte-identical from it. Copy from it again for
brand-level UI changes rather than re-deriving them.

This app (app.makemycv.ae): `/builder` (the CV builder, entry
`components/builder/BuilderShell.tsx`), `/jd-match`, `/cover-letter`,
`/linkedin-message`, `/resume-checker`, `/preview`. Server routes live in
`app/api/` (`ai-improve`, `jd-match`, `cover-letter`, `linkedin-message`,
`resume-checker`, `coupons`, `health`, the feedback trio `rating`,
`ratings/summary`, `subscribe`, and `account/*` for Pro accounts, which
answer 404 unless `NEXT_PUBLIC_PRO_ACCOUNTS=1`, and `describe`, which
answers 404 unless `NEXT_PUBLIC_DESCRIBE_CV=1`), rate-limited and
spend-capped through `lib/server/`. Everything CV-shaped stays client-side (see privacy below) —
the cover letter and the LinkedIn message are the two disclosed exceptions,
and each sends an excerpt, not the CV.

**Entry links from the site (2026-11).** www sends two intents in the query
string: `/builder?template=<id>` (its "Use this template" buttons — applied
once after the saved CV loads, then removed from the URL so a reload cannot
override a later choice; an unknown id is ignored) and `/builder?import=1`
(the hero's "Already have a CV?" link — the Personal step puts the keyboard
on the import button). The root redirect lives in `next.config.ts`, not in
`app/page.tsx`, because the page version dropped every query string (campaign
tags included). Keep it there, and keep it temporary.

**What a page of www may hand to the builder (6B, built 2026-12-20, branch
`carry-6b`; NOT released: it waits for the owner's word after the 28 Dec
read; `lib/carry.ts`, and `lib/carry.ts` in the site repo).** Two channels,
split by what the value is. Nothing personal (a notice period of 14, 30, 60
or 90 days, one of ten example job titles, the city Dubai) is ONE word in
the address, `?carry=<word>`, from a closed list; it is removed as it is
read and is not in `KEPT_QUERY_KEYS`. What is personal (the name, job title
and company from the resignation letter) is never in an address, a cookie,
storage or a request: the letter page opens the builder, the builder asks
the tab that opened it, and that tab answers with `postMessage` to this
app's origin; the builder takes an answer only from www and only from that
tab. A value goes only into an EMPTY field, a toast says what was added
with Undo, and the intake fires no analytics event. A new thing to carry is
a new word on the list (never free text in the address) with a line in
`carry.test.ts`; anything about the person goes through the message, and
the sentence on the letter page that says how it travels changes with it.
`npm run smoke:carry` is the browser check (both projects' builds, served
at their real addresses).

Since 2026-12-07 the home page on www also has a card that leads to
`/jd-match` for the application pack ("Tailor my CV to a job ad",
`components/home/ApplyToJob.tsx` in the site repo, `cta_click` with
`cta_id=home_pack_tailor_cv`). The site cannot see
`NEXT_PUBLIC_APPLICATION_PACK`: switching the pack off means removing that
card in the same release. It carries no price, "free" or "Pro", like the
pack button here.

---

## Privacy posture — the hard constraint

**The user's CV lives in their browser and must stay there.** The builder's own
footer promises this to the user, so it is a product promise, not an
implementation detail.

- The CV is persisted to `localStorage` only. There is no account, no server
  copy, no sync. (Pro accounts, on since 2026-12-07, do not change this
  line: an account holds saved applications, never the CV in the builder.
  See "Pro accounts" below.)
- The JD matcher is 100% client-side. **Only `{ jobText }` ever leaves the
  browser** — never CV content. Preserve this when touching `lib/jdMatch/`.
- Sentry session replay is **deliberately disabled**
  (`replaysSessionSampleRate: 0`). Users paste passport numbers, salary history
  and home addresses into the builder. Masking is best-effort and opt-out; the
  only safe setting is off. Do not enable it without a PDPL/GDPR review and a
  privacy-policy update. See `instrumentation-client.ts`.
  (Microsoft Clarity, added 2026-12-11, is a different tool with the mask
  on the whole page and its own rules: see "Microsoft Clarity" below.)
- `beforeSend` strips `event.user` and request context so CV data cannot walk
  into an error event. Keep it.
- Any feature that would send CV text to a server (e.g. LLM-based semantic
  matching) is a **founder decision with a disclosure requirement**, not a
  refactor. See `docs/jd-match-evidence-pass.md`. The cover letter (2026-10)
  is the first such feature: it sends the excerpt defined in
  `lib/coverLetter/payload.ts` (first name, headline, summary, latest role +
  ≤4 bullets, ≤12 skill names, visa/availability — never the surname, contact
  details or the photo),
  the page says so above the button, and the privacy policy on www names it.
  Widening that excerpt means updating all three. The LinkedIn message
  (2026-10-31) is the second, with a smaller excerpt in
  `lib/linkedinMessage/payload.ts` (headline, latest role + ≤2 bullets, ≤3
  skill names, visa/availability — no name, summary, contact details or
  photo) plus the pasted job / recruiter text; same three places to update.
  The CV tailoring tool on JD Match (2026-12-05, owner's yes the same day,
  behind `NEXT_PUBLIC_APPLICATION_PACK`) is the third and the widest: the
  excerpt in `lib/tailor/payload.ts` (headline, summary, up to 8 roles with
  bullets, skill names, certification names, visa/availability — no name,
  contact details, photo, education or languages) plus the pasted job ad.
  Five places to update together: the payload, `lib/tailor/disclosure.ts`
  (the sentence above the button), the intro line on `/jd-match`, the
  "AI features" paragraph of the privacy policy on www, and (since
  2026-12-07) the last line of the home page's pack card on www
  (`components/home/ApplyToJob.tsx`), which repeats the sentence.
  "Describe yourself in your own words" (2026-12-08, behind
  `NEXT_PUBLIC_DESCRIBE_CV`, ON in production since the same day on the
  owner's yes) is the fourth, and the first
  that sends text the person typed rather than an excerpt of the CV: a
  description of up to 4,000 characters goes to `/api/describe` to be sorted
  into a draft CV. `stripContact()` in `lib/describe/shared.ts` removes email
  addresses, phone numbers and links in the browser and again on the server,
  so the model never sees them; nothing is stored or logged, and the typed
  text is held in component state only. A link includes an address typed
  bare, on any ending ("sana.com", "sana.me", "sana.co.uk"): the promise is
  "links are removed", so an address that is not on the short list of names
  written like one (`NAMES_LIKE_ADDRESSES`: ASP.NET, Booking.com) is
  removed, even when it was an employer. A new name goes on that list with
  a test. The known gap, on purpose: an ending that is also an everyday
  word ("lulu.in 2019", "emaar.site engineer", `WORD_ENDINGS`) is far more
  often a full stop with no space after it, so there an address is removed
  only when it has a path or three parts. "sana.in" on its own is sent. `DESCRIBE_DISCLOSURE` in that file is
  the sentence above the button, and the policy on www names the feature
  in its "AI features" paragraph. Places that change
  together: `stripContact()`, `DESCRIBE_DISCLOSURE`, the "AI features"
  paragraph of the policy on www, and this note.

- **Pro accounts (2026-12-07, behind `NEXT_PUBLIC_PRO_ACCOUNTS`, ON in
  production) are the first feature that STORES CV content on our server**, not just sends it.
  Signing in is optional and nothing on the page needs it. What is stored, in
  Supabase (EU) behind the service-role key: the email address, when the
  person signed in, which notice they agreed to, and their saved applications
  (the tailored CV as it was for that job **without the photo**, the pasted
  ad, a title). Nothing else: not the CV in the builder, no password (sign-in
  is a 6-digit code by email; only a hash of the code and of the session
  token is stored). "Delete account" removes all of it at once, and an
  account with no sign-in for 24 months is deleted the same way at the next
  sign-in by anyone (`ACCOUNT_LIMITS.unusedDays`; the policy on www states
  the period, so the two change together). Places that
  say this and change together: `ACCOUNT_DISCLOSURE` in
  `lib/account/shared.ts` (the notice above the send button; bump
  `ACCOUNT_DISCLOSURE_VERSION` when its meaning changes; with Karak Credits on
  the notice is `ACCOUNT_DISCLOSURE_CREDITS`, with its own version, both read
  through `accountDisclosure()`), the privacy policy
  on www (accounts, the `mmcv_session` cookie, Supabase and Resend in the
  provider list, the "no accounts" sentences), the builder footer and Review
  step lines ("…in this browser only, not in any account" when the switch is
  on), `StartOverDialog`, and this section. **Never log an email address**:
  the PostgREST path of an account query contains one, so account routes log
  through `logAccountError` (table and status only), never `logRouteError`.
- **Feedback data (2026-10) is stored about people too**, and it
  lives in Supabase (EU region) behind the service-role key in
  `lib/server/supabase.ts` — RLS on, no policies, server routes only. A
  rating is anonymous, and so are the reasons tapped after it (2026-12-08:
  "what did you like?" after 4 or 5, "what went wrong?" after 1 to 3; ids in
  `RATING_TAGS`, `lib/feedback/rating.ts`, stored in `ratings.tags`). The
  reasons of happy ratings are shown on www as totals only. A typed line
  carries a name only if the user typed one and ticked consent, and is shown
  on www only after `approved_at` is set BY HAND in the dashboard; a line
  typed after a rating below 4 is a note to the team and the route never
  marks it quotable. The privacy page on www says all of this: a new thing
  stored with a rating changes that page in the same release. Email sign-ups are double opt-in (`/api/subscribe` → Resend →
  `/confirm`), store the consent text version, and unsubscribe in one click.
  Never log the email or the quote; analytics params stay enums and counts.
- **Analytics consent is Consent Mode v2** (`lib/consent.ts`,
  `components/consent/*`, `proxy.ts`): EU/UK/CH visitors start denied,
  everyone else granted with an opt-out, stored in `mmcv_consent` on
  `.makemycv.ae`. The consent files are byte-identical copies of the site's —
  edit both. The inline default MUST stay ahead of the GTM script in
  `app/layout.tsx`. A consent command is a real `arguments` object
  (`pushConsentCommand` in `lib/consent.ts`): GTM ignores a plain Array with
  the same items, which is how "Opt out" did nothing until the next page load
  for a month (2026-11 audit, checked on production). `lib/consent.test.ts`
  pins the shape — do not turn it into a rest parameter or an arrow function.
- **Analytics: what may be sent (audit of 2026-12-11, `docs/analytics-events.md`).**
  Three rules, each a fault found on production.
  *The address.* GA4, Vercel Analytics and Sentry never get the browser's
  address: they get `cleanPageUrl()` from `lib/pageLocation.ts` (a checker
  report's id becomes `[id]`, the query keeps campaign tags and five known
  keys, the fragment goes). Until this date a report's id was in every page
  view of it. A new route with an id in its path goes into `ID_ROUTES`, and a
  query key analytics needs goes into `KEPT_QUERY_KEYS`
  (`pageLocation.test.ts` fails on a new `[segment]` route that is in neither
  list). `pageLocation.ts`, its test, `RouteTracker` and
  `CleanVercelAnalytics` are byte-identical copies of the site's: edit both.
  The inline `PAGE_LOCATION_SCRIPT` MUST stay ahead of the GTM script in
  `app/layout.tsx`, and `<RouteTracker />` ahead of `{children}`.
  *Page views.* GTM sends a page view on `mmcv_route_change`, which
  `RouteTracker` pushes when the PATH changes. GA4's own "page changes based
  on browser history events" is switched off in the stream: on, it sends the
  raw address again. A `?step=` change is not a page view; `builder_step` is
  the step measure.
  *Events.* The funnel events added on this date go out only through the
  functions in `lib/analyticsEvents.ts`, and every parameter is a value from
  a closed list there: a category, a band or a count, never a score as a
  number, a file name, an id or anything typed. A new value goes on its list,
  in the test and in `docs/analytics-events.md`; a new parameter key also
  goes into `PARAM_KEYS` (both repos) and needs its Data Layer Variable in
  GTM. `ats_report_viewed` and `jd_match_completed` are NOT key events
  (owner's decision, 11 Dec): `cv_export` stays the number the product is
  judged on.
- **Microsoft Clarity (2026-12-11, `lib/clarity.ts`, behind
  `NEXT_PUBLIC_CLARITY_ID`) records sessions, masked.** It is the one session
  recording tool; Sentry's replay stays off (above). Four rules, all in the
  header of `lib/clarity.ts` and pinned by `clarity.test.ts`: it loads only
  with analytics consent (for EU/UK/CH visitors not before Accept); it never
  runs on an address with an id in it (a checker report, `?importedFrom=`,
  any query name not on the known lists) and is stopped BEFORE a navigation
  to one, because Clarity reads the address bar itself; `<body>` carries
  `data-clarity-mask="true"` and the project is on Strict masking, so text
  and images are replaced in the browser; only event NAMES are passed, never
  parameters, and never `identify`. `c.bing.com` is not in the security
  policy on purpose (ad consent is always denied). `lib/clarity.ts`, its
  test, `components/analytics/Clarity.tsx` and `ConsentBanner.tsx` are
  byte-identical copies of the site's: edit both. Never add
  `data-clarity-unmask` to anything that can hold what a person typed,
  uploaded or was sent by the AI; unmasking anything is the owner's call.
  A new query key the app puts in the address must go into
  `KEPT_QUERY_KEYS` only if it can never hold a key or anything typed;
  otherwise the page is simply not recorded. Places that change together:
  `lib/clarity.ts`, the banner's sentence, the Clarity paragraph of the
  privacy policy on www, the Clarity project's settings (Strict, cookies
  off, bot detection on), `docs/analytics-events.md` and this note. The
  site cannot see this switch: switching Clarity off means removing the
  variable in both Vercel projects and the policy paragraph in one release.
- **The AI cost log (2026-12-11) stores one anonymous row per call to the
  Claude API** (`lib/server/aiUsage.ts`, table `ai_usage`): route label,
  model, token counts, outcome, duration band, estimated cost. No text, no
  IP address, no user, session or request id, so "nothing is stored or
  logged" above stays true of everything a person typed. Every server call
  goes through `callAnthropic()` (`lib/server/anthropicCall.ts`);
  `aiUsage.test.ts` fails on a direct call to `api.anthropic.com`. A new
  column is the owner's decision. A new environment needs
  `supabase/migrations/20261211_ai_usage.sql`; without the table the writes
  fail quietly. Prices live in `lib/config/aiPricing.ts` and nowhere else.

Primary market is the UAE, so PDPL — not just GDPR — is the governing regime.

## The tools with no CV in the browser (6C, built 2026-12-20, held)

Branch `tools-6c` on `carry-6b`; `docs/tools-6c-2026-12.md`. Not released.

- **No tool page is a dead end.** `/cover-letter` with no CV writes the
  letter from a summary typed on the page (`lib/coverLetter/standalone.ts`:
  the same request as the CV path, filled from three boxes, nothing made up,
  contact details removed in the browser by `stripContact`;
  `STANDALONE_DISCLOSURE` is the sentence above the button). `/jd-match`
  with no CV is `JdLanding`: the ad box, three ways to bring a CV and a
  made-up example (`lib/jdMatch/sample.ts`, matched in the browser, nothing
  sent). A file goes through the builder's import and comes back
  (`makemycv:jdReturn`, a "1"; the ad in `makemycv:jdCarry`); pasted text is
  read by `parseTextToDocument` and shown in `MappingReview` before it is
  kept. Nothing typed is ever put in an address.
- **Every tool ends with `BuildCheckPair`** (`components/ui/`): "Build my
  CV" / "Check my CV" at the same weight, `cta_click` ids
  `<tool>_end_build_cv` and `<tool>_end_check_cv`. A new tool page gets one,
  and a way to copy its result. `npm run smoke:tools` is the browser check;
  it also follows every link on the tool pages to a 200.
- Places that change together for the typed summary: `buildStandaloneRequest()`,
  `STANDALONE_DISCLOSURE`, the "AI features" paragraph of the policy on www
  (not yet written), and this note.

---

## The voluntary tip (Ko-fi), kept apart from MakeMyCV Pro (owner, 24 Dec 2026)

One quiet link, "Support the free builder", with "Tips help cover hosting and AI. Free stays free."
Words and address: `lib/support/tip.ts`, byte-identical in both repos. It stands in three places and
nowhere else: after a download in the builder, in a footer (the builder's, a checker report's, the
site's) and on the site's About page. `lib/support/tip.test.ts` and the site's `npm run test:support`
hold the list; `npm run smoke:support` checks it in a browser.

- **Never where something is sold or paid for**: /pro, /credits, /dashboard, /terms, /refunds,
  /human-cv-review, a checkout, or JD Match (tailoring is what Pro is for). The card that has the
  tip link leaves the Pro row out.
- **Never on a message that says an AI limit was reached.** The 429 and 503 answers say what happened
  and when to come back; they used to ask for a tip.
- **No nagging**: at most once in 30 days in a browser (`supportAt` in `mmcv_export_asks`), never on
  the first download, never in a dialog. Without storage it is not offered.
- A tip buys nothing. Never say how many people support us, and quote nobody but the one message on
  the home page (`RatingsProof` on the site).
- **A pack is a purchase, never a tip** (owner, 24 Dec 2026). Nothing a buyer reads (the checkout, `/credits`,
  the dashboard, /pro, an email) thanks them for "backing" or "supporting" us or says that it keeps the
  builder free. It says what was bought: the pack, the credits, the balance, when they expire. After a payment:
  "You're Pro. Your credits are ready — fit your CV to the next job.", where "You're Pro" waits for the server's
  word like the crown, and "ready" for a balance above zero. `tip.test.ts` holds the words, `smoke:member` the screen.
- `tip_click` sends `rail` and `context` (`post_export`, `footer`, `about`; `support-page` on /support).

## Dormant Pro / coupon scaffolding — KEEP IT

The 2026-05-31 pivot made every feature free. `isPro` is **force-set to `true`**
so no UI gates (`lib/store/cvStore.ts:343`).

The scaffolding — `isPro`, `proAccessSource`, `lib/config/coupons.ts`,
`lib/utils/entitlements.ts`, the `makemycv:isPro` / `makemycv:appliedCoupon` /
`makemycv:hasUsedFreeDownload` storage keys — is **retained on purpose** for the
paid tier's revival. **Do not delete it as dead code.** It reads as unused; it
is parked.

**Where Pro data lives (owner decision, 2026-12-06, `DECISION_LOG.md`): Pro on
the server, free in the browser.** Credits, saved applications and anything else
a person gets through Pro are stored server-side behind a sign-in so they follow
the person to any device. The free builder keeps the CV in the browser with no
account. The device-only saved applications (`makemycv:applications`, released
2026-12-06) are a preview while the pack is free: they move to the server before
anything is sold, and no further Pro feature is to be built on browser storage.
Server storage of a Pro user's CV changes the privacy promise for those users,
so the policy on www, the footer line and the privacy section above change in
the same release.

**Built and switched on 2026-12-07 (`NEXT_PUBLIC_PRO_ACCOUNTS`):** sign-in by
email and a one-time code, saved applications in the account, and an empty
credit ledger (`pro_credit_ledger`, read by `creditBalance()`; nothing writes
to it until payments exist). Credits and payments are not built. See "Pro
accounts" under "Checks before shipping".

**Karak Credits (built 2026-12-21, held, `NEXT_PUBLIC_KARAK_CREDITS` off;
`docs/karak-credits-2026-12.md`).** One-time credit packs on the existing
ledger. Prices, credits, spends and the dated offer live in
`lib/credits/pricing.ts` and nowhere else; a crossed-out price is drawn only
from `quote()`, which has one only inside a dated offer. The balance is
never stored: `balanceAt()` in `lib/credits/ledger.ts` works it out from the
lines (lots with their own 12-month expiry; a refund cancels its spend; a
reversal takes only what is left; never below zero). Every write is one
insert with a unique `ref`, so a payment grants once however often it is
delivered. Providers sit behind `lib/payments/provider.ts`: Ziina first,
PayPal second (PayPal cannot charge in AED: US dollars at the peg). Credits
are granted in one place, `settle()` in `lib/server/checkout.ts`, and only
after this server has asked the provider and the amount and currency match;
a webhook or a return address is only a reason to ask. Which money a server
handles is `lib/payments/mode.ts` and nothing else: see "Real money" below.
No provider key is ever committed. Nothing about a card or a payer is stored
or logged.

**Karak Credits, part 2 (built 2026-12-21, held, same switch;
`docs/karak-credits-part2-2026-12.md`).** The spend gate
(`lib/server/spendGate.ts`) is the one place that decides free, trial, paid,
covered by a pack or refused, and the one place that gives back what was
taken: `/api/tailor`, `/api/cover-letter` and `/api/linkedin-message` each
call `gated()` behind `KARAK_CREDITS_ON` and are otherwise untouched. Rules
that must hold: the browser sends an action and an id, never a price; a
route may charge only its own actions; anything but a 200 refunds before the
answer leaves; a used id is refused, never honoured (it could be replayed
into a refund); **no builder, export or checker file imports credits code**
(`spendGate.test.ts` fails on one), so not having credits can never stop a
download. The cover letter and message tools stay free inside their daily
allowance: credits only buy one more past it, and a job pack covers one of
each (owner's decision). Tailoring is one free trial, then paid; with no
account the trial is remembered for 90 days under a keyed hash of the
address (`lib/server/trialKey.ts`), never the address. The refund, deletion
and retention rules are the owner's of 21 Dec 2026 and live in
`lib/credits/policy.ts`, with every sentence about them: a refund is in full
while unspent within 30 days, pro rata for unused credits up to day 60,
and nothing after day 60 (`refundDue()`; the provider cannot refund later),
and is made BY HAND in the provider's dashboard: no code sends one. The
delete question says which credits are refunded and which are simply
deleted (`deletionCreditsWarning(balance, refundableCredits)`). Refunds owed
after deletions are listed for the owner at `/admin/refunds`
(`lib/server/adminRefunds.ts`): the existing email-code sign-in plus the
server-side `ADMIN_EMAILS` list, a 404 to everyone else, eleven named
columns of `pro_payments` and no other table. It is not an admin system:
anything else an owner needs to see gets the same treatment, column list
and test included, or it is not built. The privacy wording about payments
is on www behind `NEXT_PUBLIC_PRO_OPEN` and is drawn only once packs are on
sale; the 5 years are the owner's decision, not confirmed by an accountant. Both Karak migrations
were applied to the production Supabase project on 22 Dec 2026 (Preview
shares it); production still has the switch off. A new environment needs
both, in date order.

**Karak Credits, part 3 (built 2026-12-22, held, same switch;
`docs/karak-credits-part3-redesign-2026-12.md`).** The pricing page, the
states after a payment, the header balance (`CreditsPill`) and the dashboard
were redesigned; nothing about money changed. Rules that hold: every number
on these screens is worked out from `pricing.ts` or `policy.ts`, never
typed; the packs differ only in credits, so the comparison shows numbers
where they differ and the same ticks on all three, never a cross; "paid" is
a whole screen and shows "+N credits" only when N is known (the pack word on
the way back, or `justPaidCredits`); every animation sits inside
`prefers-reduced-motion: no-preference` and runs once; the copy promises no
job and uses no urgency or claim about other buyers ("Recommended", never
"Most popular"); dashboard encouragement counts real applications and
statuses or is not drawn. The header pill is on JD Match, the cover letter,
the recruiter message and the credits page, signed in only. It is NOT in the
builder or the checker, and never will be: the owner decided on 22 Dec 2026
that it stays out permanently, and those files import no credits code (the
test that keeps downloads free). Do not add it there or propose it again.

**Navigation (built 2026-12-22, held, same switch;
`docs/karak-credits-part4-navigation-2026-12.md`).** A signed-in person gets
a plain "My dashboard" link in the builder's top bar and the checker's
headers (`components/nav/DashboardLink.tsx`), and the dashboard and credits
pages share one nav (`components/nav/AppNav.tsx`). The link is NOT the pill
and must never become it: no balance, no credits wording, no credits route,
and exactly three imports (`next/link`, `useAccount`, and
`lib/config/dashboardNav.ts`, which is the Karak switch as one boolean under
its own name so the builder imports no credits code). `spendGate.test.ts`
lists those imports and follows them two levels down: anything added to that
component has to pass the same test. With the switch off the part that asks
who is signed in is not mounted, so the free headers are untouched. Its icon
is a house because "All templates" beside it is a grid. The same link
is on the card after a download, directly under the share actions ("Go to my dashboard",
`variant="row"`), for a signed-in person only: it sits OUTSIDE the one-row
rotation (`lib/exportAsks.ts` is untouched and still decides exactly one
ask per export), and `spendGate.test.ts` pins the card's order. Since the share-first card (#95) is in, that row sits directly under the
share actions, and the order test says so. With the switch on,
JD Match's introduction also says the price of tailoring
(`TailorPriceLine`, the number from the price list), and the home page card
on www has a held sentence to match (site branch `karak-home-price`), to be
released only in the same release as the switch. What still blocks
switch-on is listed in `docs/karak-credits-part5-finish-2026-12.md`,
section 6. Deleting an account runs `closeOut()` first
(`lib/server/closeOut.ts`): paid payment rows are kept 5 years with
`user_id` null and the refund owed written on them; everything else of the
account is deleted at once. A column that could name a person never goes on
`pro_payments`. The dashboard (`/dashboard`) keeps statuses on the server
only (`pro_application_tracking`) and never writes the CV in the builder or
the saved application. A price is shown only for what can be bought
(`SPEND_ON_SALE`); the launch offer starts on
`NEXT_PUBLIC_KARAK_LAUNCH_START` and runs four weeks. `ZIINA_API_TOKEN` is
read in `lib/payments/ziina.ts` only and goes into the Authorization header
only; the owner sets it in the hosting environment and it is never asked
for, pasted, committed or logged. Not built: premium templates.

**Karak Credits, part 6 (built 2026-12-21, held on branch `karak-master-cv`,
same switches; `docs/karak-credits-part6-master-cv-2026-12.md`).** *The main
CV is never overwritten from JD Match* (owner's decision 7). With Karak
Credits on, "Accept all" keeps a CV FOR THIS JOB (in memory on the page and
as a saved application, with the match score either side) and does not
write the builder's CV; Undo removes that version and its application. With
the switch off it writes the builder's CV as it always did.
`lib/jdMatch/jobVersion.ts` decides which, and holds every sentence that
says so (`ACCEPT_COPY`); `JdMatchPanel.tsx` has ONE `setData(` call, inside
`writeMain()`, and `jobVersion.test.ts` fails on a second, or on a screen
that states either promise in its own words. Anything new on that page that
saves a change goes through `commitAccepted()`. *The bullet-fix session*:
`/api/fix-rewrite` is free inside its daily allowance as before; past it,
100 credits buy `BULLET_FIX_SESSION.rewrites` rewrites (the number is a
default waiting for the owner's yes): the paying request, then the ones that
name the session (`x-credits-pack`), each taking one place
(`lib/server/spendGate.ts`); a failed paying request refunds the charge, a
failed later one returns its place. It needs BOTH `NEXT_PUBLIC_AI_FIXES` and
the Karak switch (`lib/config/fixCredits.ts`). **The one exception to "no
builder file imports credits code":** `FixRewrites.tsx` and `BulletCoach.tsx`
import `components/credits/FixSessionOffer` and draw it only when the free
rewrites are used up; the tests name those two files and that one import.
The rewrite hook reads `lib/fixRewrite/session.ts`, which holds an id and
imports nothing from credits. No export file may know a session exists, and
the balance pill is still nowhere in the builder or the checker. *The
typed-summary letter's* credits option sends the request the free button
would (`currentRequest()` in `CoverLetterPanel.tsx`), never a letter from an
empty CV.

**Real money (built 2026-12-22, held on branch `pro-switch-on`;
`docs/pro-switch-on-runbook.md` is the owner's step list).** Rules that hold,
each with a test. *Two locks and a place* (`lib/payments/mode.ts`):
`PAYMENTS_MODE=live` counts only with `PAYMENTS_LIVE_APPROVAL` holding the
exact phrase and on Vercel's Production; anything half-made is OFF, never
test. The rollback is `live-paused` (nothing new is sold, everything paid is
still looked after), never `off`, once a customer has paid. *Test and real
rows never mix*: a server settles only rows of its own kind. In test mode on
Production only an address on `ADMIN_EMAILS` can start a payment; in live
mode only `APP_ORIGIN` can. *A mismatch is never "not charged"*: the person is
told not to pay again and the owner is mailed. *The owner's page*
(`/admin/refunds`, `lib/server/adminPayments.ts`) finds a payment by email or
reference, takes back unused credits for a refund or a dispute, and shows a
named column list; it never sends money and never repeats the address. *A
dispute keeps what is owed on the row* and only hides it: the refund list, the
daily mail leave a disputed payment out, and a dispute that
is won puts it back (credits for an account that exists, money owed for a
deleted one). A refund cut off half-way cannot be marked as sent; one sent
before the dispute began can be ("I had already sent the refund"), or a won
dispute would give the credits back on top of it. A reversal line holds the
number really taken, and there is none when nothing was left. *A give-back
that fails is said* (`giveBack()` in `gateHttp.ts`: three tries, then the
person is told and the owner mailed), never "nothing was charged". *A paid
bullet-fix session ends only on the server's "free"*
(`noteFixSessionAnswer()`), never on a wait or a busy model, and no second
session is offered while one is held. *A dispute on a payment that never got
its credits* is closed by asking the provider first; the row stays disputed
until there is an answer. *Nobody pays
for "nothing to change"*: a tailoring that re-words nothing answers 200 with
`NOT_CHARGED_HEADER` and `gated()` gives everything back. *Too many at once is
not "used up"*: with credits on, a burst refusal is `burstWait()` (`wait`), and
no page offers credits for it. *Paid tailorings have their own daily ceiling*
(`takePackCall(paid)`), so free ones cannot use up a buyer's. *Signed in in
another tab counts*, as somebody else too: `useCredits` believes the newer
answer and calls `recheckAccount()` whenever anybody is signed in, except
while a sign-out waits. *The
daily check* (`lib/server/paymentCheck.ts`, `/api/cron/payments`,
`vercel.json`, 08:00 Dubai) asks again about unfinished payments and paid
PayPal ones, and mails the owner every day, also when all is well: no mail
means it did not run. Ziina reports no refund and no dispute, so the mail says
to look at "On hold" by hand; do not write anywhere that the site watches Ziina
disputes. The mails and the alerts hold our own payment id and counts, never a
person. *The price shown is the price charged*: the page sends the amount it
drew (`amountMinor`) and the server refuses with `price_changed` when its own
differs; the browser's number is only compared, never charged. *What became of
a payment comes from the server's list* (`lastPayment`, 14 days back with
`?full=1`), not only from the word in the address; "you were not charged" is
said only when the provider said so, never after Back. *The balance reads every
line* (`lines()` pages 500 at a time) and does not depend on the order of lines
of one millisecond. *Deleting an account asks about credits itself*
(`AccountEntry` reads the balance; the button waits for it). *A link to
`/credits` from a screen that holds work in memory is `CreditsLink`* (a new
tab). *Nothing on sale means free*: when no provider can sell to a person,
tailoring falls back to the free daily allowance instead of a price they
cannot pay. *The legal pages are on www* (`/terms`, `/refunds`, the payments
section of `/privacy`) and are built from `lib/pro/content.ts`, so a rule
changes there and in `policy.ts` together, never in a page.

**MakeMyCV Pro, the public name (2026-12-22, owner's brief).** Customers read
"MakeMyCV Pro"; "Powered by Karak Credits" is the second line. The page is
`/pro` here (noindex) and on www (the one Google sees). Rules that hold:
*One source.* Every word, price and the made-up example is in `lib/pro/`
(`content.ts`, `words.ts`, `moments.ts` for the cards, `threads.ts` for the small
examples, `track.ts` for the two events). `content.test.ts` fails when a price or credit amount differs from
`lib/credits/pricing.ts`. Everything in `lib/pro/` but its test, and
everything in `components/pro/` but `ProNavLink.tsx` (here) and `ProBand.tsx`
(there), is a byte-identical copy of the site's: edit both.
`lib/config/proState.ts` is per project. *Off means "launching soon".* While `NEXT_PUBLIC_KARAK_CREDITS`
is off the prices are shown, nothing can be bought, no button leads to
`/credits` and the page says packs are not on sale. The site cannot see that
switch: `NEXT_PUBLIC_PRO_OPEN=1` goes on the site in the same release, with
the same `NEXT_PUBLIC_KARAK_LAUNCH_START` if there is an offer. No was-price is
ever drawn there. *No offer is named or hinted at without its date* (owner,
23 Dec 2026): no date is set until the UAE promotion permit is confirmed, and
no page says that an offer "is coming". The line of /pro and the home card is
"One CV gets you seen. Pro fits it to each job." (`PRO_HEADLINE`, owner, 24 Dec
2026); the home section says `PRO_HOME_TITLE`. Both say what Pro does, never a
result, and nothing may say or suggest "every job": a pack holds a number.
*"Pro" is the product, never a pack (owner, 24 Dec 2026).* The packs are
Starter, Job Hunter and Career Marathon. The last one is stored as `pro` (the
payments table accepts no other word); a report reads `career_marathon`.
*A pack is a number of fitted CVs (owner, 24 Dec 2026).* On a pack: fitted CVs
large, the price once, the price of one fitted CV, the full job packs with
theirs, and credits as the small print; the largest pack first, Job Hunter
recommended (first on a phone). `/credits` has the same order. Under them three
plain facts and "Two of the three steps are free": true for everybody, so
nothing is guessed about the reader. No loss, no count of other people, no
clock. What is not on sale at launch stands under the list as "Coming later"
with no price (`proSpends`).
*The small movements* are seven, in `components/motion/` (byte-identical in both
repos, its header has the rules): relay, hop, cross, pen, trace, sent, fill. No
eighth without the owner. "Sent" is drawn only after a server said yes (its tick also after a copy): a
`mailto:` button can never know, so it never says it. A Pro link may hold the
relay arrow and no other picture.
*The identity is type (23 Dec 2026, owner).* "MakeMyCV" and a gold PRO badge
(`ProName`; the menu pill is the same word in gold on navy). There is no icon,
and the thread, its dots and its lines appear in before and after pictures
only: do not bring back a small mark, in a link, a card or the benefits row.
*A member is known (23 Dec 2026, owner).* The PRO pill has three looks: navy
with gold PRO (everybody who has not bought: leads to /pro), gold with a full
crown (a pack was paid for and credits are left: the dashboard), navy with an
outlined crown (none left: `/credits#balance`, "Top up"). So a GOLD pill means "member"
and nothing else may be one. Only the server says who is one
(`lib/server/member.ts`: a purchase line AND its payment still `paid`, of this
server's kind; goodwill credits do not count), through `/api/member` (404 while
Karak is off; a word and a number, nothing stored) and `/api/credits`. In the
browser it is held in memory (`lib/pro/member.ts`), never in storage or an
address; until the answer, and when it fails, everybody is a visitor, so a
crown never appears and goes away. `ProCrown` is the one icon Pro has, for
members only. **No balance in the builder or the checker still holds**: there
the pill says PRO or Member, never credits or "Top up" (`crownOnly`), its
tooltip included. In the builder it takes the place of the dashboard button,
for members only, and is the crown ALONE at every width: with a word beside it
the score chip ran over the logo at 768 and 1280px. In the checker's headers
`<ProNavLink>` holds the dashboard link and the crown takes its place; in the
three tools' headers `<UnlessMember>` does the same. While a crown is drawn,
coming back to the tab asks the server again every time (www cannot see a
sign-out), a pill that mounts after a page without one asks again too
(`stale` in `member.ts`), and after either, a crown the server cannot confirm goes (one more question
follows a minute later). A member's press sends no event. The crown after a purchase
is drawn on the server's word, never on `?back=paid`, and moves once, inside
`prefers-reduced-motion: no-preference`. `npm run smoke:member` is the browser
check (both projects built OPEN, the stand-in database; steps in its header).
*The gold thread (23 Dec 2026, owner's brief: before and after pictures
only, free untouched).* One picture shows what Pro does: a word from a job ad, a gold line, and
the CV line it lights up, before and after (`ProLoom` on /pro and the home
page, `ProThreadLine` in a card; the menu's `ProPill` is type only). Every example is made
up, says so, holds no figure and passes the real tailoring guards
(`content.test.ts`): the first draft's "Lead generation" failed as a stronger
claim. A new card picks its example from `PRO_THREADS` or adds one there. The
picture is lit as the server sends it; the drawing plays once, only on a
screen that asks for no less motion. The price beside the promise is
`priceAnchor()` after `anchorLead()`, never alone: it says "at launch" while
closed. What opens at launch is said by `freeVsPro()`, `dashboardNote()` and
`proBenefits()`, so the table, the preview and the benefits cannot disagree.
After the review of 23 Dec: a card, the pill and the small example import
`lib/pro/words.ts`, never `content.ts` (the free builder must not download the
price list); nothing says tailoring "never adds" a thing, only that it is
"built not to"; the word shown as missing is one the real tool reports (never
a language); the free one is a tailored CV, never a job pack; the bar at the
bottom of /pro waits until the cookie banner is answered. While the packs have
no buttons Job Hunter is first on a phone by CSS `order`; with buttons the page
order is the order on screen, so the keyboard goes the way the eye does. Each project sets `--pro-max` and `--pro-gutter`
to the edges of its own header.
*Part of the page.* A card is never a dialog, never before a download, no
price on it. Placed on: the checker's report, JD Match (introduction and
result), under the share actions after a download, the end of the letter and
the message, and on www one band or card on each page a visitor lands on
(`lib/pro-placement.ts` there). **The builder has ONE, on the Review
step**: none on Step 1, none in its top bar, and the credits pill stays out.
The row after a download is one line on a 390px phone, because the card has a
height limit (`smoke:share`). *Nothing is lost by a press.* On a page that
holds work only in memory (JD Match, the letter, the message) every Pro link
opens a new tab (`newTab`), or staged changes and the text just written go
without a word; the letter and message cards lend the ad to that tab
(`lendJdCarry()`). *The example shows only what tailoring does*: reworded
bullets and skills in a new order, never a changed headline. The bullet-fix
session says it comes later until `NEXT_PUBLIC_AI_FIXES` is on (the site's
`NEXT_PUBLIC_PRO_FIXES`). *Events* carry `surface` and `page_type`
(`PRO_SURFACES`, `PRO_PAGE_TYPES`), closed lists, never an address. The old price question (AED 19 / 49) is retired in code
(`PACK_PRICE_RETIRED`): its prices contradict the packs. `npm run smoke:pro`
is the browser check, both projects, laptop and phone.

`canTailorByDomain()` in `lib/utils/entitlements.ts` is the single checkpoint
for the free-vs-Pro line on domain personalisation. Every tailoring branch calls
it, so the gate is flipped in one place rather than hunted for. Route new gated
features through the same pattern.

---

## Store and hydration (`lib/store/cvStore.ts`)

Zustand store; `bindCvStorage()` (line ~537) does all initial hydration from
`localStorage` and is idempotent behind a `hasBoundStorage` flag.

**The gotcha:** `bindCvStorage()` must be called by any entry point that reads
the CV. It is currently called from `BuilderShell.tsx` and `JdMatchPanel.tsx`.
A new route that renders CV data without calling it gets an empty store and
looks broken in a way that reproduces only on a fresh load.

**Every persisted slice follows the same pattern — follow it for new ones:**
a `makemycv:*` storage key, a **shape version** in the payload, a parse that
**discards rather than guesses** on mismatch, `removeItem` for the stale record,
a line in `reset()`, and a hydration block in `bindCvStorage()`. Existing
examples: `parseSignals`, `scoreBaseline`, `jdTarget`. Leaving an unreadable
record behind is worse than dropping it — it can never be used and silently
suppresses the feature.

**Saved applications (`makemycv:applications`, 2026-12-06) hold copies of the
CV and live outside the store**, in `lib/applications.ts` (the way set-aside
skills live in `lib/skills/setAside.ts`): a versioned payload, a parse that
discards rather than guesses, at most 12 records, each a snapshot of the
tailored CV **without the photo** plus the pasted ad. There is no hydration
block in `bindCvStorage()`; screens read the list through
`hooks/useSavedApplications.ts`. `reset()` calls `clearApplications()`, and
`startOver.test.ts` and `applications.test.ts` fail if that line goes. A write
the browser refuses never throws: the oldest record is dropped, the write is
tried once more, and then the page says the application was not saved.
`mmcv_pack_count` and `mmcv_pack_price` (`lib/packPrice.ts`) describe the
browser, not the CV, so `reset()` leaves them alone, like `mmcv_export_asks`.

**With Pro accounts on, the browser list is a waiting room, not the home.**
A save still lands in `makemycv:applications` first (it is synchronous and
cannot fail on a bad connection); for a signed-in person
`syncDeviceApplications()` (`lib/account/store.ts`) then uploads it and
removes from the browser exactly the records the account accepted. The list
on screen is `mergeApplications(account, device)`, account first. The account
store is a module-level store read with `useSyncExternalStore`
(`hooks/useAccount.ts`), not Zustand and not persisted: the session is an
HttpOnly cookie the page cannot read. `reset()` calls `forgetSession()`, which
always asks the server to end the session, so "Start a new CV" leaves a shared
computer signed out; the account and its applications are kept.

**Only the server can clear that cookie, so a sign-out is written down before
it is asked for** (`mmcv_sign_out_pending`, `lib/account/pendingSignOut.ts`):
with no connection the request is lost and the cookie stays. While the mark
stands, `startAccount()` ends the session BEFORE it asks who is signed in and
shows no account and no sign-in until that worked; a successful sign-in
crosses it out. The mark is the same for everyone (never the session or an
address), it describes the browser, so `reset()` leaves it alone, and it is
the only storage the account code touches: `store.ts`, `useAccount.ts` and
`AccountEntry.tsx` must stay free of `localStorage` (`shared.test.ts`).

**Load-time normalisers must carry every field.** `ensureSkillIds()` rebuilds
each skill on every load. It predated `CvSkill.category` and silently stripped
it for four months (2026-11 audit). A new field on a type that passes through
a normaliser is added there and to its test in the same change.

**Imports go through `applyImportedCv()`** (pure, tested). The state an import
replaces is kept in `importUndo` — memory only, cleared by `reset()` — and
`undoImport()` puts back the CV, parse signals and score baseline together.

Three rules the import screens depend on (`lib/utils/cvContent.ts`; each was
a data-loss bug found by a review of PR #45, 2026-11):

- **"Is there a CV to lose?" is `hasUserEnteredData()`, not `!isCvEmpty()`.**
  Anything the user entered counts — an email, a photo, a language, a job
  card with only its dates. It decides whether the choice is shown and whether
  Undo is offered. WHICH option is preselected is `comparePerson()` (below). `isCvEmpty()` answers a
  different question (is there anything for JD Match to match?) and must not
  be used to decide whether data may be replaced.
- **Merge drops only untouched cards** (`hasTypedContent`). "Meaningful"
  (`meaningfulExperience` / `meaningfulEducation`) is the test for what to
  PRINT; using it for what to KEEP threw away cards the user had started.
- **Any write that changes the CV ends the import's Undo** (`updateSection`,
  `setData`, `importJson`), because Undo restores the whole pre-import CV and
  would discard the edit. `updateSection` compares with
  `sameSectionContent()` first: the forms write back what an import gave
  them, and the Personal step re-guesses the job field on a headline blur,
  and neither is an edit. A new automatic write to the store has to stay
  invisible to that comparison, or Undo dies the moment an import lands —
  `smoke:import` ("Undo after a Replace…") is the check.

**The review's default follows whose CV the file is (2026-12-13,
`lib/importers/samePerson.ts`).** With a saved CV, `comparePerson()` reads
the two names, emails, phone numbers and LinkedIn addresses: the same person
keeps "Add to my current CV"; clearly a different person (no name word in
common AND a contact detail that differs with none that agrees) gets
"Replace" preselected with a button that says so; anything else preselects
nothing and Import waits. Neither default is safe for everyone: Replace for
all deleted people's own CVs (until 2026-11), Add for all put the next
person's jobs under the previous person's name on a shared computer. Rules
that must hold: both options are always drawn; nothing is removed before
the button; names alone never give "different" (the parser can misread a
name); the verdict is read once at open and is never an analytics
parameter. `smoke:import` ("whose CV") is the browser check.

**The import review shows every personal detail it imports (2026-12-13).**
Nationality, visa status, availability, driving licence and date of birth
are each an editable field in `MappingReview` when the file held one, and
the date of birth has a Remove button. Until then the date of birth was
imported unseen and ten templates printed it. A new field the mapper fills
gets a field in the review in the same change.

**The import review says where it is not sure (5A, built 2026-12-20, branch
`import-5a`; NOT released: it waits for the owner's word after the 28 Dec
read; `docs/import-5a-2026-12.md`).** `reviewFlags(parsed, edited)`
(`lib/importers/reviewFlags.ts`) returns marks for a field or an entry
("Check this" and a reason) and warnings about the whole file (two columns,
a scan, much unplaced text, a main section not found). Rules: a flag never
changes a value; it describes the document and asks for a look, never says
the value is wrong; it needs a sign that is rare in a correct import
(`npm run accuracy:import` counts false flags on the corpus in
`__fixtures__/import-accuracy/`: a new flag is run against it); its reason
is a word on a closed list. "Move to…" is `moveEntry()` (pure); the review
keeps the lists from before the move for Undo, and ANY other edit ends the
Undo, because it would discard the edit. `looksInterleaved()` in
`textParser.ts` decides the two-column warning: a false alarm on a tidy CV
is the costly error there, so a single-line section is never a sign.
Analytics: `import_review_action` with an action from
`IMPORT_REVIEW_ACTIONS` and a count, never text; it is not in GTM until the
release. `npm run smoke:review` is the browser check (390px). The builder
import never adds a month to a year; the checker's AI prompt does
(`YYYY-01`), and the review marks such a date: changing that prompt is the
owner's call.

**Two columns are read as two columns (5B, built 2026-12-20, branch
`import-5b` on top of `import-5a`; NOT released; `docs/import-5b-2026-12.md`).**
`readColumns()` (`lib/importers/pdfColumns.ts`) splits a PDF page at a
gutter only when all of these hold: one empty band, four lines on each side,
no line across it except at the very top or bottom, and a section heading or
a contact detail on EACH side (`isColumnAnchorLine`). That last rule is what
keeps right-aligned dates and label | value grids in one column: do not
relax it without `dates-right` and the grid test still passing. A wrong
split of a one-column CV is the costly error; a missed split is cheap (the
old reading plus 5A's warning). "unsure" (three zones, a full-width line
between the columns) is read as before and sets `layout.interleaved`.
`readDocxLayout()` (`lib/importers/docxLayout.ts`) reads Word tables and
text boxes in reading order, only for a file that has one, and its text is
used only when `coversText()` says it holds every line mammoth read. Both are options (`columns` on `parsePdfBytes` and
`extractPdfTextInBrowserDetailed`, `layout` on `extractDocxText`). **The ATS
checker passes them too on branch `checker-columns` (built 2026-12-20, NOT
released, on top of 5B; `docs/checker-columns-2026-12.md`)**: same reading,
same fallback, and one note in the "What the ATS sees" panel
(`columnsVerdict()` in `lib/resumeChecker/columnsVerdict.ts`: "split" or
"mixed"). The rubric and the model's prompt are not touched; the text is
what changes, so scores of two-column and table CVs move (0 to +7 on the
corpus: `npm run score:checker-columns`, which uses the real model when
`ANTHROPIC_API_KEY` is set). The note describes the text on screen and never
says what an employer's software does; the verdict is never an analytics
parameter. A new layout gets a real file and an answer key through
`scripts/make-accuracy-fixtures.mjs` (a text file has no positions) and a
row in `npm run accuracy:import`, which also prints the parse time.

**A sentence cannot become a role (2026-12-13, `parseExperienceBlock`).**
mammoth drops Word's list markers and a PDF can lose its glyphs, so bullets
arrive as plain lines. A line opens a role only on positive evidence: two
header parts that are not a sentence, dates that are a role's dates
(`hasRoleDates`: a range, or one date beside a title; never a year inside a
sentence), or, after unmarked bullets, a line that reads as a title
(`readsAsTitle`) or has a line of dates under it. A sentence
(`readsAsSentence`) is never the title, the employer or the location. The
cheap error is a missed header shape, so a new one goes into
`scripts/phantom-roles.test.cjs` ("header shapes") with the fix; a new verb
that opens bullets goes on `SENTENCE_OPENER_RE` or `PRESENT_VERB_RE`.
`npm run test:phantom-roles` runs the made-up corpus in
`__fixtures__/phantom-roles/`; before changing the parser, save
`DUMP=1 npm run test:parser` and compare it afterwards
(`docs/import-parser-fixes-2026-12.md`).

**"Start a new CV" (Review step, 2026-11) calls `reset()`** behind
`StartOverDialog`, which offers the backup file first and has no undo on
purpose — on a shared computer the old CV must not be one tap away. Anything
new that holds CV-derived data has to be cleared in `reset()` (saved
applications are, and the dialog says so when there are any);
`CV_SESSION_KEYS` lists the sessionStorage keys other modules own
(`startOver.test.ts` fails if one is renamed at its source).

**Stale-tab guard:** the debounced save checks `staleTab` before writing. A tab
whose in-memory copy predates another tab's save must never write, or it
replaces newer work with older. The check lives at the write, not only in the
subscription, because the 500ms debounce is long enough to lose the race.

---

## Templates read `cv.skills` directly

Fourteen templates under `lib/templates/`, plus `components/pdf/CVDocument.tsx` and
the DOCX export, read `cv.skills` **directly** — only a few go through
`splitSkills()`.

Consequence: **a "hide this" flag on a skill object is unsafe.** It would need
filtering in a dozen independent render paths, and missing one prints something
the user explicitly excluded onto a CV they submit to an employer. This is why
"set aside" parks a skill by **removing it from `cv.skills`** and keeping it in
a device-local list instead — it cannot print because it is not in the document.
Apply the same reasoning to any future per-skill visibility state.

---

## What each template prints (`lib/templates/capabilities.ts`)

Not every template prints every field: Harvard and Professional draw no
photo, four templates print no date of birth, and Harvard draws nothing in
the accent colour (Classic and Modern draw it only with Highlights on, see
below). `capabilities.ts` is the one list. The
Design panel reads it (swatches give way to one line where the colour has no
effect) and `TemplateOmissionNote` reads it (one sentence in the Review step
and the full-page preview, only when the user has that detail switched on).
`capabilities.test.ts` reads the template sources and fails when a template
starts or stops printing a field without the list changing — and when a
template that draws a photo ignores the user's "Show photo on CV" switch
(Professional Photo did until 2026-11).

**Highlights (2026-12-08, `CvSettings.highlights`, off by default)** is a
switch in the Design panel for the eight templates in
`TEMPLATES_WITH_HIGHLIGHTS`: the ones whose skills print as a line of text
(ATS Clean, Classic, Banner, Chronicle, Gulf Standard, Professional,
Professional Photo) and Modern, whose colours were fixed. On, skills print
as boxes in a tint of the chosen colour and the personal-details labels take
the colour; on ATS Clean, Classic and Modern the section headings do too.
`highlightsSummary(templateId)` is the sentence under the switch and says
which of these applies. The words, their order and the layout do not change,
so the PDF's text layer reads the same. It is opt-in on purpose: Classic is
the default template and the stored colour defaults to teal, so a Classic
that read the colour without the switch would turn every existing CV teal
(`DECISION_LOG.md`, 2026-12-08). The five templates without the switch
(Executive, Executive Split, Corporate, Onyx, Sandstone) already have boxes
and colour by design; Harvard stays plain on purpose.
`lib/templates/highlights.ts` is the one place that decides whether it is on
(`highlightsOn`) and which colours it uses (`resolveHighlights`); the
preview and the PDF both read it. Whether the colour control is shown is
`accentShows(templateId, settings)`, never `usesAccent` alone (Classic and
Modern show it only with the switch on). A template joins by going on the
list, reading `highlightsOn(data.settings)` in its live template and once in
its PDF layout (the two Professionals share one), getting a sentence in
`HIGHLIGHTS_SUMMARY` and a `-highlights` PDF in `smoke:pdf`; the tests fail
on any of these missing. The personal-details labels are bold on every
template whether the switch is on or not, and in the Word export.
`/preview/<id>?persona=highlights` shows a template with the switch on.
**A request made about one template is checked against all 14 before it is
done**: the first build of this feature covered only the two templates the
user named, and six more had the same gap.

**The photo is one setting on two screens (2026-12-08).**
`personal.showPhoto` and `settings.photoShape` are stored apart, and the
print rule is unchanged: a photo, the switch on and a shape other than
"hidden". The Design panel's Photo control and the Personal step's "Show
photo on CV" switch both read `photoChoice()` and write
`applyPhotoChoice()` / `applyPhotoShape()` (`lib/utils/photoSetting.ts`), so
"Hidden" in one is the switch off in the other. A new photo control goes
through those functions, never straight to one of the two fields. The
Design panel draws the control only where it changes the page: a template
on `TEMPLATES_WITH_FIXED_PHOTO_SHAPE` (Professional Photo, always round)
gets Round / Hidden, a template that prints no photo gets one line saying
so, and a CV with no photo gets nothing. `capabilities.test.ts` fails when a
template that draws a photo neither reads the shape nor is on that list.

`getEssentialChips()` returns a stable `key` (`visa` / `availability` /
`licence` / `nationality`) beside the printed `label`. **Look a chip up by
`key`, never by `label`** — the label is copy ("DL" became "Driving licence")
and a lookup by it fails silently, dropping the row from the CV.

---

## Exports: one gate, one record, one naming rule

A CV download is three things besides the file, and every download button has
to do all three (JD Match's "Download for this job" did none until 2026-11):

- **Gate** — `getMissingItems()` / `getUnfilledBlanks()` open
  `ExportGateDialog` first. It warns; "Export anyway" still exports. In the
  builder the list goes through `exportGatePlan()` (`lib/emailPrompt.ts`,
  2026-12-18): an empty email is a one-time question in that dialog, not a
  list item.
- **Record** — `recordCvExportStarted()` before rendering and
  `recordCvExport()` after the file exists (`lib/exportRecord.ts`). That is
  the only place `cv_export`, the number the product is judged on, is fired,
  and it returns the row the post-download card shows. Never record a JSON
  backup.
- **Name** — `lib/utils/fileName.ts` through `triggerBlobDownload()`:
  `CV_First_Last.<ext>`, accented Latin letters folded to their base letter,
  other scripts kept, and `CV.<ext>` — never the product's name — when the CV
  has no name.

**Share first (built 2026-12-20, branch `share-first`, NOT released;
`docs/share-first-2026-12.md`).** The card after a download opens with the
confirmation and `ShareRow` (Open CV, Share file where the browser can,
WhatsApp, Email, two copy buttons, Tailor for a job); the support line and
the one ask come after. Rules: the links carry ONE line that names the file
and nothing else of the CV, and no recipient (`lib/shareCv.ts`,
`shareCv.test.ts`); the exported file is remembered in memory only
(`lib/lastExport.ts`; `reset()` forgets it; never storage); a tap is
`cta_click` with a `cta_id` from `SHARE_ACTIONS`. "Check this CV" on the
Review step makes the PDF and hands it to the checker page
(`handToChecker`), which reads NOTHING until its own button is pressed and
says there what checking sends. **"Email me this CV" has no backend**: the
screen is behind `NEXT_PUBLIC_EMAIL_MY_CV` (off) and `emailCvToMe()` sends
nothing and says so. Building the route is a privacy decision (the server
has never received a CV file) with a policy change; do not add a route
that accepts a CV without the owner's yes.

`exportAsks.test.ts` and `fileName.test.ts` fail when a download path fires
the event itself or sets `a.download` itself.

JD Match has ONE download function, `downloadTailored(kind, origin,
application?)`: the preview's CV for "Download for this job" and the pack
card, a saved application's snapshot (with the current photo,
`withCurrentPhoto`) for "Your applications". A new download on that page is a
new `origin`, never a new function (`applications.test.ts` counts the
`downloadCV(` and `exportToDocx(` calls in the panel).

The post-download card shows one row per export, in this order (owner
decision 2026-11-21, and his yes on 2026-12-08 to put the rating ahead of
email): the next step (JD Match, cover letter), then the rating, then email,
then follow. The first export is never an ask. A row with nothing to ask
gives way to the next one (`resolveExportAsk`). With the application pack on (2026-12-07, owner's
request to make the pack link more visible) the next step is the pack, drawn
as a button (`featured` in `lib/exportNextSteps.ts`), and it takes every odd
export: next, rating, next, email, next, follow. No price, "free" or "Pro" on
it. The line above the row is separate (`sentenceForExport`): the paid
review on odd downloads (the exposure test depends on it), the tip link on an
even one at most once in 30 days and only in the builder, otherwise no line.

---

## Builder fields and wording (detail sweep, 2026-12-08)

- **The field filters in `lib/sanitize.ts` keep what people type on
  purpose.** They exist to keep emoji, markup and stray symbols out of a CV.
  Until 2026-12 they also removed brackets, `#`, `+`, `/` and the curly
  apostrophe with no message ("Staff Nurse (ICU)" lost its brackets, "C# /
  C++ Developer" became "C / C Developer"). A character joins a field's list
  with a line in `sanitize.test.ts`; a field never removes silently what the
  templates, the PDF and the Word file would print from an imported CV.
- **One name for one thing.** The Word export is "Word" in everything a
  person reads about it (never ".docx" or "DOCX"; those words stay for
  import, where the file type is the point). On the Review step, where the
  choice between the two files is made, one sentence says it is a plain,
  editable layout that does not follow the template, and the message after
  the download says it again; JD Match's Word button carries it as a tooltip. A score has one word: the Review card's label starts with the
  top-bar chip's (`scoreEngine.test.ts`). A score is also one NUMBER: every
  place it is drawn or read out uses the report's `total` directly, with no
  count-up (2026-12-13; the same test fails on one). The progress bar uses the page
  headings' step names (`StepBeads.tsx`; the tiny labels fall back to the
  name's first word where a segment is too narrow). The main button of every
  step is "Continue →"; `smoke:builder` clicks it by that name.
- **The Review step and the export dialog read one list**,
  `getMissingItems()`: the amber box names the missing detail under its
  step, never a whole section for one empty field.
- **Dates are free text and print as typed; one thing is said about them**
  (2026-12-10). An end that is certainly before its start ("Mar 2023" to
  "Jan 2021") gets one amber line under "End" on the Experience and
  Education steps: `endsBeforeStart()` in `lib/utils/dateOrder.ts`. It says
  so only when both dates can be read and no reading of them is in order: a
  year alone covers the whole year, and "Present", "soon" or "Summer 2019"
  are never compared. Nothing is blocked or corrected. The line is `Field`'s
  `notice` prop (amber, `aria-describedby`, no red border, no
  `aria-invalid`), and it follows the two values as they are typed, never
  blur (see `smoke:builder` below). A new format goes into
  `readMonthSpan()` with a line in `dateOrder.test.ts`.
- **Nothing on the Review step is drawn on top of something else**
  (2026-12-10). A template card's badge is a pill in a row of its own above
  the thumbnail (`TemplateTag`), never a ribbon across it: the ribbon lay
  over the corner where most templates print the photo. The description
  stops short of the preview button. After a download, the builder's
  confirmation is said inside the support card (`confirmation` on
  `DownloadSupportCard`), not in a toast: the toast landed on the Review
  step's buttons and template cards. The toast is kept for a backup (no
  card) and for a download that ends while a dialog is still open over the
  card (the full-page preview closes itself first).
  The card opens in the header stack, above the form, so the form used to
  drop by the card's height: the Download button just pressed moved 131px
  on a laptop and left the screen on a phone. `BuilderShell.tsx` ("The
  button just pressed stays where it is") notes which control asked for the
  export, and when the card opens it scrolls the form, and on a laptop the
  Review step's pinned left column, by what that control moved, before the
  paint; closing the card gives it back. If the control cannot be brought
  back exactly, nothing is scrolled. A download from the top bar or from a
  dialog has no control in the form, and the page drops as before. Anything
  new that opens above the form after a press inside it needs the same.
- **Small things are said one way** (2026-12-11). An example in an empty
  field starts with "e.g."; an empty list reads "Select…" (the label above it
  says what is being chosen); "required" and "optional" beside a label are
  one style (`Field`, and the photo card copies it); labels are in sentence
  case with no question mark; the add button of a list step ("Add language",
  "Add certification", "Add education", "Add project", "Add another role")
  sits under the list. A section that folds shows one sign, the chevron.
- **One control per `Field`, and a line decided on blur keeps its room**
  (2026-12-11). `Field` ties its label to a single child and centres
  `leftIcon` on its content, so a second child (a helper line, a second
  input) leaves the label tied to nothing and pulls the icon off the input:
  City / Emirate keeps its "Other city" input after the Field, not inside
  it. LinkedIn and Website are judged when the field is left (the address
  is tidied first), so their amber line is `notice` with `reserveNotice`:
  the line's room is always there. Without it the Continue button dropped
  24px during the click (the 2026-10 lost-click fault again, on the UAE
  Essentials step). The custom colour field in the Design panel follows the
  same idea: the line under it is always there and turns amber when what was
  typed is not a colour code; the text stays as typed instead of being
  swapped back without a word, and "#abc" is read as "#aabbcc".
- **Nothing is offered as "commonly asked for" on no basis** (2026-12-11).
  With no field known, `arrivalSuggestions()` reads the whole skill bank,
  and the bank's first entries are the sales and marketing tools: a driver
  was offered Salesforce, Google Ads and SEO. Without a field an entry is
  offered only when the person's CV shows it or the job they analysed asks
  for it; general strengths stay under "Also common", and the Skills step
  asks for the field there (`DomainChip evenWithoutHeadline`). A new list
  shown under a heading that claims a basis needs that basis.
- **A field that takes the keyboard is scrolled clear of the Continue
  bar** (2026-12-11, `BuilderShell.tsx`). Only for `:focus-visible` (every
  text field; a button or a list only from the keyboard), so a button
  pressed with the pointer never moves mid-click. The bar is found by
  `data-sticky-nav`, the Edit | Preview pill by `data-view-toggle`. JD Match
  has the same pill and no such rule yet.
- **The cookie banner never covers a control pinned to the bottom of the
  window** (2026-12-20, `lib/consentClearance.ts`). On a first visit the
  banner sat on the Continue bar and only "Con…" could be read.
  `ConsentClearance` (mounted beside the banner in `app/layout.tsx`)
  measures the banner and sets `--mmcv-consent-clear` on `<html>` while it
  shows; `.cv-nav-bar`, the Edit | Preview pill and the checker report's
  phone bar add it to their bottom padding or offset. The banner and the
  consent files are not touched (they are shared with the site). A new
  control pinned to the bottom of the window uses
  `var(--mmcv-consent-clear, 0px)` too, and goes into
  `consentClearance.test.ts`. A page whose last button can end at the
  bottom of the window pads its `<main>` by the same property (the four
  tool pages since 2026-12-21: on a first visit "Write my cover letter",
  "Write my message" and the checker's "Upload your CV" on a phone could
  not be scrolled clear of the banner). `npm run smoke:banner` is the browser check
  (the server needs `NEXT_PUBLIC_GTM_ID`, or there is no banner).
- **The Experience step (4A, built 2026-12-20, branch `experience-4a`; NOT
  released: it waits for the owner's word after the 28 Dec read).** Five
  rules, each from a fault on that step.
  *Continue* (`lib/utils/experienceRoles.ts`): the step has its own resolver,
  not `experienceSchema`. A card nobody typed in (`isUntouchedRole`) is never
  judged and comes off the list on Continue, with an Undo toast that writes
  to the store (the step is gone by then); when every card is untouched one
  stays. A role with something in it needs a job title, a company, a start
  date and one achievement.
  *Words*: every label on the role card comes from `ROLE_FIELD_LABELS` and
  every message starts with its label (`experienceRoles.test.ts` fails on a
  label typed by hand). A message for a thing must be drawn where the thing
  is: the achievements rule had no message at all until this.
  *Dates* (`components/forms/MonthYearField.tsx`): a month list and a year
  box with `inputMode="numeric"`. Stored and printed as before, one string
  ("Mar 2021" or "2021"); half a year is never stored; a date in words the
  list cannot hold is shown as text and never changed for the person. It is
  not inside `Field` (two controls). After `getValues()`, copy what you need
  before the first `setValue()`: it returns the form's own object ("Swap the
  dates" wrote the same date into both boxes).
  *A range is never printed backwards*: `formatDateRange` prints the earlier
  date first when `endsBeforeStart` is sure, for every template, the PDF and
  the Word file (`dateOrder.test.ts` fails on a renderer that joins two dates
  itself). The step says so and offers "Swap the dates"; nothing is blocked.
  *Nothing sits on Continue*: the Toaster lifts itself above
  `[data-sticky-nav]`, `[data-view-toggle]` and the cookie banner
  (`lib/toastPlacement.ts`), and `BuilderShell` checks the field that has the
  keyboard again when the window changes height (the on-screen keyboard
  arrives after the focus). One "Suggest bullets with AI" button, inside the
  role, with `AiDisclosure` beside it; Accept / Edit / Reject are words.
  Events: `builder_experience_action` (closed lists; needs a GTM trigger and
  tag at release). `npm run smoke:experience` is the browser check (phone,
  laptop and a phone window cut short for the keyboard).
- **The Continue bar is sticky on every step (Step 1 experiment 1A,
  released 2026-12-11; 1B released 2026-12-18, see the next item; 1C is NOT
  built).** `NavigationButtons` is the bar: `.cv-nav-bar` in `globals.css`,
  sticky at the bottom of the form's scroll view, with "Saved in this
  browser" under the buttons. It reaches the column's edges through
  `--ff-col-pad-l` / `--ff-col-pad-r`, set beside the form column's padding
  in `BuilderShell.tsx`: change the two together. A step's
  `NavigationButtons` must be a direct child of the step's tall container
  (the form), or the bar has nothing to stick in. Below 1280px the bar has a
  Preview button (`BuilderViewContext`), and the Edit | Preview pill is
  drawn only while the preview is up, as the way back; the form stays
  mounted under the preview, so nothing typed is lost. With Back, Skip,
  Preview and Continue on a phone, Preview is the eye alone and "Skip for
  now" reads "Skip" (its name read out is unchanged). On the Personal step:
  the photo controls are one row ("Add a photo") that opens on a tap and is
  open from the start when the CV has a photo; Headline, City / Emirate and
  Phone say "optional"; under an empty Headline there are example chips and
  "Not sure yet", and under a filled one a single line, "Tailoring tips for
  <field> — change" (`DomainChip variant="line"`), which follows the VALUE,
  never blur; the day's tip comes after the bar. 1A changed no validation
  rule, event or parameter (1B did, below). The chips are examples to edit:
  a new one is a job title, never a claim about the person.
- **The first screen offers three ways to start, the bar counts four
  parts, and the score waits for four basics (guided start, built
  2026-12-21, branch `guided-start`; NOT released: it waits for the owner's
  word after the 28 Dec read; `docs/guided-start-2026-12.md`).** Three
  rules, each with a test.
  *Cards.* Someone whose CV is still empty gets "Import my CV", "Describe
  yourself" (only where that switch is on) and "Fill by hand" as cards
  (`StartCards`, words in `lib/startPaths.ts`); everyone else keeps the two
  quiet rows. Import is first and drawn stronger and that is the whole
  nudge: the cards are one size, none can be disabled, and the form is
  under them the whole time, so nobody has to pick one to type. Whether the
  cards show is decided ONCE, when the saved CV has been read
  (`startDecision`), never from the values: cards that vanished at the
  first letter would pull every field up under the person's hands. The
  times on the cards are our own estimates and say "About"; replace them
  when there is a measured figure. A new card goes into `START_PATHS` and
  `startPaths.test.ts` (which bans words that talk a choice down or hurry
  it).
  *Parts.* `lib/builderPhases.ts` groups the ten steps into four parts. The
  bar prints "Part 1 of 4" and the part's name and draws four groups; the
  ten steps are still ten buttons with one tab stop and arrow keys across
  the groups. Nothing prints a count of ten any more (`formatStepCounter`
  is unused). A new step goes into a part in the same change
  (`builderPhases.test.ts` fails otherwise).
  *Score.* `scoreReadiness()` (`lib/scoreReadiness.ts`) says whether the
  score's NUMBER is drawn: first and last name, an email or a phone, one
  job or one qualification, three skills; or at once for someone who
  arrived with a score (an import or a checker report: `scoreBaseline`).
  Until then the chip reads "CV basics: 2 of 4" and its panel and the
  Review step show the list (`ScoreBasics`). The rubric is not touched and
  the score is still computed; when the number is shown it is the report's
  `total`, as before. A new place that prints the score reads
  `useSharedScoreReadiness()` first.
  *Wording.* Since 1B nothing on the first screen stops Continue, so the
  name and email labels say "needed on your CV" (`Field`'s `needed`), not
  "required", and carry no `aria-required`. `personalSchema` and every
  rule are unchanged. Analytics: four new words on `builder_step1_action`
  (`start_shown`, `hand_clicked`, `headline_chip`, `headline_later`), never
  which chip or what it says. `npm run smoke:start` is the browser check
  (desktop and 390px, keyboard, the accessibility tree, axe; build with
  `NEXT_PUBLIC_DESCRIBE_CV=1`).
- **Nothing on the first screen stops Continue (Step 1 experiment 1B,
  2026-12-18, owner + Muse brief after the 18 Dec read: 13.2% of Continue
  presses hit an error and the email was in 45 of 50).** The Personal step's
  form has no resolver and is `noValidate`; Continue and "Skip for now" both
  go on (`leaveStep`). No field there is ever red: blur feedback is
  `softState()` (the green tick or nothing), and a half-typed email gets an
  amber `notice` with `reserveNotice`, judged when the field is left.
  `StillToAdd` above the buttons lists first name, last name and email; it
  follows the VALUES and is always drawn, so the buttons never move. The
  leave toast, the Review step's list and `getMissingItems()` are
  unchanged. **The email is asked about where it matters, once**
  (`lib/emailPrompt.ts`): a builder download of a CV with no email opens
  `ExportGateDialog` with one field, the reason ("Recruiters use it to
  contact you. It is saved in this browser…") and "Download anyway"; the
  mark `mmcv_email_prompt` (a "1", never an address; cleared by `reset()`)
  means the browser has been asked, and after that an empty email neither
  asks nor opens the dialog by itself. A malformed email is still listed
  (it would be printed). The download is never held back: no button in that
  dialog may ever be disabled (`emailPrompt.test.ts`). JD Match's download
  has no question (its dialog lists a missing email, as before). The
  guardrail is `email_present` (`yes` / `no`) on `cv_export`, sent by
  `recordCvExport()` for both download paths. Events ride on
  `builder_step1_action` (`skip_clicked`, `missing_shown`,
  `email_prompt_shown` / `_accepted` / `_skipped`); `error_shown` is no
  longer sent. The labels said "required" until the guided start (below;
  held) and `personalSchema` still
  requires the three fields for anything else that reads it: rewording the
  screen is 1C, not built.
- **Seniority layer (built 2026-12-20, branch `seniority-layer`, NOT
  released; `docs/seniority-layer-2026-12.md`).** Five rules.
  *AI text.* A suggestion can always be accepted. Each `{{number}}` is a
  "How many?" box (`NumberFills`); `resolvePlaceholders()` puts the person's
  figure in or, for an empty box, takes the number phrase out. Nothing with
  a placeholder is ever inserted and the AI never supplies a figure; a new
  sentence shape that comes out clumsy gets a rule and a line in
  `resolvePlaceholders.test.ts` (which also checks that removing a number
  never adds a word). The cover letter and the LinkedIn message still hold
  back a copy until their numbers are filled. `PLACEHOLDER_RE` is global:
  never call `matchAll` on it directly (it remembers its position).
  *Career stage.* `lib/seniority.ts` is the one place that says what the
  stage changes: headline chips, Summary advice, suggested templates,
  length advice. The person's choice is `settings.seniority`; with none it
  is READ from the headline (`readSeniority`) and never written, because an
  automatic write ends an import's Undo. It is not an analytics value, no
  AI route gets it, and it changes no score and nothing printed.
  *Board & Advisory.* `cv.board` (optional). All 30 renderers draw it
  through `titledBlocks(data.board, projects)` (`lib/utils/board.ts`): the
  template's own Projects block, under a second heading. A new renderer
  maps over `titledBlocks`, never over `projects` alone; `smoke:pdf`
  renders `<id>-board.pdf` for every template and fails when the section is
  missing from the text.
  *Print switches.* Date of birth and nationality print only while their
  switch is on. Off MOVES the text to `dateOfBirthHeld` / `nationalityHeld`
  (`lib/utils/printChoice.ts`), out of the field the templates read, so no
  renderer has to know; nothing may read the held fields except that file
  and the UAE Essentials form (`seniorityLayer.test.ts`). A value the CV
  already prints stays on; a newly typed one starts off; an uploaded photo
  no longer switches itself on.
  *Analytics.* `builder_layer_action` with a word from `LAYER_ACTIONS`,
  never the stage, a value or an organisation. `npm run smoke:seniority` is
  the browser check (three made-up people, laptop and 390px).
- **The Design panel says so when a control changes little**
  (2026-12-11). `accentNote()` in `capabilities.ts` is the sentence under
  the colour swatches for a template that, with Highlights off, draws one
  small thing in the colour (ATS Clean: the line under the header).
  `capabilities.test.ts` fails when that template starts using the colour
  elsewhere without the sentence changing.
- **The Education step follows the Experience step's rules (2026-12-20, held, branch
  `education-4a`; `docs/education-parity-2026-12.md`).**
  `lib/utils/educationEntries.ts` is its `experienceRoles.ts`: an untouched
  card is never judged and leaves with an Undo, a started entry needs a
  qualification, a school and a start date (unchanged), and the labels and
  messages come from one list. Dates are `MonthYearField` (a year alone is
  still a whole date). The city (`education[].location`, optional, free
  text with suggestions) prints after the school through `schoolLine()` in
  `lib/utils/education.ts`: no renderer reads `edu.school` directly, and
  `educationEntries.test.ts` fails on one that does. `npm run
  smoke:education` is the browser check.

---

## The checker report and the fix queue (checker 3A, built 2026-12-18)

**Not released.** Branch `checker-3a`, draft PR. The owner approves the
merge after the 28 Dec read of Step 1 experiment 1B: more checker → builder
traffic before then would change who reaches Step 1 and spoil that read.
The two new event names are in no GTM trigger yet, on purpose.

- **One layer between the score engine and every sentence the report shows:
  `lib/resumeChecker/checks.ts`.** `buildChecks()` groups the engine's 44
  sub-signals into 23 checks, each signal in exactly one check, so a
  weakness is named once (action verbs, figures, thin content and skills
  were each listed two to five times before). The points add up to the
  engine's total: this layer changes no score, and `SCORING_RUBRIC_VERSION`
  did not move. A check that has nothing to read until another is fixed
  (bullets with no experience) is `waiting`, and its points are credited to
  the fix that unlocks it. `checks.test.ts` fails when an engine signal is
  in no check or in two, and when a check's evidence states a number or a
  year that was not counted from the CV or is not a threshold of the rubric.
  Evidence never repeats what the person typed.
- **Every check is shown, pass or fail, with what was found.** The counts
  beside the score ("9 to fix", "14 pass") are counts of the rows on the
  page; `smoke:queue` compares them.
- **Gulf blockers are a group of their own, first in the report and first
  in the queue**: visa status, notice period, nationality, each with a
  plain reason (`GULF_WHY`). Nationality is a check with NO points (adding
  points is a rubric change, which was out of scope). Links and the driving
  licence stay marked optional and go last.
- **The fix queue** (`buildFixQueue()`): open checks in order, Gulf blockers
  first, then by points. A card says about how many points it is worth and
  the score after it; the figures come from the rubric's points and are
  always "about". On the report a card (and each of the top three fixes in
  the score card) is a button: it carries the check's id to the builder in
  sessionStorage (`makemycv:fixStart`), never in the address. In the builder
  the queue is `components/builder/FixQueuePanel.tsx`, drawn only after a
  report's CV was imported in that tab: "Fix 2 of 7", "Take me to it" (the
  step, the folded card opened, the keyboard in the field, through
  `requestFieldFocus()` and `hooks/useFixFocusRequest.ts`), "Done" (reads
  the score again from the store; a check that reads the same says "Not
  there yet" and stays), "Skip", and a history of before → after scores.
  State is `lib/fixQueueState.ts` (`makemycv:fixQueue`, sessionStorage,
  shape and rubric version in the payload; both keys are in
  `CV_SESSION_KEYS`). The queue is built from the BUILDER's score after the
  import, so its numbers are the top-bar chip's numbers.
- **The builder is one screen tall under the queue.** `BuilderClient.tsx`
  is a column of the report banner, the queue and the builder, and passes
  the room that is left as `--builder-h`; `BuilderShell` uses it in place
  of `100dvh`. Anything new drawn above the builder goes in that column, or
  the page scrolls as a whole and the Continue bar leaves the screen.
- **One of each.** Summary length is `SUMMARY_WORDS` / `SUMMARY_GUIDANCE`
  in `lib/summaryGuidance.ts` (40–120 words) for the engine's sentences,
  the Summary step's counter and its amber line. The word count is the
  engine's `cvWordCount()` and is stated as "about N words"; the report's
  text preview no longer prints the file's own count beside it. A grade has
  one label on both surfaces (`GRADE_CHIP_LABELS`; `ScoreRing` had its own
  words). The sample report on the checker's landing reads
  `lib/resumeChecker/sample.ts`, and the site's hero shows the same score
  and word. The site's "check my CV" buttons link to
  `/resume-checker#resume-checker-dropzone`, the upload box.
- **Events**: `fix_queue_viewed { surface, changes }` and
  `fix_queue_action { action, fix_type, surface }`, closed lists only
  (`docs/analytics-events.md`). `analyticsEvents.test.ts` reads the three
  components that send them and fails on any other argument.
- **To check it in a browser**: `npx tsc -p tsconfig.test.json`,
  `node scripts/mock-report-store.mjs` (a stand-in for the report store on
  :4547 holding the five made-up CVs of `lib/resumeChecker/corpus.ts`),
  `npm run build`, `next start -p 3241` with `.env.smoke.local` (the
  `app-wt-checker-3a` launch entry; never the real `.env.local`), then
  `SMOKE_BASE=http://localhost:3241 npm run smoke:queue`. It runs a phone
  and a laptop size and blocks every analytics host.
- **Not built** (each needs its own brief; AI-guided fixing, 3B, is the next section): sharing
  or a report PDF (3C), a true word count and any other rubric change. A
  CV of weak bullets still scores 67 and reads "Strong": that is the
  rubric, not this layer.

---

## AI rewrites in the fix queue (checker 3B, built 2026-12-20)

**Not released.** Branch `checker-3b`, stacked on `checker-3a`, draft PR;
the owner approves the merge after the 28 Dec read, after 3A. Details, the
cost table and the release list are in `docs/checker-3b-2026-12.md`.

- **The fifth feature that sends CV text to a server, behind
  `NEXT_PUBLIC_AI_FIXES` (off everywhere; `lib/config/aiFixes.ts`).** Off,
  the queue shows no "Rewrite with AI" and `/api/fix-rewrite` answers 404.
  One press sends ONE bullet with the job title of its role, or the summary
  with the headline, job titles with years and up to 12 skill names
  (`lib/fixRewrite/shared.ts` is the one place that decides; never the name,
  contact details or employers). Nothing is sent before the consent press
  (`FIX_DISCLOSURE`, mark `mmcv_ai_fix_consent`). Do not switch it on before
  the owner's yes and the policy on www naming it. Places that change
  together: `bulletRequest()` / `summaryRequest()`, `FIX_DISCLOSURE`, the
  "AI features" paragraph of the policy on www, and this note.
- **The model proposes, `lib/fixRewrite/reply.ts` decides.** A rewrite with
  a figure, tool, licence, name, month or stronger claim that was not sent,
  or with nothing but a cosmetic change, is dropped, never repaired: 422
  `nothing_to_rewrite`, shown in plain ink. A figure the model cannot know is
  `{{number}}` (figures finding: at most two; summary: one), drawn as a "How
  many?" box. **Accept is never blocked**: left empty, the blank is dropped
  (`resolvePlaceholders`, shared with the seniority layer, PR #94; the three
  files under `lib/ai/` and `components/ai/` and the `.ff-number-fill` CSS
  are byte-identical copies of that branch's so the two merge cleanly).
- **Accept replaces, Undo restores exactly.** A write to the store from
  outside a form is followed by `announceWrite()` (`lib/externalWrite.ts`);
  the Experience and Summary steps listen and reload, or the next keystroke
  writes the old line back. Undo puts back the exact text and only while the
  line still reads as accepted. Anything new that writes a bullet or the
  summary from outside its form needs the same call.
- **Room for a reply is `FIX_MAX_TOKENS` (1,500 / 3,000).** The model's
  thinking counts against it: at 600 every summary of the first real run
  came back cut off. A mocked route proves the page, not the model: run
  `node scripts/fix-rewrite-eval.mjs --key-file=<env file>` after any change
  to the prompt, the limits or the checks (about USD 0.004 a run).
- **Not behind the switch (they send nothing new):** the report's job panel
  (`ReportJobTarget.tsx`: job-title words and the ad's heatmap; only the ad
  goes to `/api/jd-match`; no percentage is ever promised),
  `withoutLocations()` in `useJdMatch` (a place is never a skill, on JD
  Match too), the ad carried to JD Match in sessionStorage
  (`makemycv:jdCarry`, in `CV_SESSION_KEYS`), "Not mine"
  (`lib/jdMatch/declined.ts`, `mmcv_declined_terms`, cleared by `reset()`: a
  declined term still counts as a gap and is never offered again, in the
  coach, the chips, the ad view, the pack's list and the gaps sent to the
  tailoring prompt), and the exact Undo after "Accept all" with the CV score
  either side.
- **Events**: `fix_rewrite_action { action, fix_type }` (closed lists, not in
  GTM) and `ai_helper_used` with `helper=fix_rewrite`. The cost log label is
  `fix_rewrite`; a new environment needs
  `supabase/migrations/20261220_ai_usage_fix_rewrite.sql`.
- **To check it in a browser**: `npx tsc -p tsconfig.test.json`,
  `node scripts/mock-report-store.mjs`, `NEXT_PUBLIC_AI_FIXES=1 npm run
  build`, `next start` with `KV_REST_API_URL=http://localhost:4547` and
  `KV_REST_API_TOKEN=smoke` (never the real `.env.local`),
  `npm run smoke:fix-rewrite`; then a build without the switch and
  `SMOKE_FIXES=off npm run smoke:fix-rewrite`.

- **Experience 4B (built 2026-12-20, held; `docs/experience-4b-2026-12.md`).**
  Branch `experience-4b` on `base-3b-4a` (the merge of 3B and 4A). Under each
  bullet of the Experience step, `BulletCoach` draws one plain tip
  (`bulletNudge()` in `lib/bulletCoach.ts`): it follows the VALUE, never
  blur, never marks the box as an error and never blocks. "Improve this
  bullet" is the 3B rewrite of that bullet (same route, guards, consent and
  switch); it writes through the form's `setValue`, so no `announceWrite()`
  is needed there. Number chips add a phrase with the person's OWN number
  (`withNumber()`; nothing without one, and no phrase may hold a figure).
  The first job shows up to three examples from the idea bank, and
  `starterExamples()` drops any that holds a digit: an example leaves a
  blank, never a figure. `npm run smoke:bullet-coach` is the browser check.
- **JD Match states no uplift (Part A, same branch).** The coach's chip
  beside a gap names the kind of requirement; until 2026-12-20 it read
  "+13%". `bulletCoach.test.ts` fails on a "+N%" or a word like "boost" in
  any file of `components/jdmatch/` or the report's job panel.

---

## Fonts and print

- `app/fonts/app.ts` loads the faces; `app/globals.css` maps them onto
  `--cv-font-body` / `--cv-font-display` / `--cv-font-serif`.
- `lib/templates/theme.ts` consumes **only** `--cv-font-*`, never the raw
  `--font-*` variables. This decoupling is load-bearing: restyling the app
  chrome must never silently restyle the CV documents themselves.
- Every rendered template root carries `.cv-print`, which remaps generic
  typography inside a CV. Check `.cv-print` and its print-media block in
  `globals.css` when changing global type rules.
- **Arabic (2026-10-31, `docs/arabic-pdf.md`).** The PDF cannot use a font
  stack and cannot take raw Arabic letters: `components/pdf/CVDocument.tsx`
  imports `Text` / `Link` from `components/pdf/ArabicText.tsx`, which shapes
  any Arabic-bearing run into presentation forms (`lib/pdf/arabicText.ts`)
  and sets it in Vazirmatn as ONE run. Never import react-pdf's `Text` into a
  layout directly, never put `fontFamily` arrays in a style, and call
  `warmPdfFonts()` after registering fonts in any new Node renderer. The
  preview gets the same face through the `'Vazirmatn CV'` @font-face
  (`unicode-range`-limited) that sits first in the `--cv-font-*` stacks.
  Details that share one line of text in the preview (Harvard's contact
  line) are each `unicode-bidi: isolate`: in one run, a phone number after
  an Arabic place name read backwards (2026-12-11).

---

## Truthfulness rules for suggestion features

These are product invariants, repeatedly re-derived; do not relax them casually.

- **Detect, never assert.** Only tell a user "you already show this" when the
  term genuinely appears in text they wrote.
- **A false "you already prove this" is the costliest error** — worse than a
  false miss, because it asserts evidence that is not there.
- Copy describes **the document, never the person**: "this word doesn't appear
  anywhere else in your CV", never "you haven't shown this".
- Rewrites edit an **existing** bullet; they never append one (appending
  fabricates an achievement). See the replace-only rule in
  `lib/jdMatch/applyFix.ts`.
- **A tailored rewrite never claims more than the candidate's own words, and
  never changes nothing** (`lib/tailor/guards.ts`, 2026-12-07). Two checks sit
  beside the figure, tool and licence checks, and `lib/tailor/reply.ts` drops
  what fails them. `strongerClaims()`: a rewrite may not use a word that puts
  the person in charge ("manage", "lead", "oversee"), claims a result
  ("improved", "reduced") or a level ("senior", "expert") unless the text it
  rewrites already has a word of that kind; for the summary the whole excerpt
  is the source. `isCosmeticRewrite()`: the same sentence with a different
  tense, a dropped "the" or "helped" swapped for "supported" is not offered.
  Both were seen on production on 5 and 6 Dec ("Responsible for accounts
  payable" came back as "Manage accounts payable"). The word lists are short
  on purpose: a new word is added there with a test, and the prompt in
  `lib/tailor/prompt.ts` says the same thing so the model does not spend its
  changes on rewrites that will be thrown away. What the checks cannot see is
  a change of meaning that uses none of those words.
- **A draft made from a description holds only what the person typed**
  (`lib/describe/reply.ts`, `lib/describe/guards.ts`, 2026-12-08). The model
  sorts; the code decides what is kept. Every name (employer, job title,
  school, degree, skill, language, place, visa status, date) must be made of
  the person's own words, spelling and capitals aside. Every bullet and the
  summary pass the tailoring checks (no new figure, tool, licence or stronger
  claim), carry no capitalised name the person did not type and are mostly
  their own words. A language level is kept only when stated beside that
  language, a driving licence only when one is mentioned. "Current job" is
  kept only for the job the text ties it to (`currentRoles()`): with two
  jobs in the draft, "now" or "since" has to stand in the same sentence, or
  the same part of it, as a word only that job has. A nationality is kept
  only when the person says it about themselves, with the cue beside it
  ("12th pass from India" is not one, nor is "Indian National Bank"). A
  missed "current" or nationality is the cheap error: the person ticks a
  box. A course the person says they did not finish (`unfinishedStudies()`)
  is left out unless its own name says so in their words ("12th fail"): the
  CV has no "not completed" field and a degree in the list reads as held.
  What a full list cuts off (more jobs, bullets or skills than a draft
  holds) is counted apart, as `cut`, and the review says so in its own
  sentence: nothing was wrong with those. What fails is dropped,
  never repaired, and the review screen says how many items were left out.
  What the checks cannot see: a fact moved from one job to another, and a
  change of meaning made of the person's own words. That is why the draft
  goes through the import review screen and is never written to the CV
  directly.
- **What a description held and the draft does not is shown, never
  dropped in silence (Describe addendum, built 2026-12-20, branch
  `describe-addendum`, NOT released; `docs/describe-addendum-2026-12.md`).**
  `withLeftovers()` (`lib/describe/leftovers.ts`) runs in the browser after
  the draft comes back: a full date beside a birth cue goes into the date
  of birth field, which the review shows with its Remove button, as for a
  file; a birth year alone or an age is said to be not imported; typed
  sentences with fewer than half their content words in the draft are
  listed under "We couldn't place this". A date without a birth cue is
  never a date of birth. Nothing more is sent than before. Same change:
  a degree needs ONE year, in either box (`cvRequirements.ts`,
  `educationSchema` and the step's hint say the same), and a required
  section that holds content is "needs attention", never "not started"
  (`sectionHasContent()`). `npm run smoke:describe-leftovers` is the
  browser check (390px, mocked route).
- The AI rewrite endpoint is **refuse-capable** — an empty result is an honest
  decline and must surface as one, not as an error or a silent no-op.
  `/api/ai-improve` reads each reply with `readImproveReply()`
  (`lib/ai/improveReply.ts`): results, **declined** (a refusal or an empty
  list — not asked again) or **unusable** (cut off, not JSON — asked once
  more, inside the same 25 s and charged to the spend guard). Nothing usable
  is a 422 `nothing_to_suggest`, which `useAIImprove` — like an empty 200 —
  turns into `NOTHING_TO_SUGGEST`; screens show it in plain ink with a retry,
  never in red.
- **Never rank or reshape suggestions silently.** If output is being reordered
  by something invisible (a JD target, an inferred domain), say so in the UI and
  give a one-tap way off. Advice whose basis is hidden cannot be evaluated.
- Credentials (DHA/DOH/MOHAP, RERA/DLD broker card, NEBOSH, PMP) get a
  confirmation guard before being added — UAE application forms ask about them
  as knockout questions and a wrong claim is checkable against a register.
  Government *systems* a user merely operates (Ejari, Tasheel, Amer) are not
  guarded. **Every path that adds to the CV asks first**, whatever the source:
  `isCredentialTerm()` in `lib/data/domainSkills.ts` is the test (the Skills
  step's chips and paste, AI skill suggestions, and JD Match through
  `lib/jdMatch/credentialGuard.ts`). Until 2026-11 only the Skills step asked;
  a new add path without the check repeats that bug.
- **Sample CVs name no real organisation, and a tip cites a page or
  nothing (built 2026-12-21, branch `fictional-samples`, NOT released;
  `docs/fictional-samples-2026-12.md`).** A real company beside invented
  figures is a claim about that company. Every employer, client and school
  in `lib/data/preview-profiles.ts` comes from the map in
  `lib/data/sampleNames.ts`, each searched for before use, in Arabic and
  Urdu script too; `sampleNames.test.ts` fails on a real name. A new sample
  name is searched first ("NoorRide", used on www until then, turned out to
  be a real Dubai cab app). Certificates keep their real names and issuers.
  In `lib/data/tips.ts` a citation is a label and an https address from
  `TIP_SOURCES`, printed as a link; a tip without one is advice in our own
  voice and states no measured fact about recruiters or software
  (`tips.test.ts`). Never "from our review of listings": nothing published
  stands behind it. Before adding a source, open the page and check it says
  what the tip says.
- **A date is never more exact than the person wrote it** (2026-12-20).
  The checker's parse prompt asked for `YYYY-01` when a CV gave only a
  year, and every such CV gained a January. The prompt now asks for the
  year alone, and `keepStatedPrecision()` in
  `lib/resumeChecker/datePrecision.ts` takes a returned `YYYY-01` back to
  `YYYY` unless the CV's text states January for that year. Describe drops
  a date that is not the person's own words; the browser import reads
  dates from the text. A new prompt that returns dates says "copy as
  written" and gets the same kind of check.
- **Ready-made text leaves a blank, never a figure**: `__` and `[your …]` in
  `lib/data/ideaSuggestions.ts` and `summaryStarters.ts`. `countUnfilled()` in
  `lib/ai/placeholders.ts` has to recognise whatever blank a new line uses
  (`lib/ai/blanks.test.ts` runs against the real banks), because the export
  dialog's "blanks still to fill" list is built from it. `PLACEHOLDER_RE` is
  the AI contract (what a route may emit, what blocks an insert) — do not
  widen it to cover blanks.

---

## Checks before shipping

```bash
npm run dev       # next dev on :3000 (also .claude/launch.json)
npx tsc --noEmit  # fast typecheck; first CI step
npm test          # aggregate runner; discovers every test:* script
npm run test:unit # tsc -p tsconfig.test.json + node --test
npm run test:parser
npm run test:phantom-roles
npm run smoke:pdf
npm run smoke:builder  # drives the real builder against `next start` (see scripts/builder-smoke.mjs)
                       # SMOKE_PACK=on when the build has the application pack on (production; the monitor sets it)
npm run smoke:queue    # report + fix queue, phone and laptop (see "The checker report and the fix queue")
npm run smoke:experience  # the Experience step: phone, laptop, keyboard up (4A)
npm run lint      # --max-warnings=10
npm run build
```

- **Unit tests** are `lib/**/*.test.ts`, compiled together by
  `tsconfig.test.json` (`rootDir: lib`) into `.test-build/`. To run one file:
  `npx tsc -p tsconfig.test.json && node --test .test-build/skills/paste.test.js`
  (note: no `lib/` in the output path). `lib/` must not import `components/`
  or `.tsx`, or this config breaks.
- **A new suite is just a `test:*` script** in `package.json`;
  `scripts/run-all-tests.mjs` picks it up automatically.
- **Feature switches for the feedback surfaces**: `NEXT_PUBLIC_FEEDBACK=1` shows
  the rating strip, `NEXT_PUBLIC_EMAIL_SIGNUP=1` the email field; the routes
  answer 503 without `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` (and
  `RESEND_API_KEY` for email). Locally they stay off; the end-to-end check
  uses a mock PostgREST/Resend (`_cowork/audit-2026-10/scripts/mock-backend.mjs`).
  Every analytics event name also needs a trigger + tag published in GTM.
- **The rating ask (2026-12-08)** is faces, then chips, then an optional
  line (`components/feedback/RatingStrip.tsx`, `RatingFace.tsx`). The face is
  the rating and is saved by the tap (`POST /api/rating`, 1 to 5 as before, so
  the average on www carries on). Reasons are saved by `PATCH` a moment after
  the last tap and when the card closes or the tab is hidden; they do not
  spend the one-time token, the typed line does. `ratings.tags` comes from
  `supabase/migrations/20261208_rating_tags.sql`: **a new environment needs
  it before this code**, though `/api/ratings/summary` reads the scores again
  without the column rather than lose the home page's count. Chips differ by
  screen (`chipsFor`); adding one is a new id in `RATING_TAGS` (never reuse an
  id for another meaning: the stored ids are the history). Events:
  `rating_view { surface }` (the question came into view, once per tab and
  screen), `rating_submit { stars, surface }`, `rating_reasons { surface,
  stars, changes }` (on Done; `changes` is how many reasons), `rating_quote
  { surface, consent }`. All four are on the `CE - feedback & engagement
  events` trigger since GTM version 13 (2026-12-08), which also added
  `DLV - changes` to that tag: no tag sent `changes` before, so the pack's
  `changes` counts still do not reach GA4. Released to production the same
  day (PR #65, with site PR #56). To check it in a browser: start
  `mock-feedback-backend` (the parent folder's `.claude/launch.json`; a
  stand-in for PostgREST on :4545), build with `NEXT_PUBLIC_FEEDBACK=1`, and
  run `next start` with an env file whose `SUPABASE_URL` is the mock (**never**
  the real `.env.local`); without KV the limiter allows 3 requests an hour
  per caller, so restart the app between ratings.
- **"Did MakeMyCV help?" (2026-12-23)**: one card after something useful happened
  (`components/feedback/FeedbackCard.tsx`: under the download buttons once a file was made, the
  end of the checker report, the JD Match result, the letter and the message, and the dashboard
  from three saved applications) and one line of text on `/pro`; the footer, /about and /pro on
  www have the same line. "Email your experience" is a `mailto:` with four questions; there is
  no form, route or table. Rules (`lib/feedback/ask.test.ts` and `smoke:feedback`): everybody is asked alike
  (a card is given no score, rating or application status: asking only happy people for a public
  review is not honest); nothing is offered for a review; never on `/credits`, in a dialog,
  beside an error or before the value; one card on a page, and a quiet time kept in this browser
  only (`mmcv_feedback_ask`, a state and a time: 7 days after seen, 60 after a dismiss, 180
  after a press; it describes the browser, so `reset()` leaves it). "Leave a review" is drawn
  only when `NEXT_PUBLIC_REVIEW_URL` holds an https address (both Vercel projects, redeploy).
  `ask.ts`, `FeedbackLine.tsx` and `FeedbackSeen.tsx` are byte-identical copies of the site's:
  edit both. It is not in the strip after a download, which has a height limit on a phone
  (`smoke:share`) and its own one-row rotation. A new place hides it while an error of its own
  screen is up. **No pop-up opens on a checker report** (owner, 23 Dec 2026: the tip dialog was
  removed): its end is the review line, the faces with the email field, then this card, all
  part of the page. `npm run smoke:feedback` is the browser check.
- **Job Hunt Pass interest question (2026-12-05)**: `NEXT_PUBLIC_PASS_INTEREST=1` shows
  two questions under the JD Match results (`components/jdmatch/PassInterestPrompt.tsx`,
  `lib/passInterest.ts`). It measures interest in an idea that is not built: it must keep
  saying "not on sale" and must never gain a link, a form or a network call
  (`passInterest.test.ts` checks). Its events are `pass_interest_view` and
  `pass_interest_click`. **It is not rendered where the application pack is on**
  (since 2026-12-06): the pack saves a CV per job, so "not built yet" would be untrue.
  `passInterest.test.ts` fails if the panel shows the two together.
- **Application pack (2026-12-05)**: `NEXT_PUBLIC_APPLICATION_PACK=1` shows "Prepare my
  application for this job" on JD Match after a match (`components/jdmatch/ApplicationPack.tsx`)
  and opens `/api/tailor`; off, the card is not rendered and the route answers 404. It is the
  third feature that sends CV text to a server and the widest: `lib/tailor/payload.ts` decides
  what goes (headline, summary, every role with its bullets, skills, certifications, visa
  status, availability — no name, contact details or photo), `lib/tailor/disclosure.ts` is the
  sentence above the button, and `disclosure.test.ts` fails when the two drift apart.
  **Do not switch it on before the privacy policy on www names it and the owner has said
  yes**; widening the excerpt means payload, disclosure, policy and this note together. The
  route runs on `TAILOR_MODEL` (Sonnet, 8 spend units a call), not `CLAUDE_MODEL`. A plan is
  never applied: `lib/tailor/staged.ts` turns it into staged changes in JD Match's own pending
  list (before / after and Keep / Skip per change; nothing saved until "Accept all"), and the
  "ad also asks for" list is ticked by the user through the page's own add path, licence guard
  included. Events: `pack_started`, `pack_plan_shown { changes }`, `pack_accepted { changes }`,
  `pack_nothing_to_change`. To check it in a browser: build with the flag, `npx next start -p
  3220`, `npm run smoke:pack`; then a flag-off build and `SMOKE_PACK=off npm run smoke:pack`.
- **Saved applications (2026-12-06)**: part of the application pack, so the same switch
  (`NEXT_PUBLIC_APPLICATION_PACK=1`) shows them and there is no flag of their own. Accepting a
  plan saves the tailored CV, the ad and a title on the device (`lib/applications.ts`, key
  `makemycv:applications`); the pack card says "Saved to your applications on this device." and
  `/jd-match` lists them under "Your applications" (`components/jdmatch/SavedApplications.tsx`),
  also before any match. The list sits below the result block, so the card links down to it
  ("See your applications", by `APPLICATIONS_HEADING_ID`; counted as `cta_click` with
  `cta_id=pack_applications`). Nothing leaves the browser. Downloads go through the page's own
  `downloadTailored`. Events: `application_saved`, `application_download { format }`,
  `application_deleted`.
- **Pack price question (2026-12-06)**: `NEXT_PUBLIC_PACK_PRICE_TEST=1` (off by default; it does
  nothing unless the application pack is on too). An interest test: a browser that has already
  been shown one plan is asked once, IN PLACE of the pack's offer, which bundle it would choose,
  and the offer comes back after any answer (`components/jdmatch/PackPricePrompt.tsx`,
  `hooks/usePackPrice.ts`, `lib/packPrice.ts`). Nothing is sold and nothing is blocked. **The two
  prices live in `lib/config/packPricing.ts` and nowhere else**: a price change is an edit to
  that file. The plan count (`mmcv_pack_count`) is written whenever the pack is on and read only
  when the question is; the answer is `mmcv_pack_price`. It must keep saying "not on sale" and
  must never gain a link, a form, a field or a network call (`packPrice.test.ts` checks, and
  fails on a figure typed into the component). **Do not switch it on before the owner has said
  yes to the two prices.** Events: `pack_price_view`, `pack_price_choice { outcome }` (`three` |
  `ten` | `none`). To check it in a browser: build with both flags, `npx next start -p 3220`,
  `SMOKE_PRICE=on npm run smoke:pack`.
- **Pro accounts (2026-12-07)**: `NEXT_PUBLIC_PRO_ACCOUNTS=1` (set in Vercel for production
  and preview since 2026-12-07; off anywhere it is not set; it does nothing unless the
  application pack is on too; `lib/config/proAccounts.ts`). On, "Your applications"
  on `/jd-match` gains a sign-in line (`components/account/AccountEntry.tsx`): email, a 6-digit
  code by Resend, no password, sign-in is sign-up. Signed in, saved applications live in the
  account (latest 30) and show on any device, also on one with no CV in the builder. Off, no
  sign-in line is drawn and every `/api/account/*` route answers 404 before doing anything.
  Server side: `lib/server/account.ts` is the whole of the logic as `makeAccounts(db, now)`,
  with the database passed in, so the unit tests and the browser check run it against
  `lib/server/accountTestDb.ts`; `lib/server/accountHttp.ts` holds the cookie
  (`mmcv_session`: HttpOnly, Secure, SameSite=Lax, 90 days), `sameOrigin()` (every changing
  request must come from this app's own pages; SameSite alone would let www through) and the
  rate limits (code: by IP and by email hash; verify: by IP; writes: by user). A code lasts 10
  minutes, 5 tries, one use; a new code ends the old one (two requests at the same instant can
  each leave a code: `verifyCode` then accepts either, the tries are shared, and one statement
  takes every live code at once, so the first one used ends both even when two are typed at
  the same instant). There is no scheduled job:
  `issueCode` sweeps codes that ran out more than a day ago and `signIn` sweeps accounts unused
  for 24 months. Tables:
  `supabase/migrations/20261207_pro_accounts.sql` (five `pro_*` tables, RLS on, no policies).
  **Switched on 2026-12-07**, after the three things it needed: the migration applied to the
  production project (Supabase project `makemycv`, eu-west-1, free plan, in its own Supabase
  account: the same one that holds `ratings` and `subscribers`), the privacy policy on www
  describing accounts and the cookie, and the owner's yes. The four events below are in GTM
  version 12, on the `CE - builder funnel events` trigger. **Switching it off is not just the variable.** Without it every
  `/api/account/*` route answers 404, "Delete account" included, while the addresses and saved
  applications are still in the tables. So the policy on www keeps its accounts section for as
  long as one row is stored, and people need another way to have their data deleted. Either
  empty the five `pro_*` tables first (deleting people's data is the owner's call) and then
  remove the variable and the policy section in one release (the site cannot see this switch),
  or remove the variable, keep the section and add to it that sign-in is paused and deletion
  is by email. A new environment (another Supabase project) needs the migration first. Events: `cta_click` with `cta_id=account_sign_in`, and
  `account_code_sent`, `account_signed_in`, `account_signed_out`, `account_deleted` (no
  address, no code, ever). To check it in a browser: `npx tsc -p tsconfig.test.json`, `node
  scripts/mock-account-backend.mjs` (a stand-in for PostgREST and Resend on :4546), build with
  both flags, start `next start -p 3221` with `.env.smoke.local` (the `app-wt-pro-accounts`
  launch entry; **never** the real `.env.local`), `npm run smoke:account`; then a build without
  the accounts flag and `SMOKE_ACCOUNTS=off npm run smoke:account`. The server must be fresh
  for each run: without KV the limiter allows 3 requests an hour per caller, so the check
  gives each browser its own `x-forwarded-for`. `SMOKE_SHOTS=<folder>` keeps pictures.
- **Describe yourself in your own words (2026-12-08)**: `NEXT_PUBLIC_DESCRIBE_CV=1` (set in
  Vercel for production and preview since 2026-12-08; off anywhere it is not set;
  `lib/config/describeCv.ts`). On, the Personal step shows
  "No CV yet? Describe yourself in your own words" under the file import
  (`components/builder/DescribeDialog.tsx`, `hooks/useDescribeCv.ts`); the text goes to
  `/api/describe`, and the draft opens on the import review screen (`MappingReview`, with a
  note that it is a draft and how many items were left out) and reaches the CV only through
  `handleImportConfirm`. Off, no button is drawn and the route answers 404. It is free and
  needs no sign-in. The route runs on `CLAUDE_MODEL` at low effort, 2 spend units a call, 5
  drafts a day and 2 a minute per IP (`mmcv_describe_*`), and **sends a JSON schema
  (`DESCRIBE_SCHEMA` in `lib/describe/prompt.ts`) as `output_config.format`**: without it 5
  of 12 real replies were JSON that did not parse. The schema has plain string fields only
  ("" means not stated): the API takes no lengths and limits "string or null" fields.
  English only in v1 (`isMostlyLatin`); other scripts are turned away with a sentence. No new
  event names: `cta_click` (`cta_id=describe_open`), and `cv_import` / `cv_import_failed`
  with `file_type=description`. **Switched on 2026-12-08**, after the two things it needed: the
  owner's yes and the privacy policy on www naming it. The site cannot see this switch:
  switching it off means removing the variable and the policy's sentence in one release.
  Nothing is stored, so there is no data to clear first. To check it in a browser: build with the flag, start
  `next start -p 3221` with `.env.smoke.local` (the `app-wt-pro-accounts` launch entry),
  `npm run smoke:describe` (the route is mocked); then a build without the flag and
  `SMOKE_DESCRIBE=off npm run smoke:describe`. `scripts/describe-eval.mjs` runs seven made-up
  descriptions against the real model (about 0.0005 USD and 2 to 3 seconds a draft) and shows
  what the model wrote beside what the checks kept: run it after any change to the prompt or
  the checks. A mocked route proves the page, not the model: the broken-JSON fault was only
  found by a real call.
- **Scanned-PDF import (2026-11-21)**: `NEXT_PUBLIC_OCR_IMPORT=1` makes the
  builder import read a PDF with no text layer by OCR in the browser
  (`lib/importers/ocr.ts`, `ocrBrowser.ts`); off, a scan fails with
  `no_text_layer` as before. Every OCR asset is same-origin under `/ocr/`:
  the worker and wasm core are copied from `node_modules` on `postinstall`
  (`scripts/copy-ocr-assets.mjs`, git-ignored) and the English data is
  committed. Never point tesseract.js at a CDN. To check it in a browser:
  build with the flag, `next start`, then `SMOKE_OCR=1 npm run smoke:import`.
  **5C checks (2026-12-20, branch `ocr-5c`, NOT released; the switch stays
  off; `docs/import-5c-ocr-checks-2026-12.md`):** `npm run check:ocr` reads
  the five scans in `__fixtures__/import-accuracy/` (`scan-*.pdf`, made by
  `scripts/make-scan-fixtures.mjs`) with the compiled OCR code in a real
  Chrome, with no server, and reports download size, time and memory; it
  fails on any request to another origin and rewrites `scan-*.ocr.txt`, which
  `npm run accuracy:import` scores. Chrome's CPU throttle does not reach a
  worker, so the slow run pins the tab to one shared core (Windows only).
  Run it after any change to `ocr.ts` / `ocrBrowser.ts` or a tesseract.js
  bump. Two-column scans are read straight across (30% right, all marked):
  feeding the OCR's word positions to `readColumns()` is the known next step.
- CI (`.github/workflows/ci.yml`, pushes to `main`/`stagingmmc` and PRs) runs
  typecheck → lint → test on Node 22. It does **not** run `next build`; Vercel
  does that on deploy.
- `npm test` **does not fail fast** (changed 2026-08-02, audit A-W5-016) — it
  runs every suite and reports at the end, so one broken suite cannot hide the
  rest.
- `npm run lint` is capped at **exactly 10** warnings (11 until the guided start, 2026-12-21). Do not add warnings; if
  you remove some, lower the cap so it cannot drift back up.
- **PDF output is not visually verifiable from here** and `@react-pdf/renderer`
  is not fully deterministic. `smoke:pdf` proves it renders, not that it looks
  right. Since 2026-10 the PDF embeds the real faces (Inter / Bricolage /
  Instrument Serif) from `public/fonts/pdf/*.ttf` — static instances generated
  from the variable woff2 files with fontTools (`fontkit` cannot read woff2 or
  variable fonts). Regenerate them if `app/fonts/*.woff2` changes;
  `lib/pdf/fonts.ts` falls back to Helvetica when they are not registered.
- **PDF layouts share primitives** (`components/pdf/CVDocument.tsx`, since
  2026-10-25): `pt()` for px→pt, `EducationEntry` / `ExperienceEntry` /
  `PdfChips` / `PdfHeading` driven by a per-layout variant transcribed from
  the live template, `withTopGap()` for the first-section rule,
  `safeTracking()` capping letter-spacing at 8% of the size (pdf.js and ATS
  text layers read wider tracking as spaced letters), and
  `lib/utils/education.ts` (`educationTitle`, `attestedLabel`) for the words
  both renderers print. Edge-bleed sidebars paint a `fixed` absolute band and
  a transparent column pulled over it with `-27×m / -24×m` margins; page
  padding scales with `marginScale` for every template. A new sidebar
  template must register its band in `scripts/pdf-ops-check.mjs` (`BANDS`)
  or the smoke will not guard its page-2 notch. `npm run smoke:pdf` renders
  every template three times (fixture, tripled experience, density extremes)
  and `scripts/pdf-ops-check.mjs` fails on alpha colours or a missing band.
  Verify parity with pdf.js text extraction, not by eye.
- **Where a PDF line or a PDF page may break (detail sweep, 2026-12-08).**
  Three rules, each found as a fault on a real page.
  *Lines.* react-pdf's hyphenator stays off; the callback is `wholeWords`
  (`lib/pdf/lineBreaks.ts`). textkit asks it about the runs of spaces too and
  draws a hyphen after any word that is followed by something other than
  ONE space, so a row with a two-space separator printed "UAE •-" where it
  wrapped; `wholeWords` answers spaces one at a time. A `<Text>` with its own
  `hyphenationCallback` replaces the global one, so take it from that file
  (`breakToFit` includes the space rule), never write one inline.
  *Sidebars.* A contact line in a sidebar is a `SidebarLine`: a string wider
  than the band may end a line after `.` `/` `-` `_` or before `@`, with no
  hyphen drawn; anything that fits is left whole, and a string may run into
  half the band's side padding (`slack`) before it is broken: an address 3pt
  too wide reads better whole than cut in two. Do not step the font size
  down by length again (the 6.2pt emails still ran out of the band). A bare
  `<Link>` cannot carry the callback (react-pdf wraps it in a Text of its own
  and drops the prop), which is why the link is a run inside the Text. The
  sidebar name is sized by `sizeToFit()` in the PDF and by `fitNameCss()` in
  the preview (Executive, Onyx, Sandstone) with the same numbers in px and
  pt: change both. Never put `overflow-wrap: break-word` on the name
  unconditionally: CSS knows no slack, and it cut "Krishnamurth" / "y" in
  Executive's preview where the PDF printed the word whole (on production
  for part of 9 Dec, between PR #69 and PR #70). `fitNameCss()` allows the
  cut only where the PDF cuts too. A contact line in a sidebar of the
  PREVIEW is a `Breakable` with `breakAtSeparators`
  (`lib/templates/breakable.tsx`, 2026-12-11): it offers the browser the
  PDF's own break points (`separatorPieces`) as `<wbr>`. Never
  `word-break: break-all` there again: it ended a line wherever it was
  full ("exampl" / "e.com") while the PDF ended it at a separator. The
  preview knows no slack, so an address a few points too wide breaks on
  screen and stays whole in the PDF. The widths are estimates per character class, measured with fontkit
  on `public/fonts/pdf/*.ttf`; a new face needs its row in `WIDTHS`.
  *Pages.* `minPresenceAhead` works only on a node that has a sibling before
  it, so a heading that is the first thing in its section View needs a
  `<KeepAnchor />` in front of it (`PdfHeading`, `SideLabel` and Classic's
  `heading()` have one). A heading View is also `wrap={false}`, or its rule
  can fall past the page end and leave the label behind. Where the first
  block under a heading cannot break (a project, an education entry), write
  `keepWithFirst(heading, list)`: no fixed `minPresenceAhead` is sure to be
  taller than the block. A bullet row is `wrap={false}`, so a dot never
  stays behind without its text. Two sections side by side in the main
  column (Languages | Certifications on Classic and the Professionals) are a
  `PairRow`: with a keep rule on each heading, one column went to the next
  page while its neighbour stayed (`fidelity:pdf` caught it as a changed
  section order), so the two headings are one unbreakable row. A list with
  no neighbour takes the full width there, and the preview does the same
  (Classic drew Languages in half the page when there were no
  certifications, until 2026-12-11).
  `_cowork/detail-fixes-2026-12-08/sweep.cjs` (parent folder) renders one
  long CV in 18 lengths per template and counts pages that end on a bare
  heading or a bare dot: 0 of 252 is the bar (`FINE=1` adds lengths for the
  pair row on those three templates: 0 of 216).
- **Every PDF `<Text>` sets its own `lineHeight`.** react-pdf does not resolve a
  line box from the run's own size: a `<Text>` without `lineHeight` inherits the
  page's already-resolved 8.6 × 1.45 = 12.47pt box whatever its font size (a 20pt
  name overprints its headline; a 9pt label sits in a box too tall), while the
  live templates inherit Tailwind's `html { line-height: 1.5 }` on every run that
  sets none. Use `LH_NORMAL` (1.5) in `CVDocument.tsx` for those runs and the live
  ratio × `lineScale` where the template sets one. `scripts/pdf-ops-check.mjs`
  fails on overprinting runs. `npm run fidelity:pdf` (needs `next start -p 3000`
  and Chrome) puts every template's preview next to its PDF and fails when a cell
  regresses against `scripts/pdf-fidelity-baseline.json` — lower a cell's baseline
  when a fix improves it; `--persona=bilingual | arabic-only | arabic-first |
  arabic-name | arabic-dense` are the Arabic checks and `npm run smoke:arabic`
  is the Arabic text-layer guard (see `docs/arabic-pdf.md` and
  `docs/ai-mission/PDF_FIDELITY.md` in the parent folder).
- **Anything that changes layout on blur needs `smoke:builder`.** A helper line
  that appears when a field loses focus moves the Continue button during the
  user's own click and the click is lost (2026-10 audit F01). `FieldError` has a
  `reserve` prop for exactly this; role cards no longer fold on blur. Run
  `npm run build && npx next start -p 3000`, then `npm run smoke:builder` — it
  clicks Continue once per step with a field still focused and fails on a
  swallowed click. It also runs **axe-core** on the builder steps, the checker
  and JD Match and fails on serious/critical violations (template-gallery
  thumbnails are `inert` and excluded — their colours belong to the CV
  templates). Keep the CV templates out of a11y fixes: the document's own
  colours (e.g. `text-slate-400` dates) are a template design decision.
- **Turbopack dev mode has a known wedge** — the builder can hang on
  "Loading builder..." with all chunks 200 and no console error. It is not
  necessarily your change. Verify against a **production build** before
  concluding a change broke the app.

---

## Docs map

| File | What it holds |
|---|---|
| `docs/cv-schema-reference.md` | CV data shape, store, storage keys |
| `docs/jd-match-spec.md` | JD matcher design |
| `docs/jd-match-evidence-pass.md` | Evidence detection: what shipped, and the reverted dead end — **read its status header first** |
| `docs/import-parser-fixes-2026-06.md` | Import parser heuristics |
| `docs/import-parser-fixes-2026-12.md` | Phantom roles: the rule, the corpus, what is still not handled |
| `docs/resume-checker-*.md`, `docs/score-parity-smoke-test.md` | Checker and score parity |
| `docs/ux-audit-2026-06.md`, `docs/feedback-round-2026-06.md` | UX audit findings |
| `ROADMAP.md`, `DECISION_LOG.md` | Direction and settled decisions. **Before starting any feature, check ROADMAP's "⏸️ On hold" list**: new features are on hold until the paid-test checkpoint, and items there (custom sections, section reordering, the skills-switch hint) wait for the owner's word |

`README.md` is unmodified boilerplate — do not rely on it.
