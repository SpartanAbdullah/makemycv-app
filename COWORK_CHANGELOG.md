# Cowork Changelog — makemycv-app

Newest entry on top. Every repo change made by Cowork gets an entry here before the task is
considered done. This is the shared handoff record between Cowork, Claude Code and Abdullah.

Format:

```
## [2026-12-24 18:48] After a purchase: a pack is bought, never a tip

**Goal:** owner's brief of 24 Dec: the unreleased purchase screens must never sound like a tip. Nothing on sale; prices, the Ko-fi link, Pro's name and crown, titles, descriptions and the rubric unchanged.
**Files:** `components/credits/CreditsPage.tsx`, `components/dashboard/Dashboard.tsx`, `lib/support/tip.test.ts`, `lib/server/spendGate.test.ts`, `scripts/{member,gates,credits}-smoke.mjs`, two Karak docs, `CLAUDE.md`. No site change.
**Notes / risks / follow-up:**
- After a payment: "You're Pro. Your credits are ready — fit your CV to the next job.", then the pack, "No subscription, nothing renews.", the credits added and for how long, the balance and how many fitted CVs it is enough for. "Thank you for backing MakeMyCV" is gone, here and on the empty balance.
- "You're Pro" waits for the server's word, like the crown (unchanged). "Your credits are ready" waits for a balance above zero.
- /credits and the dashboard say when credits expire ("They expire in 365 days."). The old "Nothing expires for N days" could be up to a day too generous.
- Emails, payment descriptions, /pro, terms, refunds and privacy were read: no such wording there.
- All of it is behind the sales switch: visitors see no difference today.
- Rollback point: app main `db72c3c`.
**Suggested commit:** fix(credits): a purchase never reads like a tip

## [2026-12-24 17:43] The tip link: three quiet places, once a month, apart from Pro

**Goal:** owner's brief of 24 Dec: keep the Ko-fi path for the free builder, separate from Pro sales, with no nagging. Nothing on sale; prices, Pro, titles, descriptions and the rubric unchanged.
**Files:** new `lib/support/tip.ts` (shared with the site, + test), `components/support/SupportLink.tsx`, `scripts/support-smoke.mjs`; removed `lib/config/support.ts`; edited `lib/{exportAsks,exportRecord}.ts`, `DownloadSupportCard.tsx`, `BuilderShell.tsx`, the checker's report and FAQ, the eight AI routes, `spendGuard.ts`, the AI hooks and the panels that show a limit, tests and smokes, `CLAUDE.md`, `docs/analytics-events.md`
**Notes / risks / follow-up:**
- After a download the link was on every other card, beside a Pro row. Now it is shown at most once in 30 days, never on the first download, and that card has no Pro row. Expect fewer tip clicks from the builder.
- Messages about an AI limit no longer ask for a tip. In "Take a breather" the main button is now "Continue editing".
- A download with no line above its row is new: the card is shorter then.
- GTM: `tip_click` and its parameters are the same, nothing to add, nothing published.
- Rollback point: app main `0767b6f`, site main `08d001b`. Release both together.
**Suggested commit:** feat(support): one quiet tip link, in three places, apart from Pro

## [2026-12-24 16:37] The AED 99 pack is called Career Marathon

**Goal:** owner's brief of 24 Dec: "Pro" is the product, so the largest pack gets a name of its own. Prices, credits, what credits buy, the sale state, the free promise, titles, descriptions and the rubric unchanged.
**Files:** `lib/pro/content.ts`, `components/pro/pro.module.css` (shared with the site), `lib/credits/pricing.ts`, `lib/analyticsEvents.ts`, `CLAUDE.md`, `docs/{analytics-events,karak-preview-test-pack-2026-12,karak-credits-part2-2026-12,karak-credits-part3-redesign-2026-12}.md`, tests in `lib/`, `scripts/{pro,gates,credits}-smoke.mjs`
**Notes / risks / follow-up:**
- The new name is on /pro, /credits and the payment page's description. The id stays `pro`: the payments table accepts only `starter`, `job_hunter` and `pro`, and nobody reads it.
- Analytics: `checkout_started` sends `variant=career_marathon` for this pack. Nothing was ever sold, so no report changes its meaning. GTM passes the word on as it is: no step to add, nothing published.
- Rollback point: app main `6792171`, site main `1bb8fd8`. Release both together.
**Suggested commit:** feat(pro): the AED 99 pack is called Career Marathon

## [2026-12-24 16:08] MakeMyCV Pro: packs sold as fitted CVs, and the small movements

**Goal:** owner's brief of 24 Dec: sell fitted CVs and job packs first and credits second, fix four pieces of wording, and add seven named small movements. Nothing goes on sale; prices, the free promise, titles, descriptions and the rubric unchanged.
**Files:** new `components/motion/{motion.css,marks.tsx,useHop.ts}` (shared with the site); edited `lib/pro/{content,moments}.ts`, `components/pro/{ProPage,ProCard,ProLink,ProStickyCta}.tsx`, `pro.module.css` (all shared), `components/credits/CreditsPage.tsx`, `ReviewStep.tsx`, `FeedbackCard.tsx`, `app/{pro,resume-checker}/page.tsx`, `ChecksCard.tsx`, `app/globals.css`, `content.test.ts`, `spendGate.test.ts`, `scripts/pro-smoke.mjs`
**Notes / risks / follow-up:**
- /pro: the headline is "One CV gets you seen. Pro fits it to each job." The packs read 30, 12 and 3 fitted CVs, then the price, the price of one, and 25, 10 or 2 full job packs. The bullet-fix session stands apart as "Coming later".
- "Sent" is shown by the contact form and the email sign-up on www only, after the server answered. The email buttons open the visitor's own mail program, so they never say it.
- The crown states of 23 Dec needed no new work; the reveal after a purchase uses the shared timing.
- Analytics: no new event and no new surface; the button in the free-steps panel is `pro_packs`. GTM: nothing to add to the steps in `docs/analytics-events.md`, and nothing was published.
- Rollback point: app main `e9f3f85`, site main `e664be1`. Release both together.
**Suggested commit:** feat(pro): packs sold as fitted CVs, and the small movements

## [2026-12-24 16:30] Design polish: JD Match, Review, the checker and small text

**Goal:** owner's brief of 24 Dec: audit every major surface of both sites on a wide screen, 390px and 320px, and fix confirmed defects only. No redesign; words, prices, titles, meta, the Pro identity, the free promise, the rubric and the sale state unchanged.
**Files:** `app/globals.css`, `app/jd-match/page.tsx`, `app/resume-checker/page.tsx`, `components/jdmatch/JdMatchPanel.tsx`, `components/ui/SegmentedViewToggle.tsx`, `components/builder/{BuilderShell,DownloadSupportCard,PhotoUpload,ScoreChip,StepBeads}.tsx`, `components/builder/steps/ReviewStep.tsx`, `components/resume-checker/{ExampleReportPreview,HumanReviewLine,UploadDropzone}.tsx`, `components/templates/TemplateBadges.tsx`, `lib/templates/badges.ts`, `components/pro/pro.module.css` (byte-identical with the site's).
**Notes / risks / follow-up:**
- JD Match: the page scrolled on into blank space under a result (hidden labels escaped the panel's own scroller). It jumped on load because the layout was chosen after the page arrived (0.36 on a wide screen, 0.10 on a phone, now 0); it is chosen in `globals.css` now (`.jd-shell`, `.jd-work`). On a phone the Fix gaps / Your CV switch and the three change buttons no longer break in two.
- Review opened for a moment with "your score appears when the basics are in (0 of 4)" for a CV that has a score, then jumped. The first render with the saved CV now scores that CV and not the empty one. Until the saved CV is read, Review shows only the "Loading your saved CV..." line.
- `/pro`: the questions have a drawn plus, not the browser's triangle.
- The "New" tag on a template is pale gold, as on the website; it was blue. Labels of 9px are 10px; "Part 1 of 4" is 11px.
- Left alone on purpose: one line of JD Match's introduction that breaks again on a phone when the web font arrives late (0.12, as before), the checker's cool grey ground, the cover letter page's one-line change when the CV is read, the full-width "Discard all" at 320px.
- Rollback point: app main `c98797d`, site main `358a820`. Release both together.
**Suggested commit:** style: design polish across the app

## [2026-12-23 18:15] Pro members are known: a gold pill with a crown, and a welcome after a purchase

**Goal:** owner's brief of 23 Dec: somebody who bought MakeMyCV Pro is recognised, and the PRO pill takes them where they need to go: the dashboard, or a top-up when the credits are used.
**Files:**
- new, shared with the site: `lib/pro/member.ts` (+ test here), `components/pro/{useProMember.ts,ProCrown.tsx}`.
- new: `lib/server/member.ts` (+ test), `app/api/member/route.ts`, `hooks/useMember.ts`, `components/nav/BuilderMemberLink.tsx`, `components/nav/UnlessMember.tsx`, `components/credits/MemberMark.tsx`, `scripts/member-smoke.mjs`.
- edited: `components/pro/{ProPill,ProLink,ProNavLink}.tsx`, `pro.module.css`, `DashboardLink.tsx`, the checker's two pages, `BuilderShell.tsx`, `CreditsPage.tsx`, `Dashboard.tsx`, `app/api/credits/route.ts`, `creditsHttp.ts`, `lib/credits/client.ts`, `lib/config/proState.ts`, `spendGate.test.ts`, the three tools' headers, `lib/pageLocation.ts` (+ test), `instrumentation-client.ts`, `scripts/pro-smoke.mjs`, `CLAUDE.md`, the runbook.
**Notes / risks / follow-up:**
- Nothing is on sale and nothing was switched on. With the switch off nobody is asked about and `/api/member` answers 404. The one change a visitor sees now: the pill on the checker's dark header is navy like everywhere else; gold is for members.
- No balance and no word about credits in the builder or the checker: there only the crown is drawn.
- When Pro opens, each page of www makes one small request to the app. Without a sign-in it reads no database.
- An independent review found that the pill pushed the score chip over the logo in the builder at 768 and 1280px (now the crown alone there), that the paid screen could show one badge and then the other, and that the credits page jumped when a member with none left was recognised. All fixed, each with a check. A second review found six smaller ones: "Top up" was missing on 360 and 375px phones, and a purchase made on a page with no pill was not noticed by the next page. Fixed the same way.
- Error reports no longer carry a control's title or label (`scrubLabels()`): the tooltip of a member's pill holds their balance.
- `smoke:pro` with sales open looked for the PRO badge in a place the legal pages do not have; it reads the footer now.
- Prices, sale switches, titles, meta, the rubric and the events are unchanged. No table or column is new.
- Rollback point: app main `875923a`, site main `da2224c`. The shared Pro files are byte-identical in both repos: release both together.
**Suggested commit:** feat(pro): members are known by a crown

## [2026-12-23 18:00] The Pro check also reads the site on the narrowest phones

**Goal:** the site's home page scrolled sideways on phones of 344px and narrower (fixed in the site repo's PR of the same name). The check that should have caught it now does.
**Files:** `scripts/pro-smoke.mjs` (seven pages of www at 320, 344 and 360px: nothing scrolls sideways, the page is not cut off to fit, no button is wider than its place or the screen), a comment in `components/feedback/FeedbackSeen.tsx` (byte-identical with the site's).
**Notes / risks / follow-up:** nothing a visitor sees changes in this app. The tip pop-up went in the entry below.
**Suggested commit:** test(pro): read www on the narrowest phones

## [2026-12-23 17:17] Checker reports: the tip pop-up is gone for good

**Goal:** the owner's decision of 23 Dec: no tip pop-up on checker reports; the faces, the email field and the feedback card stay, in that order.
**Files:**
- removed: `components/resume-checker/PostReportTipJar.tsx` and the marker it watched on the report page.
- edited: the report page, `feedback.module.css` (on a wide card the words line up with the card above), `scripts/feedback-smoke.mjs`, `lib/feedback/ask.test.ts`, `docs/analytics-events.md`, `CLAUDE.md`, a comment in `TipJarModal.tsx`.
**Notes / risks / follow-up:**
- On production the pop-up was already held back by `HUMAN_REVIEW_ON` (one ask at a time). It would have come back with that switch off; now it cannot.
- `TipJarModal` and `TipJar` have no user left in this app. Kept: removing them is a separate decision. The support line after a download and the footer links are untouched.
- `smoke:feedback` waits a minute on a report and reads its end: no dialog. `SMOKE_FULL_REPORT` checks the end as production draws it.
- Not touched: the feedback words, how often it asks, the review link, prices, titles, meta, the rubric.
- Rollback point: app main `d79555d`.
**Suggested commit:** fix(checker): no tip pop-up on reports

## [2026-12-23 19:30] MakeMyCV PRO: a name in type and a gold badge, no icon

**Goal:** owner's brief of 23 Dec: the small gold thread icon looked cheap and said nothing. Replace it everywhere with "MakeMyCV" and a gold PRO badge.
**Files:** `components/pro/{ProMark -> ProName,ProPill,ProCard,ProPage,ProBenefits}.tsx`, `pro.module.css`, `content.test.ts`, `scripts/pro-smoke.mjs`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- The thread stays in the before and after pictures only. The gold line through the four benefit pictures is gone too, and each picture now starts on the left edge of its words.
- "Launching soon" on navy is an outline, so PRO is the only solid gold in that line. The words are the same.
- Copy, prices, sale state, titles and meta are unchanged. The badge is typed "Pro" and drawn in capitals; in the footer the colon is read out and not drawn.
- An independent design and code review found no fault that blocks; its points are fixed (an underline inside the badge, a check that looked at too little, a narrow phone).
- The shared Pro files are byte-identical in both repos: release both together.
**Suggested commit:** style(pro): MakeMyCV PRO in type, no icon

## [2026-12-23 16:00] Feedback and review ask: "Did MakeMyCV help?" after something useful, by email

**Goal:** the owner's brief of 23 Dec: people who got something out of MakeMyCV can easily email us or leave a review; warm, never in the way.
**Files:**
- new: `lib/feedback/ask.ts` (+ test), `components/feedback/{FeedbackCard,FeedbackLine,FeedbackSeen}.tsx`, `feedback.module.css`, `scripts/feedback-smoke.mjs`.
- edited: `ReviewStep.tsx`, the checker report page, `JdMatchPanel.tsx`, `CoverLetterPanel.tsx`, `LinkedinMessagePanel.tsx`, `Dashboard.tsx`, `app/pro/page.tsx`, `docs/analytics-events.md`, `CLAUDE.md`, `.env.example`, `package.json`.
**Notes / risks / follow-up:**
- `NEXT_PUBLIC_REVIEW_URL` is empty: no review button is drawn. No public review page was found in either repo. The owner gives the address; it goes in both Vercel projects, then a redeploy.
- The three events are not in GTM: steps in `docs/analytics-events.md`.
- The card after a download shows after the first one too. It stands under the download buttons, not in the strip above the form, whose one-row rotation ("the first export is never an ask") is untouched.
- Not touched: prices, the sale switches, titles, meta, the rubric.
- Rollback point: app main `bd2407e`, site main `62760fb`.
**Suggested commit:** feat(feedback): email and review ask after something useful

## [2026-12-23 18:00] MakeMyCV Pro, the gold thread: one picture everywhere, /pro rebuilt, still not on sale

**Goal:** owner's brief of 23 Dec: Pro is impossible to miss and easy to want on both sites, while the free builder stays free and nothing is sold.
**Files:**
- new, shared with the site: `lib/pro/threads.ts` (made-up before and after lines), `components/pro/{ProMark,ProPill,ProLoom,ProThreadLine,ProPlay,ProBenefits,ProStickyCta}.tsx`.
- rewritten, shared: `components/pro/{ProPage,ProCard}.tsx`, `pro.module.css`, `lib/pro/{content,moments,track}.ts`.
- app only: `components/pro/ProNavLink.tsx` (gold pill in the tools' headers), `ReviewStep.tsx` (the quiet card), `lib/analytics.ts` (`page_type`).
- tests and docs: `content.test.ts`, `consentClearance.test.ts`, `scripts/pro-smoke.mjs`, `docs/analytics-events.md`, `docs/pro-switch-on-runbook.md` (GTM steps), `CLAUDE.md`.
**Notes / risks / follow-up:**
- Nothing is on sale: no switch, price, rubric, title or free limit changed. The builder still has one quiet card, on Review, and no pill.
- The page said both "with a free account" and "the dashboard is not open yet". It now says one thing: it opens at launch, with a free account.
- Each small example passes the checks the real tailoring passes; the first sales example did not and was replaced.
- An independent design and code review before the PR found 33 faults, all fixed: the threads now light a word only when they reach it; the home example showed a missing language, which the tool never reports; "never adds" became "built not to add"; the free one is a tailored CV, not a job pack; the Review card is half the size; the builder no longer downloads the price list; the bar on /pro waits for the cookie banner; JD Match with no CV now says where tailoring comes.
- A second review of those fixes found three more, all fixed: the free/paid table said any pack covers "Every job you apply for" (now the real numbers, 3, 12 or 30); "Recommended" wrapped with an indent on a phone; Job Hunter comes first on a phone only while the packs have no buttons, so the keyboard order stays right at switch-on.
- `pro_view` and `pro_cta_click` now also carry `page_type`. NOT in GTM: steps are in the runbook, Part A.
- Needs the site's PR of the same name; the shared files are byte-identical.
**Suggested commit:** feat(pro): the gold thread, /pro rebuilt, page type on the two events
## [2026-12-23 13:00] Pro switch-on, released with the switch off: new headline, no word of an offer, runbook with the owner's decisions

**Goal:** the owner's switch-on yes of 23 Dec (Yes 1): merge the held work, start the owner-only test, sell nothing. The real-money yes (Yes 2) is NOT given.
**Files:**
- `lib/pro/content.ts` (both repos): the headline's second half is "Pro fits it to each job."; the line "Launch offer coming" is gone, and without a start date no page says anything about an offer.
- `docs/pro-switch-on-runbook.md`: his decisions (no licence yet, full prices only, Vercel trial at launch, a friend's licence only when all six conditions there are met) and the validation cap (20 sales, AED 1,000 or 30 days) with a count to run.
- `CLAUDE.md`, `.env.example`, `lib/pro/content.test.ts`, `scripts/pro-smoke.mjs`.
**Notes / risks / follow-up:**
- Rollback points before this release: app main `8fe7595`, site main `136b2d5`.
- Production had none of `NEXT_PUBLIC_KARAK_CREDITS`, `PAYMENTS_MODE`, `PAYMENTS_LIVE_APPROVAL`, `NEXT_PUBLIC_KARAK_LAUNCH_START` or the site's `NEXT_PUBLIC_PRO_OPEN` when this was merged: the pages say "launching soon" and the payment routes answer 404.
- `NEXT_PUBLIC_KARAK_LAUNCH_START` must not be set before the UAE promotion permit is confirmed.
- The cap is a daily habit, not code: nothing stops sales by itself.
**Suggested commit:** feat(pro): headline, no offer wording, runbook decisions
## [2026-12-22 13:50] Pro switch-on, held: guarded real-money mode, daily payment check, refund page, runbook

**Goal:** owner's brief of 22 Dec: have the switch-on ready, soonest possible, with checkout still OFF in production and no live charge. HELD: no merge before his switch-on yes; real money needs a second, separate yes.
**Files:**
- new: `components/admin/AdminPayments.tsx`, `lib/server/{adminPayments,paymentAlerts,paymentCheck}.ts` (+ test), `app/api/admin/payments`, `app/api/cron/payments`, `vercel.json` (one daily cron), `docs/pro-switch-on-runbook.md`.
- edited: `lib/payments/{mode,provider,ziina,paypal}.ts` (test, live, live-paused; two locks), `lib/server/{checkout,closeOut,creditsHttp,gateHttp}.ts`, `/api/credits`, `/api/credits/return`, `CreditsPage`, `TailorCost`, `lib/pro/content.ts` and `components/pro/*` (terms and refund links, "not cash", no offer sentence when on sale without a date), the credits, dashboard and admin pages keep clear of the cookie banner, `docs/analytics-events.md`, `CLAUDE.md`, `.env.example`, tests and browser checks.
**Notes / risks / follow-up:**
- Merging changes nothing for visitors: with the variables as they are today `/credits`, `/dashboard`, `/admin/refunds` and every payment route answer 404. The daily cron answers 404 too.
- Real money needs `PAYMENTS_MODE=live`, `PAYMENTS_LIVE_APPROVAL` with the exact phrase, and Vercel Production. Rollback is `live-paused`.
- Not proven with real money: Ziina's and PayPal's live answers. The first purchase is the owner's own (runbook, E4).
- Ziina reports no dispute and no refund to us: a daily look at "On hold" in its app is part of the runbook.
- Needs the site's PR `pro-switch-on` in the same release: `/terms`, `/refunds` and the payment part of `/privacy` live there.
- An independent review before the PR confirmed 47 findings, all fixed or written down for the owner. The ones that matter: a price that changed while the page was open is refused, never charged (`price_changed`); a payment is found again after a reload or a closed tab (`lastPayment`); pressing Back on the payment page no longer says "nothing was charged"; every page that deletes an account says what happens to unused credits first; the ledger is read in full, 500 lines at a time; a dispute that closes in our favour gives the credits back; links to the credits page open a new tab, so staged changes are not lost.
- A second review found faults in refunds, disputes, the credits page and charging, all fixed: a dispute keeps the amount owed and takes it off the lists; a refund cut off half-way cannot be marked as sent; a tailoring that finds nothing to change is not charged; "too many at once" is a wait, never an offer to pay; paid tailorings have a daily ceiling of their own (`AI_PACK_PAID_DAILY_CAP`); a sign-in in another tab is noticed; a balance that cannot be read says so.
- A third review found 14 more, fixed: a refund sent before a dispute began can be marked; a paid bullet-fix session survives a wait or a busy model; a very long summary is never the only thing a buyer pays for; somebody else signing in in another tab is noticed; a give-back that fails is said and mailed. Left as known: a job pack's letter written while its tailoring is still running stays free if that tailoring then fails.
- A check of those fixes found 10 faults, fixed with tests: closing a dispute on a payment whose credits were never given (or given with the row left behind, or for a deleted account) asks the provider first and can be repeated; a charge that could not be taken out again is said and mailed; a summary or bullet cut on a space counts as cut; the dashboard clears the first person's history when somebody else signs in.
- The sign-in notice has a second text for when credits can be bought, with a version of its own.
**Suggested commit:** feat(payments): guarded real-money mode, daily check and refund page (held)
## [2026-12-22 21:30] MakeMyCV Pro: the /pro page, a Pro link in the tools, one quiet card at each moment

**Goal:** owner's brief of 22 Dec: Pro was invisible. Give it a name, a page and a place at the right moments, with the checkout switch still OFF and nothing for sale.
**Files:**
- new: `app/pro/page.tsx`, `lib/pro/{content,moments,track}.ts` (+ test), `lib/config/proState.ts`, `components/pro/*`, `scripts/pro-smoke.mjs` (`npm run smoke:pro`).
- edited: JD Match (header link, introduction, result, and the landing without a CV), cover letter and recruiter message (header link, end card), the checker page and report, the card after a download (one line under the share actions), the Review step (one card); the old pack price question is retired in code; `docs/analytics-events.md` (two events, GTM steps), `CLAUDE.md`, tests.
**Notes / risks / follow-up:**
- Off means "launching soon": prices are shown, nothing can be bought, `/credits`, `/dashboard` and `/api/credits/*` still answer 404. No production variable changed.
- The builder's top bar has no Pro link on purpose: the brief allows the builder one card, on Review.
- The price question (AED 19 / 49) contradicted the pack prices, so it no longer shows. `NEXT_PUBLIC_PACK_PRICE_TEST` does nothing now.
- `pro_view` and `pro_cta_click` reach GA4 only after the owner publishes the GTM steps in `docs/analytics-events.md`.
- At switch-on the site needs `NEXT_PUBLIC_PRO_OPEN=1` in the same release (and `NEXT_PUBLIC_PRO_FIXES=1` when AI fixes go on).
- An independent review before release found 12 faults, all fixed: the example no longer changes the headline (tailoring never does), no page promises the opening price, Pro links on JD Match, the letter and the message open a new tab so nothing staged or written is lost, the ad travels to JD Match from the two end cards.
- Known at switch-on: the free tailoring is one per internet address per 90 days, so a second person on shared Wi-Fi is asked to pay; the page says so once Pro is open.
**Suggested commit:** feat(pro): MakeMyCV Pro page, header links and quiet cards (nothing on sale)
## [2026-12-22 17:25] Checks follow production: the monitor's builder check, the pack check's sign-in line, a card-height check

**Goal:** owner's brief of 21 Dec: the scheduled production monitor had failed every day since 22 Nov (issue #46) on a card that was right, and the pack check failed on production for a sign-in line. Checks only; no product file changes.
**Files:**
- - edited: `scripts/builder-smoke.mjs` (the first export's next-step check is told which build it is looking at: `SMOKE_PACK=on` expects the one button to the pack; the default still expects the two links), `.github/workflows/prod-monitor.yml` (sets `SMOKE_PACK=on`), `scripts/pack-smoke.mjs` ("no list" means no applications list; the account-only section with the sign-in line is not a list), `scripts/share-smoke.mjs` (on a phone the card without its support line is at most 412px tall, and keeps its share actions), `CLAUDE.md`.
**Notes / risks / follow-up:**
- - Against production with analytics blocked: builder 68 of 68, pack 384 of 384 (with `SMOKE_PRICE=on`, as production has the price question), share 54 of 54. Locally on a build with production's switches: pack 252, share 54, builder 68.
- Each still fails when it should: the builder check told the pack is off fails on production; the card check with a limit of 380px fails; the old pack selector failed 4 checks on production an hour earlier.
- The card: 441px tall at 390px on production with all seven share actions, of which 39px is the paid-review sentence on two lines; the karak sentence is one line, which is the 18px between production and a local build. The limit is on the card without that line, so either sentence passes and growth elsewhere does not.
**Suggested commit:** test(monitor): checks follow production's pack button, sign-in line and card height
## [2026-12-22 17:40] Karak part 6 (HELD): the main CV is never overwritten, bullet-fix session, typed-summary letter, two layout fixes

**Goal:** owner's brief of 21 Dec, after the release: build master-CV immutability and the remaining spend gates as a held draft, fix the Review step's banner overlap and trim the post-download card on a phone. Karak, AI fixes, OCR and the 3C share stay off in production; no charge; site #74 not merged.
**Files:**
- - new: `lib/jdMatch/jobVersion.ts` (+ test), `lib/config/fixCredits.ts`, `lib/fixRewrite/session.ts`, `components/credits/FixSessionOffer.tsx`, `docs/karak-credits-part6-master-cv-2026-12.md`.
- edited: `components/jdmatch/JdMatchPanel.tsx` and `ApplicationPack.tsx` (where Accept all writes, and every sentence about it); `lib/server/spendGate.ts`, `lib/credits/pricing.ts`, `app/api/fix-rewrite/route.ts` (the session); `hooks/useFixRewrite.ts`, `components/builder/FixRewrites.tsx`, `BulletCoach.tsx` (the offer when the free rewrites are used up); `components/coverletter/CoverLetterPanel.tsx` (the paid letter is the letter the page would write); `components/builder/steps/ReviewStep.tsx`, `lib/consentClearance.ts` (pinned columns end above the banner); `components/builder/DownloadSupportCard.tsx`, `ShareRow.tsx`, `components/nav/DashboardLink.tsx` (phone spacing); tests and four browser checks; `CLAUDE.md`.
**Notes / risks / follow-up:**
- - With Karak Credits off, Accept all on JD Match still writes the builder's CV and every sentence is word for word what it was: 1,149 browser checks on production's switches, none failed.
- With them on: the builder's CV is byte-identical after Accept all, after Undo and after reopening the builder (`smoke:gates` 445). Switch-on checks 815, none failed.
- TWO THINGS NEED THE OWNER'S YES: a session buys 10 rewrites (my default; the price of 100 is his), and two builder components now import one credits file, the offer. Both are in the doc.
- The post-download card on a 390px phone: 518px to 467px signed in, 447px to 423px signed out. "Start a new CV" can be pressed with the cookie banner showing at 1280, 1536 and 390px (`smoke:banner` 85).
- Not checked: a real phone, a screen reader, a real model or provider call.
**Suggested commit:** feat(karak): the main CV is never overwritten, bullet-fix session, typed-summary letter credits; banner and card fixes (held)
## [2026-12-21 16:05] Wave 3B released: Karak Credits code, switched OFF in production

**Goal:** owner's approval of 21 Dec to release the held work in waves (execution pack, draft #113). Wave 3B merges #108, #109, #110, #111 and #112 in that order. Nothing a visitor can see changes: `NEXT_PUBLIC_KARAK_CREDITS` is set for Preview only.
**Files:**
- - merged: `karak-credits`, `karak-gates`, `karak-polish`, `karak-nav`, `karak-finish`.
- by hand, per the pack: the report page's header has the dashboard link, then the old Share button only while the 3C switch is off; the builder bar keeps the guided start's `readiness` on the score chip with the dashboard link after it.
- the dashboard row on the card after a download now sits directly under share-first's share actions (`components/builder/DownloadSupportCard.tsx`); the order and rotation tests in `lib/server/spendGate.test.ts` and the card checks in `scripts/gates-smoke.mjs` say so; `CLAUDE.md` too.
**Notes / risks / follow-up:**
- - Production: `/credits`, `/dashboard`, `/admin/refunds` and every `/api/credits/*` route answer 404; no pill, no dashboard link, no price on any screen; the builder, the checker and the export files import no credits code (tests). Checked in Vercel before the merge: the Karak, payments and Ziina variables exist for Preview only.
- Before the merge, on four builds: production's switches with Karak off 1,187 browser checks; a plain build for `smoke:builder` 68; everything on locally 667 (gates 423, credits 72, 3C share 52, AI fixes 120); production's switches with the cookie banner 73. None failed. Typecheck, lint at 10, all 6 suites, `smoke:pdf`.
- NOT done and still blocking any switch-on: accepting a tailoring plan still updates the CV in the builder; the bullet-fix gate; the test rows in the database; the accountant's answer and the privacy wording; GTM; site #74 (not merged).
**Suggested commit:** merge: wave 3B (Karak Credits code, switch off)
## [2026-12-21 15:05] Wave 3A released: guided start, seniority layer, share first, checker 3C (off), CTA wording, year-only dates

**Goal:** owner's approval of 21 Dec to release the held work in waves (execution pack, draft #113). Wave 3A merges #91, #94, #95, #104, #101 and #100 in that order.
**Files:**
- - merged: `guided-start`, `seniority-layer`, `share-first`, `checker-3c`, `cta-pass`, `checker-year-only`.
- by hand, per the pack: the Accept button keeps 4A's markup with one `aria-label`; 4B's coaching CSS is kept once; `cvStore.ts` keeps both sets of `reset()` lines; the closing brace restored in `lib/analyticsEvents.ts` at 3C's seam; for the CTA pass against 6C, 6C's side of the three panels with the words "Build my UAE CV — free" re-applied to its three empty-state buttons (`JdEmptyGuide` stays deleted).
- checks follow: `scripts/tools-6c-smoke.mjs` (new button names; only our own routes count as "sent", a bare `GET /api/account` is set apart, and a new check reads every request for what was typed), `scripts/carry-smoke.mjs` (button name).
**Notes / risks / follow-up:**
- - Switches: `NEXT_PUBLIC_CHECKER_SHARE` stays OFF (the privacy page says nothing about a shared score, so it was not switched on in this release); `NEXT_PUBLIC_EMAIL_MY_CV` stays off (no backend); `NEXT_PUBLIC_AI_FIXES` and `NEXT_PUBLIC_OCR_IMPORT` off.
- Lint cap is now 10 (guided start removed a warning).
- Before the merge: typecheck, lint, all 6 suites, `next build` twice (no switches; production's switches), `smoke:pdf`, and 853 browser checks on the plain build plus guided start 78, describe 82, pack 252, tools 86 and the banner check 73 with production's switches, none failed.
- Known and NOT changed here, true of production before today: on a desktop first visit the cookie banner covers "Start a new CV" at the foot of the Review step until the banner is answered.
- `builder_layer_action` and `report_share_action` are new event names; they reach GA4 only once the owner publishes the GTM version.
**Suggested commit:** merge: wave 3A (guided start, seniority, share first, checker 3C off, CTA wording, year-only dates)
## [2026-12-22 14:20] Cookie banner no longer covers the last button of the tool pages

**Goal:** production check after wave 2 (21 Dec): on a first visit the consent banner sat on "Write my cover letter" and it could not be scrolled clear. The same was true of "Write my message", JD Match's sign-in line and, on a phone, the checker's "Upload your CV". Layout only; consent is not changed.
**Files:**
- - edited: `app/cover-letter/page.tsx`, `app/linkedin-message/page.tsx`, `app/jd-match/page.tsx`, `app/resume-checker/page.tsx` (each `<main>` pads its bottom by `--mmcv-consent-clear`), `lib/consentClearance.ts` (the note), `lib/consentClearance.test.ts` (one test), `scripts/banner-overlap-smoke.mjs` (the four tool pages, desktop and phone), `CLAUDE.md`.
**Notes / risks / follow-up:**
- - `components/consent/*` and `lib/consent.ts` are untouched: same banner, same two buttons, same defaults, same cookie. With no banner the property is unset and the pages are exactly as before.
- `smoke:banner`: 73 checks pass on the fixed build (was 49). Run against production before the fix, the new part failed on all four pages at both sizes, which is what it is for.
- The local build has no accounts switch, so JD Match's sign-in line was checked on production after the release, not before.
**Suggested commit:** fix(layout): the tool pages leave room for the cookie banner
## [2026-12-21 14:10] Wave 2 released: checker 3A and 3B, Experience 4A and 4B, Education, carry 6B, tools 6C, Describe addendum

**Goal:** owner's approval of 21 Dec to release the held work in waves (execution pack, draft #113). Wave 2 merges #83, #96, #85, #97, #98, #86, #99 and #93 in that order.
**Files:**
- - merged: `checker-3a`, `checker-3b`, `experience-4a`, `experience-4b`, `education-4a`, `carry-6b`, `tools-6c`, `describe-addendum`.
- by hand, per the pack: one `action:` line in `lib/analyticsEvents.test.ts`; the closing brace restored at two seams of `lib/analyticsEvents.ts`; `EducationStep.tsx` keeps Education's markup; `MappingReview.tsx` keeps 5A's unplaced block and takes the Describe sentence as a prop; `cvRequirements.ts` takes the Describe rule; `lib/utils/educationEntries.ts` changed to the owner's rule (a year in either box) with a unit test; `scripts/education-smoke.mjs` follows the new sentence.
**Notes / risks / follow-up:**
- - `NEXT_PUBLIC_AI_FIXES` stays off: no "Rewrite with AI", no "Improve this bullet", `/api/fix-rewrite` answers 404. The cost-log migration is not applied and is not needed until that switch.
- On the combined branch before the merge: typecheck clean, lint at the cap, all 6 suites, `next build`, `smoke:pdf`, and 707 browser checks with none failed (builder 68, import 79, review 72, fix queue 114, education 69, experience 105, tools 84, checker 8, AI fixes off 46, bullet coach off 62).
- New events are sent from now on and reach GA4 only once the owner publishes the GTM version: `fix_queue_viewed`, `fix_queue_action`, `builder_experience_action`, `bullet_coach_action`, `builder_education_action`.
**Suggested commit:** merge: wave 2 (checker 3A/3B, experience 4A/4B, education, 6B, 6C, describe addendum)
## [2026-12-21 13:35] Wave 1 released: fictional samples, import 5A and 5B, checker columns, OCR checks

**Goal:** owner's approval of 21 Dec to release the held work now, in waves, per docs/merge-wave-execution-2026-12-28.md (draft #113). Wave 1 merges #92, #87, #88, #89 and #90 in that order.
**Files:**
- - merged: `fictional-samples`, `import-5a`, `import-5b`, `checker-columns`, `ocr-5c`. Conflicts: this changelog (keep both) and `package.json` script lines (keep both). No other file.
**Notes / risks / follow-up:**
- - `NEXT_PUBLIC_OCR_IMPORT` stays off: the OCR code is checks only.
- On the combined branch before the merge: typecheck clean, lint at the cap, all 6 suites, `next build`, `smoke:pdf`, and in a browser `smoke:builder` 68, `smoke:import` 79, `smoke:review` 72, `smoke:checker` 8, none failed.
- `import_review_action` is sent from now on and reaches GA4 only once the owner publishes the GTM version.
**Suggested commit:** merge: wave 1 (samples, import 5A/5B, checker columns, OCR checks)
## [2026-12-21 10:30] Sample CVs name no real organisation; tips cite a page or nothing (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 21 Dec: the template previews put made-up people at real employers and universities with invented figures, and the tips cited sources nobody could check. Replace the organisations with made-up ones from a checked map (Arabic included); keep a citation only where there is a page to open.
**Files:**
- new: `lib/data/sampleNames.ts` + test (the map, the list of real names, `realOrganisationsIn()`), `lib/data/tips.test.ts`, `docs/fictional-samples-2026-12.md` (inventory, map, citations).
- edited: `lib/data/preview-profiles.ts` (28 real organisations out, in Latin, Arabic and Urdu), `lib/data/tips.ts` (citation is a label and an address; 5 kept as links, 20 cut, wording softened), `components/builder/TodaysTipCard.tsx` and `app/globals.css` (the link), `scripts/capture-previews.js` (system Chrome fallback), `artifacts/template-previews/*.png` (recaptured).
**Notes / risks / follow-up:**
- "NoorRide", the sample name live on the home page, is a real Dubai cab app's name. Both branches use NasimRide. Site PR: same branch name in `makemycv-site`.
- Certificates keep their real names and issuers; three placeholders ("e.g. Emaar Properties") are left; both listed in the doc.
- Names were searched on the web, not checked against a trade-licence register.
- No builder logic, analytics, score, parser or title change. The byline is untouched.
- Checks: 126 preview pages opened and scanned, `smoke:pdf`, `smoke:arabic` 98 of 98, tsc, lint 11, `npm test`, build.
**Suggested commit:** fix(samples): made-up employers and universities in every preview, tips cite a page or nothing (held)
## [2026-12-22 05:20] Import review check: accepts the import button under either name

**Goal:** second merge rehearsal (22 Dec): guided start (#91) names the empty-CV import button "Import my CV", and this branch's browser check waited for "Import existing CV" and stopped at its first step on the combined tree.
**Files:**
- - edited: `scripts/import-review-smoke.mjs` (two locators).
**Notes / risks / follow-up:**
- - The check script only; no product file. `smoke:review` passes here (37 checks, 0 failed), where the button still has its old name; on the combined tree it passed with the same change (72). Typecheck clean, lint at the cap, all 6 suites pass.
**Suggested commit:** test(import): the review check accepts either name of the import button
## [2026-12-21 02:30] The ATS checker reads two columns the way the import does (NOT released: draft PR on top of 5B, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec after 5B: the same file was read better by the import than by the checker. Give the checker the same PDF gutter reading and Word table / text-box reading, the same fallback and warning, and report how scores move. No rubric change.
**Files:**
- new: `lib/resumeChecker/columnsVerdict.ts` + test, `scripts/checker-columns-score.cjs` (`npm run score:checker-columns`), `docs/checker-columns-2026-12.md`.
- edited: `components/resume-checker/UploadDropzone.tsx` (passes `columns` and `layout`), `components/resume-checker/AtsTextPreview.tsx` and `ReportAtsTextPreview.tsx` (the note), `lib/resumeChecker/extractionPreview.ts` + test (`columns-read`, `columns-mixed`; the carried-over record keeps the verdict), `lib/importers/pdfAdapter.ts` and `docxAdapter.ts` (the browser entry points take the options), `package.json`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- Score movement with the real model, three readings per text: two-column PDF 68 to 75, Canva-style 72 to 78, Word layout table 66 to 69, Word text boxes 68 to 69, an older Word table 75 to 76, an older header table 95 to 95. 16 files give the same text and cannot move. No file lost points. Same numbers on a local merge with `checker-3a`.
- `lib/scoreEngine.ts` and `lib/resumeChecker/parseReply.ts` are not touched. The January prompt (`YYYY-01`) is not touched.
- The scoring script called the real model 72 times with made-up CVs (the six files, twice over for the two rubrics); `ai_usage` was not written because no Supabase variable was set.
- 3A and 5A conflict with each other in two one-line places (keep both); this branch adds none.
- Browser check at 390px on a local build (21 Dec): the panel shows the right note for four files and nothing is wider than the phone. The report page was not opened (no model key locally).
**Suggested commit:** feat(checker): read two-column PDFs and Word tables the way the import does (held)
## [2026-12-21 03:30] 5C: OCR checks for scanned CVs (NOT released: draft PR on top of 5B; the switch stays off)

**Goal:** owner + Muse brief of 20 Dec: before any switch-on of `NEXT_PUBLIC_OCR_IMPORT`, measure the OCR import on synthetic scans (accuracy against the 13% row), its download, time and memory, confirm the privacy claims, and say go or no-go.
**Files:**
- new: `scripts/make-scan-fixtures.mjs`, `scripts/ocr-check.mjs` (`npm run check:ocr`), `__fixtures__/import-accuracy/scan-{clean,photo,two-column,low-contrast,arabic-name}.{pdf,truth.json,ocr.txt}`, `docs/import-5c-ocr-checks-2026-12.md`.
- edited: `scripts/import-accuracy.cjs` (five scan rows), `lib/importers/reviewFlags.ts` + test (on a scan, a name with no capital letter is marked), `components/builder/BuilderShell.tsx` (one sentence in the scan notice: read on this device, not uploaded), `package.json`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- Accuracy: clean scan, photo of a printout and low contrast 30 of 30 fields each; Arabic name line 26 of 27 (the name, now marked); two-column scan 8 of 27 (all marked or under a warning). Silent wrong 0. The 13% row is a typed stand-in, not an OCR read, and is unchanged.
- Download 2.98 MB for a first scan, none after. One page: 1.2 to 1.5 s on this computer, 4.5 to 5.5 s with the tab held to a quarter of a core (measured 7 to 9 times slower). Tab memory peaks near 390 MB. No request to another origin in ten runs.
- NOT measured: a real phone, Safari, in-app browsers. One real-device check is the condition for a switch-on.
- There is no paste-text fallback in the product; the doc says so and prices one.
- The scans are clean typed pages. Creases, stamps, steep angles and second pages were not tested.
- Run on 21 Dec on a local build with the switch on: `SMOKE_OCR=1 npm run smoke:import` passed, and three scans imported at 390px with their warnings and no sideways scroll. `npm run smoke:review` (5A and 5B screens, 390px): 72 of 72 after one stale expectation was fixed on `import-5b`.
**Suggested commit:** test(import): OCR checks on five synthetic scans, with size, time and memory (5C checks, held)

## [2026-12-20 23:30] Import 5B: two columns are read as two columns (NOT released: draft PR on top of 5A, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec after 5A (silent wrong 55 to 0, two-column still 44% right). Read a PDF with a sidebar column by column, read Word tables and text boxes in reading order, keep 5A's marks, and fall back to the old reading plus 5A's warning where the layout cannot be read safely.
**Files:**
- new: `lib/importers/pdfColumns.ts` (`readColumns()`: gutter detection, "none" / "split" / "unsure"), `lib/importers/docxLayout.ts` (`readDocxLayout()`, `coversText()`), `lib/importers/columns.test.ts` (21 tests), `scripts/make-accuracy-fixtures.mjs` and six files with answer keys in `__fixtures__/import-accuracy/` (two-column PDF, Canva-style PDF, three-zone PDF, dates at the right margin, Word layout table, Word text boxes), `docs/import-5b-2026-12.md`.
- edited: `lib/importers/pdfAdapter.ts` (`columns` option, passed only by the builder import; `ExtractedPdf.columns`), `lib/importers/docxAdapter.ts` (`layout` option, passed only by the builder import), `lib/importers/docxParts.ts` (`readDocxDocumentXml()`), `lib/importers/adapter.ts` (`layout.columns`), `lib/importers/textParser.ts` ("Contact" is a section and its lines are contact details wherever it stands; place names match whole words; `isColumnAnchorLine()`), `lib/importers/reviewFlags.ts` (`name_missing`; "only a school or only a qualification" sits on the entry), `components/import/MappingReview.tsx` (one line in the banner when columns were read), `lib/analyticsEvents.ts` (`columns_read`), `scripts/import-accuracy.cjs` (reads real PDF and Word files, prints parse time), `scripts/import-review-smoke.mjs` (six 5B cases), `CLAUDE.md`, `docs/analytics-events.md`.
**Notes / risks / follow-up:**
- Corpus, 13 files and 334 fields, 5A branch against this one: right 214 (64%) to 256 (77%); two-column PDF 48% to 96%, Canva-style 28% to 88%, Word table 73% to 92%, Word text boxes 57% to 96%; silent wrong 0 and 0; false flags 6 to 3; clean 100%; the seven text rows unchanged. Parse time unchanged within a millisecond.
- The ATS checker is NOT changed: both new readings are options only the builder import passes. The same file is now read better by the import than by the checker. Owner's decision.
- The 11 readable PDFs in `__fixtures__/import/` give byte-identical text with column reading on. `DUMP=1 npm run test:parser` before and after: three values changed, all three were wrong before ("CONTACT" unplaced, "Nationality: Indian" and "Jordanian" as locations).
- The new files are made by us, not real Canva exports. Not run: `smoke:review` (the local server needs an approval at the computer).
- Stacked on `import-5a`: merge 5A first, or both together.
**Suggested commit:** feat(import): read a sidebar PDF column by column and Word tables and text boxes in reading order (5B, held)

## [2026-12-20 19:30] Import 5A: the review says where it is not sure (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec. The import audit scored two-column CVs 2 of 10 with nothing on the screen to say so. 5A is the trust shell: marks with reasons, a way to move what landed in the wrong section, an accurate banner, a two-column warning, unplaced text with a copy button. Not a better parser (that is 5B, proposed only).
**Files:**
- new: `lib/importers/reviewFlags.ts` (field and file flags, closed lists of reasons, `uaeDetailsFound()`), `lib/importers/moveEntry.ts`, `lib/importers/reviewFlags.test.ts` (24 tests for both), `__fixtures__/import-accuracy/` (seven made-up CVs with answer keys), `scripts/import-accuracy.cjs` (`npm run accuracy:import`), `scripts/import-review-smoke.mjs` (`npm run smoke:review`), `docs/import-5a-2026-12.md` (the before/after table and the 5B / 5C proposal).
- edited: `components/import/MappingReview.tsx` (flags under fields and on cards, "Move to…" with Undo in the footer, the banner, file warnings first, the unplaced block with its copy button), `lib/importers/textParser.ts` (`looksInterleaved()`, `uaeRaw`, "Licences and Certifications" is a heading), `lib/importers/adapter.ts` (`uaeRaw`, `layout`), `lib/data/uaeOptions.ts` ("heavy vehicle (No. 4)" is no longer "no licence"), `lib/analyticsEvents.ts` + test (`import_review_action`), `package.json`, `CLAUDE.md`, `docs/analytics-events.md`.
**Notes / risks / follow-up:**
- Corpus, 188 fields: right 133 to 136; wrong with nothing said 55 to 0 (22 marked on the field, 30 under a warning about the whole file); 2 false flags, both "your CV says X, we matched it to Y", kept on purpose.
- `import_review_action` is NOT in GTM. It is added only at release, on the owner's yes.
- Not changed: the checker's AI prompt still writes "YYYY-01" for a year alone (the brief rules out checker changes). The review marks such a date. Changing the prompt is the owner's decision.
- Not run when this entry was written: `smoke:review` (the browser check and the 390px pictures). The local server needed an approval at the computer. tsc, lint (11), `npm test` (6 suites), `next build` passed.
- The headline's old hint ("Seeded from your most recent role") is gone: the same thing is now said as a mark, and only when the file had no headline.
**Suggested commit:** feat(import): review marks what it is not sure of, move an entry with Undo, two-column warning (5A, held)

## [2026-12-22 06:15] Bullet coach check: the build it needs is the first line of its header

**Goal:** second merge rehearsal (22 Dec): the check was run on a build without AI fixes and four checks failed. The header already named the build further down; it now says so first, with the switch-off way to run it.
**Files:**
- - edited: `scripts/bullet-coach-smoke.mjs` (a comment).
**Notes / risks / follow-up:**
- - A comment only. Typecheck clean, lint at the cap, all 6 suites pass. Not re-run in a browser on this branch: on the combined tree it passed with the right build (116 checks).
**Suggested commit:** docs(coach): say first which build the bullet-coach check needs
## [2026-12-20 23:55] Experience 4B: tips under a bullet, improve-this-bullet, examples, number chips; JD Match states no uplift (branch `experience-4b` on `base-3b-4a`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec. Part A: remove every percentage that reads as a promise from the JD Match coach and gaps. Part B: on the Experience step, an inline tip on a weak bullet (dismissible, never blocks), an AI rewrite of the actual bullet with 3B's guards (Accept replaces, Edit, exact Undo, "How many?" boxes), example bullets on the first job with no made-up figures, and chips that insert the person's own number only.
**Files:**
- new: `lib/bulletCoach.ts`, `lib/bulletCoach.test.ts`, `components/builder/BulletCoach.tsx`, `scripts/bullet-coach-smoke.mjs` (`npm run smoke:bullet-coach`), `docs/experience-4b-2026-12.md`.
- edited: `components/builder/steps/ExperienceStep.tsx` (the tip under each bullet, the examples on the first job), `components/jdmatch/JdCoach.tsx` (the "+N%" chip is now the kind of requirement), `app/globals.css` (`.ff-bullet-coach*`), `lib/analyticsEvents.ts` (`bullet_coach_action`), `package.json`, `docs/analytics-events.md`, `CLAUDE.md`.
- the base branch `base-3b-4a` is the merge of `checker-3b` and `experience-4a` and nothing else (three conflicts, all "keep both": `CLAUDE.md`, this file, `lib/analyticsEvents.test.ts`).
**Notes / risks / follow-up:**
- NOT released. Release order: 3A (#83), 3B (#96), 4A (#85), then this, each on the owner's yes after the 28 Dec read.
- "Improve this bullet" is behind `NEXT_PUBLIC_AI_FIXES` (off), with 3B's release list. The tips, examples and number chips are NOT behind a switch: they go live with the merge. They send nothing.
- The cost log label is `fix_rewrite`, shared with 3B, so the log cannot tell the fix queue from the Experience step. A second label is a migration and the owner's call.
- The tip can change the height under a bullet while the person types (it follows the value). It never appears or goes on blur, so a click on Continue is not moved; `smoke:builder` and `smoke:experience` pass.
- Browser: `smoke:bullet-coach` 116 checks with the switch on, 62 without; `smoke:experience` 105, `smoke:fix-rewrite` 120, `smoke:queue` and `smoke:builder` pass on this branch. The AI route is answered by the check itself. No real screen reader, no real phone.
- Not done: the Projects step's bullets get no tip. The existing tip box ("Start each line with an action verb…") and the "Need ideas?" panel are unchanged.
- Expected conflicts: `ExperienceStep.tsx` and `app/globals.css` with the seniority layer (#94); `lib/analyticsEvents.ts`, `package.json`, `CLAUDE.md`, this file with several held drafts.
**Suggested commit:** feat(experience): tips under a bullet, improve-this-bullet, examples and number chips; JD Match states no uplift (4B, held)
## [2026-12-22 05:50] Checker 3C check: the sign-in question is set apart, and nothing sent carries the score

**Goal:** second merge rehearsal (22 Dec): with Karak Credits on, the report's dashboard link asks GET /api/account who is signed in, and this branch's check "sharing sends nothing to any API" failed on it.
**Files:**
- - edited: `scripts/report-share-smoke.mjs`.
**Notes / risks / follow-up:**
- - The check script only; no product file. A bare GET to `/api/account` (no query, no body) is not counted as sharing; anything else to that route still is. A new check reads every request to our routes and fails if one carries the shared string, the report id, the score or a personal detail.
- `smoke:report-share` passes here with the switch on (52 checks, 0 failed; was 50). On this branch no sign-in question is asked (no Karak), so the exclusion itself was exercised only on the combined tree of the rehearsal.
**Suggested commit:** test(checker): 3C share check sets the sign-in question apart and proves nothing leaks
## [2026-12-22 00:30] Checker 3C: self-reported label, one way to share, no email-a-report

**Goal:** owner's decisions of 21 Dec on held draft #104: the shared score is called self-reported, the old Share report button gives way when the score-only share is on, and the email-a-report box and its switch are removed. Still held, switch off.
**Files:**
- - edited: `components/resume-checker/SharedSummaryView.tsx`, `ShareWithoutCv.tsx`, `app/resume-checker/shared/page.tsx`, `app/resume-checker/report/[reportId]/page.tsx`, `lib/config/checkerShare.ts`, `lib/analyticsEvents.ts`, `lib/resumeChecker/sharedSummary.test.ts`, `scripts/report-share-smoke.mjs`, `.env.example`, `docs/checker-3c-2026-12.md`.
**Notes / risks / follow-up:**
- - The old Share report button is removed only where the switch is on. With the switch off it stays, so production is unchanged until the owner switches 3C on.
- `NEXT_PUBLIC_REPORT_EMAIL`, `ReportEmailLater` and the `email_interest` word are gone; a test fails if any comes back.
- `report_share_action` carries one parameter, `action`, from a closed list of seven words, and now refuses a word that is not on it. No score, id or address.
- Browser, desktop and 390px: 50 checks with the switch on, 8 with it off (old button present, shared page 404, no email field); `smoke:queue` passes. Not checked on a real phone.
**Suggested commit:** feat(checker): 3C shared score is self-reported, one share path, no email box
## [2026-12-21 03:00] Checker 3C: share a score without the CV, report PDF, email box as a screen only (branch `checker-3c` on `checker-3b`, DRAFT, both switches off)

**Goal:** owner's unattended queue, item 5: a redacted shareable report (no name, contact detail or CV text in the link), a report PDF download, and an optional email-after-value screen with no sending behind it.
**Files:**
- new: `lib/resumeChecker/sharedSummary.ts` (+ test), `lib/config/checkerShare.ts`, `components/resume-checker/ShareWithoutCv.tsx`, `SharedSummaryView.tsx`, `ReportPdf.tsx`, `app/resume-checker/shared/page.tsx`, `scripts/report-share-smoke.mjs`, `docs/checker-3c-2026-12.md`; edited: the report page, `lib/analyticsEvents.ts`, `.env.example`, `package.json`.
**Notes / risks / follow-up:**
- NOT released; `NEXT_PUBLIC_CHECKER_SHARE` and `NEXT_PUBLIC_REPORT_EMAIL` are off everywhere. Nothing is stored or sent by either: the summary travels in the link's fragment and the PDF is made in the browser. The email box never sends and says so; switching it on without a backend would be showing a feature that does not exist. A shared link never expires and can be hand-made with any score: the page calls it a shared score, not a verified one. `report_share_action` is in no GTM trigger.
**Suggested commit:** feat(checker): share a score without the CV, and a report PDF (3C, held, off)
## [2026-12-20 23:30] Checker 3B: AI-guided fixing, the report's job panel, "Not mine" and an exact Undo (branch `checker-3b` on `checker-3a`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec. On top of 3A's fix queue: an AI rewrite of the person's own bullet per finding (Accept, Edit, Skip, Undo, "How many?" boxes, Accept never blocked, no invented figures, employers or dates), a summary rewrite from the person's facts only, a target role and optional job ad on the report with a keyword heatmap, never offering again what the person said is not true, tailoring with an exact Undo of the main CV, the anonymous cost log on every call, and consent before the first call.
**Files:**
- new: `lib/fixRewrite/shared.ts`, `prompt.ts`, `reply.ts`, `fixRewrite.test.ts`; `app/api/fix-rewrite/route.ts`; `hooks/useFixRewrite.ts`; `components/builder/FixRewrites.tsx`; `lib/externalWrite.ts`; `lib/config/aiFixes.ts` (`NEXT_PUBLIC_AI_FIXES`, off); `components/resume-checker/ReportJobTarget.tsx`; `lib/jdMatch/locations.ts`, `roleWords.ts`, `carry.ts`, `declined.ts`, `threeB.test.ts`; `scripts/fix-rewrite-smoke.mjs` (`npm run smoke:fix-rewrite`), `scripts/fix-rewrite-eval.mjs`; `supabase/migrations/20261220_ai_usage_fix_rewrite.sql`; `docs/checker-3b-2026-12.md`.
- copied byte-identical from `seniority-layer` (PR #94) so the two merge cleanly: `lib/ai/placeholders.ts`, `lib/ai/resolvePlaceholders.test.ts`, `components/ai/NumberFills.tsx`, the `.ff-number-fill` block of `app/globals.css`.
- edited: `components/builder/FixQueuePanel.tsx`, `ImportFromReportBanner.tsx`, `steps/ExperienceStep.tsx`, `steps/SummaryStep.tsx`; `components/jdmatch/JdMatchPanel.tsx`, `JdCoach.tsx`, `JdHeatmap.tsx`; `hooks/useJdMatch.ts`; the report page; `lib/analyticsEvents.ts`, `lib/server/aiUsage.ts`, `lib/store/cvStore.ts`, `startOver.test.ts`, `supabase/migrations/20261211_ai_usage.sql` (the label list), `.env.example`, `package.json`, `docs/analytics-events.md`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released and not to be merged before the owner's yes after the 28 Dec read, and after 3A (#83). The AI rewrites are behind `NEXT_PUBLIC_AI_FIXES`, off everywhere: it is the fifth feature that sends CV text to a server, so it also needs the privacy policy on www to name it (not written) and the new migration applied.
- Not behind the switch, because they send nothing new: the report's job panel, the place filter (JD Match's match score no longer counts "Dubai" or "UAE" as a requirement, so scores on ads that named a place can move up a little), "Not mine", the ad carried to JD Match, and the Undo after "Accept all".
- Real-model run on made-up CVs (18 calls, USD 0.0034): about USD 0.0002 a call; a whole fix session on the weak-bullets CV USD 0.0023. The first run found every summary cut off at 600 tokens; the limits are now 1,500 / 3,000 and the second run had none. 18 calls are a smoke test, not a rate.
- Browser: `smoke:fix-rewrite` 120 checks with the switch on, 46 without; `smoke:queue` and `smoke:builder` pass. The browser check answers the AI routes itself. No real screen reader, no real phone.
- The check found one real fault before release: an accepted line jumped to the end of the list; the list now stays in the CV's order.
- No rubric change, no score change, the checker's parse prompt untouched. The JD Match coach still shows its "+N%" beside a gap (there before; the owner's call).
- Expected conflicts when the held drafts merge: `COWORK_CHANGELOG.md` with all of them; `lib/analyticsEvents.ts`, `package.json` and `CLAUDE.md` with several; `JdMatchPanel.tsx` with share-first (#95); `ExperienceStep.tsx` with 4A (#85) and the seniority layer (#94).
**Suggested commit:** feat(checker): AI rewrites in the fix queue, a job panel on the report, "Not mine" and an exact Undo (3B, held)
## [2026-12-20 23:58] Education step: parity with the Experience step (branch `education-4a` on `experience-4a`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec, Part B. Labels and wording as 4A, month and year, "Swap the dates" on reversed dates, empty cards ignored, toasts above Continue; the achievement optional with a gentle prompt that never blocks; emirate / city suggestions with free text.
**Files:**
- new: `lib/utils/educationEntries.ts` (+ test), `scripts/education-smoke.mjs` (`npm run smoke:education`), `docs/education-parity-2026-12.md`.
- edited: `components/builder/steps/EducationStep.tsx`; `lib/types/cv.ts` and `lib/schemas/cvSchemas.ts` (`education[].location`, optional); `lib/utils/education.ts` (`schoolLine()`); the 13 template files, `components/pdf/CVDocument.tsx` and `lib/utils/docxExport.ts` (print the school through `schoolLine()`); `lib/validation/cvRequirements.ts` ("Start date is still empty"); `lib/analyticsEvents.ts` (`builder_education_action`); `scripts/builder-smoke.mjs` (new labels); `package.json`.
**Notes / risks / follow-up:**
- NOT released: after 4A (#85), on the owner's yes after the 28 Dec read.
- No validation rule changed for a started entry (qualification, school, start date). What changed is that an untouched card is no longer judged, and is removed with an Undo.
- The city is a new stored field printed by every renderer. With no city nothing prints differently. The import does not fill it.
- Conflicts to expect: the describe addendum (#93) in `EducationStep.tsx` and `cvRequirements.ts` (it changes the date rule); the seniority layer (#94) and fictional samples (#92) touch the template files, on other lines; `lib/analyticsEvents.ts`, `package.json` and this file with several.
- Browser: `smoke:education` 69 checks (1280 and 390 px), `smoke:experience` 105, `smoke:builder`. No real phone or screen reader.
**Suggested commit:** feat(education): labels, month and year, swap, empty cards ignored, optional achievement and a city (held)
## [2026-12-20 19:30] Experience step 4A: empty roles, labelled messages, month and year, one AI button (branch `experience-4a`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec. 19.3% of people are lost between the Experience and Education steps (1,015 to 819). No-regret friction only; no coaching (4B), no restructure (4C), no AI prompt change. **Held: not to be merged or deployed before Abdullah approves after the 28 Dec read of Step 1 experiment 1B.**
**Files:**
- new: `lib/utils/experienceRoles.ts` (+ test, 22): what Continue does with the roles. `components/forms/MonthYearField.tsx`: the date as a month list and a year box. `lib/toastPlacement.ts` (+ test, 8): where the toast stack sits. `scripts/experience-smoke.mjs` (`npm run smoke:experience`, 105 checks).
- edited: `components/builder/steps/ExperienceStep.tsx` — its own rule in place of the shared zod schema; labels from one list with "required" / "optional"; Continue takes untouched cards off the list with an Undo toast; the dates; "Swap the dates"; one AI button; Accept / Edit / Reject in words.
- edited: `lib/utils/format.ts` (`formatDateRange` never prints a range backwards), `lib/utils/dateOrder.ts` (+ tests: `readMonthYear`, `writeMonthYear`, `isPresentWord`), `components/ui/Toaster.tsx` (lifted above the Continue bar, the view pill and the cookie banner), `components/builder/BuilderShell.tsx` (a field that has the keyboard is checked again when the window changes height), `lib/analyticsEvents.ts` (+ test), `app/globals.css`, `scripts/builder-smoke.mjs` (the start date is a list and a box now), `docs/analytics-events.md`, `CLAUDE.md`, `package.json`.
**Notes / risks / follow-up:**
- **Found while building, each fixed here:** an empty achievement row stopped Continue with no message drawn anywhere; the messages said "Role is required" and "Start date is required" on fields labelled "Job title" and "Start"; with the keyboard up, the field being typed in could sit under the Continue bar or below the window.
- **What Continue asks is unchanged in substance:** a role with something in it still needs a job title, a company, a start date and one achievement. What changed: an untouched card is never judged, every message is drawn, and each starts with its field's label.
- **Dates.** What is stored is the same string as before ("Mar 2021", or "2021"). An older or imported date in words the list cannot hold ("Summer 2019") is shown as text and left alone; "Type it instead" keeps free text possible. Half a year is never stored.
- **A reversed range.** The prompt offers "Swap the dates"; nothing is blocked. Until it is fixed, every template, the PDF and the Word file print the earlier date first. That applies to Education's years as well, since they print through the same function. Dates that cannot be read print as typed.
- **Deviations, for the owner:** (1) the Education step keeps its "Start year" / "End year" text boxes and has no "required" marks yet; (2) "Present" is the existing "I currently work here" tick, and "Present" typed as an end date is kept as text, not turned into the tick; (3) "one achievement" is still required of a role, now with a visible message that also points to "Skip for now"; making it optional is a product call; (4) "Skip for now" does not remove empty cards (they do not print).
- **Analytics.** One new event, `builder_experience_action` (`action`, and `error_reason` on a stopped Continue), closed lists only. Before release it needs a GTM trigger and tag; no new variable (`action` and `error_reason` exist). Not added on purpose: nothing goes live before approval.
- **Checks.** `tsc`, lint (11, the cap), `npm test` (6 suites). On a production build: `smoke:experience` 105, `smoke:builder` 68, `smoke:import` 79, `smoke:pdf`. The keyboard is not a real one: the check cuts a 390 px window from 844 px to 460 px tall after the field is tapped. Not tried on a real phone.
- Pictures: `_cowork/experience-4a-2026-12-20/` in the parent folder.
**Suggested commit:** feat(builder): Experience step 4A: empty roles removed with Undo, labelled messages, month and year dates, one AI button
## [2026-12-22 05:35] Tools check: accepts the import button under either name

**Goal:** second merge rehearsal (22 Dec): guided start (#91) names the empty-CV import button "Import my CV"; this branch's browser check waited for the old name on the JD Match path and timed out on the combined tree.
**Files:**
- - edited: `scripts/tools-6c-smoke.mjs` (one locator).
**Notes / risks / follow-up:**
- - The check script only; no product file. `smoke:tools` passes here (84 checks, 0 failed). Typecheck clean, lint at the cap, all 6 suites pass.
- Not changed here: the same check's "Build my CV" names, which the CTA pass (#101) renames; that is fixed at #101's own merge.
**Suggested commit:** test(tools): the tools check accepts either name of the import button
## [2026-12-20 23:59] Free tools 6C: cover letter from a typed summary, JD Match landing, every tool ends with build / check and a copy (branch `tools-6c` on `carry-6b`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec, Part A (free tools: 354 sessions, 0 exports). No dead ends in the app's tools: a cover letter without a CV, a JD Match first screen that explains itself and takes a CV three ways with a made-up example, the same build / check pair and a copy of the result at the end of every tool, working links, categorical analytics and nothing personal in an address.
**Files:**
- new: `lib/coverLetter/standalone.ts` (+ test); `components/jdmatch/JdLanding.tsx`; `lib/jdMatch/sample.ts`, `returnToMatch.ts`, `resultText.ts`, `landing.test.ts`; `lib/jdMatch/carry.ts` (byte-identical copy of 3B's); `components/ui/BuildCheckPair.tsx`; `scripts/tools-6c-smoke.mjs` (`npm run smoke:tools`); `docs/tools-6c-2026-12.md`.
- edited: `components/coverletter/CoverLetterPanel.tsx`, `components/linkedin/LinkedinMessagePanel.tsx`, `components/jdmatch/JdMatchPanel.tsx` (the landing replaces `JdEmptyGuide`; copy result and the pair at the end), `components/builder/BuilderShell.tsx` (back to JD Match after an import that started there), `scripts/carry-smoke.mjs` and `scripts/account-smoke.mjs` (new wording), `package.json`, `docs/analytics-events.md`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released: after 6B (#86 with site #69), on the owner's yes after the 28 Dec read.
- The cover letter's typed summary is a new way into an existing AI route. It is said above the button and contact details are removed in the browser, but the privacy policy on www should name it before release (not written). No switch was added: the cover letter is already live and the route is unchanged.
- No change on www: its four tools already end with the pair and a copy button since 6A.
- Browser: `smoke:tools` 84 checks (1280 and 390 px), `smoke:builder`, `smoke:import`. `smoke:carry` and `smoke:account` were edited for the new screens and not run.
- Conflicts to expect: `JdMatchPanel.tsx` with 3B (#96) and share-first (#95); `CoverLetterPanel.tsx` with share-first; `BuilderShell.tsx` with several; `package.json`, `CLAUDE.md` and this file with most.
**Suggested commit:** feat(tools): cover letter from a summary, JD Match landing with an example, build / check pair on every tool (6C, held)
## [2026-12-20 23:00] Context carry 6B: what a page of www may hand to the builder (branch `carry-6b`, DRAFT, not merged)

**Goal:** owner + Muse brief of 20 Dec, Part B. Someone who worked out a notice period, read a CV example or typed their name into the resignation letter arrived at an empty builder. **Held: not to be merged or deployed before Abdullah approves after the 28 Dec read of Step 1 experiment 1B.** The site half is the draft PR on `makemycv-site` (`carry-6b`); the two go out together.
**Files:**
- new: `lib/carry.ts` (+ test, 19): the closed list of words, the message check, what is filled and what is never replaced. `components/builder/CarryIntake.tsx`: reads the word, asks the opening tab, writes to the store, says what it did. `scripts/carry-smoke.mjs` (`npm run smoke:carry`, 63 checks).
- edited: `components/builder/BuilderShell.tsx` (mounts the intake), `components/coverletter/CoverLetterPanel.tsx` (no CV: "Build your CV first" with Build and Import at the same weight; this is item 2 of 6A, which is an app change), `package.json`, `CLAUDE.md`.
**Mechanism (for the PR and for anyone changing it):**
- **Nothing personal** (a notice period of 14, 30, 60 or 90 days; one of ten example job titles; the city Dubai): one word in the address, `?carry=<word>`, from a closed list. Any other word is ignored. The word is removed from the address as it is read; it is not in `KEPT_QUERY_KEYS`, so analytics never sees it.
- **Personal** (the name, job title and company typed into the resignation letter): never in an address, a cookie, storage or a request. The letter page opens the builder itself with `?carry=letter`; the builder asks the tab that opened it; that tab answers with `postMessage` addressed to this app's origin. The builder accepts an answer only from `https://www.makemycv.ae` or `https://makemycv.ae` and only from the tab that opened it. Each field is cut to 80 characters and passed through the builder's own filter for that field.
- **What is done with it:** a value goes only into an EMPTY field; nothing on a CV is replaced. A toast says what was added, with Undo. No analytics event is fired by the intake.
**Notes / risks / follow-up:**
- `smoke:carry` runs both projects' production builds at their real addresses (requests to www and app are answered by the local builds), on a 390 px phone: seven paths, plus a page on another origin that offers details and is ignored, plus the privacy checks (nothing typed in any address requested, any cookie or any analytics event).
- **JD Match (item 4):** the site's "Build & match" now opens the app's JD Match screen. With a CV in the browser that is the box where the job is pasted; with none it still says "First, you'll need a CV to match". Letting someone paste the job before they have a CV is a larger change and is not built.
- The letter page opens the builder WITHOUT `noopener`, on purpose: the builder has to be able to ask it.
- A role added to the examples on www needs a line in `CARRY_ROLES`, or its button opens the builder with nothing carried.
- The job title from the letter goes on the first role card, not into the headline: it is the job being left.
- Checks: `tsc`, lint (11), `npm test` (6 suites); on production builds `smoke:carry` 63 and `smoke:builder` 68. Pictures: `_cowork/carry-6b-2026-12-20/`.
**Suggested commit:** feat(carry): take a notice period, an example's job title, a city or the letter's details into the builder
## [2026-12-20 21:30] Describe addendum: date of birth, unplaced sentences, section state, "1 role has" (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec. Four faults seen on the describe path: a typed date of birth vanished without a word; "We couldn't place this" never appeared; imported sections read "not started" and the download said "2 required details missing" with the jobs and the degree present; "1 role have no bullets".
**Files:**
- new: `lib/describe/leftovers.ts` + test (`readBirth()`, `unplacedSentences()`, `withLeftovers()`), `scripts/describe-leftovers-smoke.mjs` (`npm run smoke:describe-leftovers`), `docs/describe-addendum-2026-12.md`.
- edited: `hooks/useDescribeCv.ts` (the draft gains the date of birth and the unplaced sentences, read in the browser), `components/import/MappingReview.tsx` (two "not imported" sentences; the unplaced list's line speaks of what was typed), `lib/importers/adapter.ts` (`viaDescription.notImported`), `lib/validation/cvRequirements.ts` (a degree needs one year, in either box; `sectionHasContent()`), `lib/schemas/cvSchemas.ts` and `components/builder/steps/EducationStep.tsx` (the same rule on the step), `components/builder/BuilderShell.tsx` (a required section with content is never "not started"), `lib/scoreEngine.ts` (the sentence's verb), `package.json`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- Root causes are in the doc. In short: the degree's single year sat in the end-year box while the rule read only the start-year box (a false "missing"); the job really had no dates (a true "missing"), but an imported section was labelled as never started.
- The Education step's Continue now accepts an end year alone. Nothing that passed before fails.
- The score rubric is not touched: one string in `scoreEngine.ts` changed its verb.
- What is sent to the AI service is unchanged.
- Likely text conflict with 5A (#87) in `MappingReview.tsx`.
- Checks: tsc, lint 11, `npm test`, build, `smoke:describe-leftovers` 19 of 19 at 390px, `smoke:builder`.
**Suggested commit:** fix(describe): show the date of birth, list unplaced sentences, honest section state, "1 role has" (held)
## [2026-12-22 06:05] Guided start check: two waits so it reads a settled page

**Goal:** second merge rehearsal (22 Dec): `smoke:start` failed 3 checks in one run of three on the combined tree and passed the other two. It measured a card while the form was still scrolling, and wrote a test CV while the builder's own delayed save was still pending.
**Files:**
- - edited: `scripts/start-smoke.mjs` (two waits, each with its reason).
**Notes / risks / follow-up:**
- - The check script only; no product file and no change to what is checked. Three runs in a row here: 78 checks, 0 failed, each time. Typecheck clean, all 6 suites pass.
- Lint is at 10 warnings on this branch (the cap is 11): the cap is to be lowered to 10 in the wave that merges it, as the repo rule asks.
**Suggested commit:** test(start): two waits so the guided-start check reads a settled page
## [2026-12-21 06:30] Guided start: three start cards, four parts, a score that waits (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec: starters keep 75 to 89%, and the non-import 49% includes people who do nothing. Make the first screen offer the ways in, describe the journey as four parts, stop judging an empty CV with a number, and bring the "required" labels in line with 1B.
**Files:**
- new: `components/builder/StartCards.tsx`, `components/builder/ScoreBasics.tsx`, `lib/startPaths.ts`, `lib/builderPhases.ts`, `lib/scoreReadiness.ts`, `lib/startPaths.test.ts`, `lib/builderPhases.test.ts`, `scripts/start-smoke.mjs` (`npm run smoke:start`), `docs/guided-start-2026-12.md`.
- edited: `components/builder/steps/PersonalStep.tsx` (cards for an empty CV, "needed on your CV", chip taps counted), `components/builder/StepBeads.tsx` and `StepHeader.tsx` (parts), `components/builder/ScoreChip.tsx`, `BuilderShell.tsx` and `steps/ReviewStep.tsx` (the list until the basics are in), `components/forms/Field.tsx` (`needed`), `app/globals.css`, `lib/analyticsEvents.ts` (four words on `builder_step1_action`), `lib/scoreEngine.test.ts` (the pinned strings), `scripts/builder-smoke.mjs`, `import-smoke.mjs`, `describe-smoke.mjs`, `perf-measure.mjs` (the import control's name), `package.json` (lint cap 11 to 10), `CLAUDE.md`, `docs/analytics-events.md`.
**Notes / risks / follow-up:**
- `lib/scoreEngine.ts`, `personalSchema` and every validation rule are untouched. The checker and JD Match are untouched.
- The times on the cards are estimates, not measurements.
- On a phone the name field now starts about a screen down, under the cards.
- It changes the screen 1B measures: not before the 28 Dec read.
- `smoke:start` 78 of 78 (desktop and 390px, keyboard, accessibility tree, axe); `smoke:builder` and `smoke:import` pass. `smoke:describe` not run. No real screen reader.
- Conflicts with held drafts: one line of `CLAUDE.md` with 3A and with 4A; 5A's review smoke needs one word.
**Suggested commit:** feat(builder): guided start cards, four-part progress, score after the basics, "needed" wording (held)
## [2026-12-22 05:00] Seniority layer: its summary table is exported as STAGE_SUMMARY_GUIDANCE

**Goal:** second merge rehearsal (22 Dec): checker 3A exports a sentence called SUMMARY_GUIDANCE and this branch exported a per-stage table under the same name, so the Summary step did not compile once both were merged. A rename only.
**Files:**
- - edited: `lib/seniority.ts`, `components/builder/steps/SummaryStep.tsx`, `lib/seniorityLayer.test.ts`.
**Notes / risks / follow-up:**
- - No behaviour change: the same table, the same line on the Summary step. Typecheck clean, lint at the cap, all 6 suites pass. Not re-run in a browser: an identifier rename the compiler checks.
**Suggested commit:** refactor(seniority): export the per-stage summary table as STAGE_SUMMARY_GUIDANCE
## [2026-12-20 23:45] Seniority layer: accept without a number, career stage, Board & Advisory, longer notice, print switches (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec. An AI bullet could not be accepted until its `{{number}}` was filled; the builder assumed a mid-level professional; there was no Board section; notice stopped at 90 days; date of birth, nationality and photo printed without being asked.
**Files:**
- new: `lib/seniority.ts`, `lib/utils/board.ts`, `lib/utils/printChoice.ts`, `hooks/useSeniority.ts`, `components/ai/NumberFills.tsx`, `components/builder/BoardRolesEditor.tsx`, `lib/seniorityLayer.test.ts`, `lib/ai/resolvePlaceholders.test.ts`, `scripts/seniority-smoke.mjs` (`npm run smoke:seniority`), `docs/seniority-layer-2026-12.md`.
- edited: `lib/ai/placeholders.ts` (`resolvePlaceholders()`, `dropPlaceholders()`; the shared pattern no longer remembers its position), `components/builder/steps/ExperienceStep.tsx` and `components/AIResultsModal.tsx` ("How many?" boxes, Accept always available), `components/builder/steps/PersonalStep.tsx` (career stage row, chips by stage), `SummaryStep.tsx`, `ReviewStep.tsx` (advice by stage), `UAEEssentialsStep.tsx` (print switches, the note), `components/builder/PhotoUpload.tsx` (an upload no longer switches the photo on), all 13 files in `lib/templates/`, `components/pdf/CVDocument.tsx` and `lib/utils/docxExport.ts` (Board & Advisory through the Projects block), `lib/types/cv.ts`, `lib/schemas/cvSchemas.ts`, `lib/data/roleFamily.ts` (Executive & General Management), `lib/data/uaeOptions.ts` (4 and 6 months notice), `lib/store/cvStore.ts`, `lib/utils/cvContent.ts`, `lib/validation/cvRequirements.ts`, `lib/analyticsEvents.ts` (`builder_layer_action`), `scripts/pdf-smoke.tsx`, `scripts/pdf-ops-check.mjs`, `scripts/builder-smoke.mjs`, `app/globals.css`, `package.json`, `CLAUDE.md`, `docs/analytics-events.md`.
**Notes / risks / follow-up:**
- `lib/scoreEngine.ts` is not touched. The stage changes advice and examples only.
- "Off by default" is for what is newly typed or uploaded. A saved CV and an imported file keep printing what they printed.
- Board & Advisory prints just before Projects, with a seat's dates in its title line.
- `builder_layer_action` is NOT in GTM. Add it only at release.
- Conflicts: 4A (#85) in `ExperienceStep.tsx`, `analyticsEvents.ts`, `package.json`; 6B (#86) in `package.json`. 5A's "Move to…" needs `board` added at merge.
- Checks: tsc, lint 11, `npm test`, build, `smoke:pdf` (14 of 14 with board seats), `smoke:seniority` 84 of 84 at desktop and 390px, `smoke:builder`. The AI route was mocked.
**Suggested commit:** feat(builder): accept AI text without a number, career stage, Board & Advisory, longer notice, print switches (held)
## [2026-12-21 01:30] Share first: the card after a download leads with the file (NOT released: draft PR, waits for the owner after the 28 Dec read)

**Goal:** owner + Muse brief of 20 Dec. After a download the card led with an offer and had no Open, WhatsApp or Email; 34 shares in 30 days. Put the file's actions first, the offer below; add "Check this CV" without a re-upload and "Tailor for a job"; an opt-in "Email me this CV" only as far as it can be honest.
**Files:**
- new: `lib/shareCv.ts` + test, `lib/lastExport.ts`, `components/builder/ShareRow.tsx`, `scripts/share-smoke.mjs` (`npm run smoke:share`), `docs/share-first-2026-12.md`.
- edited: `components/builder/DownloadSupportCard.tsx` (confirmation and share row first, support line after), `hooks/useDownloadCV.ts` (`renderCvPdf()`; the export is remembered in memory), `lib/utils/docxExport.ts` (the same), `lib/store/cvStore.ts` (`reset()` forgets the remembered file), `components/builder/steps/ReviewStep.tsx` ("Check this CV in the ATS checker"), `components/resume-checker/UploadDropzone.tsx` (the handed-over CV, read only after a press), `components/jdmatch/JdMatchPanel.tsx` (no "Tailor" in its own card), `package.json`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- "Email me this CV" has NO backend and none was built: the UI sits behind `NEXT_PUBLIC_EMAIL_MY_CV` (off) and says nothing was sent. A real one is a privacy decision with a policy change.
- WhatsApp and Email open with one line naming the file; the person attaches it. "Share file" (phones) sends the file itself.
- Taps are `cta_click` with nine closed `cta_id` values: no GTM work.
- The card is taller, about half a phone screen.
- Checks: tsc, lint 11, `npm test`, build, `smoke:share` 52 of 52 (laptop and 390px, fallbacks), `smoke:builder`.
**Suggested commit:** feat(export): the card after a download leads with open, share and copy; check this CV without a re-upload (held)

## [2026-12-20 23:59] CTA pass: outcome-led wording on five app buttons (branch `cta-pass`, DRAFT, not merged)

**Goal:** owner's brief (unattended queue, item 2), app side.
**Files:**
- edited (words only): `components/builder/steps/ReviewStep.tsx` ("Download my CV — no watermark", "Tailor my CV to a job ad", "Write my cover letter"), `app/resume-checker/page.tsx` (the closing button: "See what ATS sees in my CV"), the "no CV yet" button on `/cover-letter`, `/linkedin-message` and `/jd-match` ("Build my UAE CV — free"), `scripts/builder-smoke.mjs` and `scripts/perf-measure.mjs` (the PDF button's new name).
- new: `scripts/cta-inventory.mjs` (lists every call to action of a rendered page, for this repo and the site), `docs/cta-inventory-2026-12.md`.
**Notes / risks / follow-up:**
- NOT merged. No event, id or destination changed: the app's click ids live in handlers, and none was touched.
- Deliberately not changed: "Continue →" and "Skip for now" (CLAUDE.md pins them and every browser check clicks them), the top bar's "Download" (one word in a crowded bar), "Download as Word" (one name in three places by rule), and "Import existing CV (PDF / DOCX)" on the first step: eleven browser checks and the held guided start (#91) depend on that name. Proposed wording for it is in the PR.
- Conflicts to expect: 6B / 6C (#86, #99) replace the "no CV yet" cards on the three tool pages; share-first (#95) and 4A stack edit `ReviewStep.tsx` near these lines.
**Suggested commit:** feat(cta): outcome-led wording on the Review step and the tools' empty states
## [2026-12-20 23:59] Checker: a year stays a year (no invented January) (branch `checker-year-only`, DRAFT, not merged)

**Goal:** owner's approved fix, brief of 20 Dec. The checker's parse prompt said "If only a year is given, use YYYY-01", so a CV that read "2019 - 2021" came back as "2019-01" to "2021-01": a January nobody wrote, shown on the report and carried into the builder.
**Files:**
- edited: `lib/resumeChecker/parseReply.ts` (the rule now reads: a year alone is written as YYYY, and no month, day or year is ever added; the example's education dates are years), `lib/resumeChecker/parse.ts` (runs the guard on every reply), `lib/describe/reply.test.ts` (one test).
- new: `lib/resumeChecker/datePrecision.ts` (a `YYYY-01` date is kept only when the CV's own text states January for that year), `datePrecision.test.ts` (11 tests), `scripts/checker-year-only-check.mjs` (manual, two real calls on made-up CVs).
**Notes / risks / follow-up:**
- NOT merged: on the owner's yes after the 28 Dec read. No rubric change. The made-up years-only CV scores 69 with the invented months and 69 with years.
- Real model, made-up CVs: the years-only CV came back as seven bare years; the CV that states "Jan 2020" kept `2020-01`. The guard changed nothing in either, which is what it should do when the prompt is obeyed.
- The guard judges January only, and only when the text writes the year in full. A CV that writes "Jan '19" keeps what the model returned.
- Describe and the browser's own import were checked for the same fault and do not have it: Describe's prompt says dates are copied as written and its reply reader drops a date that is not the person's own words (new test: an added "January" empties the date); the import reads dates out of the text and cannot add one (new test).
- Reports already stored keep their invented January until they expire (24 hours).
- Not checked: the other AI routes do not return dates.
**Suggested commit:** fix(checker): a year-only date stays a year
## [2026-12-22 05:10] Karak tests: source files are read with line endings normalised

**Goal:** second merge rehearsal (22 Dec): a test that reads CreditsPage.tsx and searches for a line break failed on a Windows checkout, where the file has CRLF. CI is Linux and never saw it.
**Files:**
- - edited: `lib/server/spendGate.test.ts`, `lib/payments/payments.test.ts`, `lib/credits/credits.test.ts` (the `read()` helper in each).
**Notes / risks / follow-up:**
- - Tests only; no product file changed. All 6 suites pass on a CRLF checkout; typecheck clean, lint at the cap.
- The drafts stacked on this one (#110, #111, #112) pick the change up when this branch merges; their own CI is Linux and is not affected meanwhile.
**Suggested commit:** test(credits): read source files with line endings normalised
## [2026-12-22 11:00] Karak Credits, part 5: a dashboard row on the post-download card, the price sentence on JD Match, and the list of what still blocks switch-on (branch `karak-finish` on `karak-nav`, DRAFT, switch OFF)

**Goal:** owner's brief of 22 Dec: signed-in Karak users see 'Go to my dashboard' on the card after a download; truthful price sentences for the www home card and JD Match's introduction; the Preview steps; the remaining blockers written down.
**Files:**
- new: `components/credits/TailorPriceLine.tsx`, `docs/karak-credits-part5-finish-2026-12.md`. Edited: `components/nav/DashboardLink.tsx` (a `row` variant), `components/builder/DownloadSupportCard.tsx` (one line, last in the card), `components/jdmatch/JdMatchPanel.tsx` (one line in the introduction), `lib/server/spendGate.test.ts` (84 tests; one count changed on purpose), `scripts/gates-smoke.mjs`, `docs/karak-preview-test-pack-2026-12.md`, `CLAUDE.md`. Site repo, separate held draft: `components/home/ApplyToJob.tsx`.
**Notes / risks / follow-up:**
- NOT released. The card's rotation is untouched (still one ask per export; `lib/exportAsks.ts` not edited); the new row is outside it and is drawn only for a signed-in person with the switch on. It is last in the card here because the share actions the brief places it under belong to held draft #95, which is not in this stack: when #95 merges the row moves under them. The card and the builder still import no credits code. The site sentence is untrue until the switch goes on and must be released with it, never before. Not checked on the real Preview.
**Suggested commit:** feat(credits): dashboard row after a download, the price on JD Match, and the switch-on blockers (held, off)
## [2026-12-22 09:00] Karak Credits, part 4: navigation between builder, dashboard, checker, JD Match and credits (branch `karak-nav` on `karak-polish`, DRAFT, switch OFF)

**Goal:** owner's brief of 22 Dec after his Preview retest: a signed-in person could not get from the builder to the dashboard, and the way back was unclear. A plain 'My dashboard' link in the builder and checker (no balance, no credits code), one nav on the dashboard and credits pages, the link beside the pill on the tool pages, and a tested round trip.
**Files:**
- new: `components/nav/DashboardLink.tsx`, `components/nav/AppNav.tsx`, `lib/config/dashboardNav.ts`, `docs/karak-credits-part4-navigation-2026-12.md`. Edited: one line each in `components/builder/BuilderShell.tsx`, `app/resume-checker/page.tsx`, `app/resume-checker/report/[reportId]/page.tsx`; the headers of `JdMatchPanel.tsx`, `CoverLetterPanel.tsx`, `LinkedinMessagePanel.tsx`; `CreditsPage.tsx` and `Dashboard.tsx` (the nav replaces 'Back to my CV' and the lone 'My main CV' button); `lib/server/spendGate.test.ts` (80 tests); `scripts/gates-smoke.mjs`; `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released. The pill decision stands: the builder and checker get a plain link, not a balance, and import no credits code (tested by listing the link's imports and following them two levels down). The link knows the Karak switch through one boolean, because the dashboard does not exist without it; with the switch off nothing is mounted. With it on the builder and checker make one new request, GET /api/account. Deviations: the post-download card is unchanged (its row order is the owner's and an exposure test depends on it); the builder's button is icon-only at phone widths and at 1280px, like its neighbours; no click event was added. Not checked on the real Preview.
**Suggested commit:** feat(nav): a plain My dashboard link in the builder and checker, and one nav across the Karak pages (held, off)
## [2026-12-22 07:00] Karak Credits: the pill stays out of the builder and checker (owner's decision); retest steps for the #110 Preview and the cleanup SQL (branch `karak-polish`, DRAFT #110, switch OFF)

**Goal:** owner's brief of 22 Dec: pill permanently out of the builder and ATS checker; confirm the Preview for #110; exact retest steps with the expected balances given his existing 12,000 test credits; cleanup SQL; checklist and PR updated.
**Files:**
- `docs/karak-preview-test-pack-2026-12.md` (the retest and the cleanup), `docs/karak-credits-part3-redesign-2026-12.md`, `docs/karak-credits-part2-2026-12.md`, `CLAUDE.md`. No code change.
**Notes / risks / follow-up:**
- The Preview for `karak-polish` exists and answers with the switch on and Ziina offered. Read from the database before the retest: 7 accounts, 1 paid test payment, 1 credit line of +12,000, 0 live payments. So signing in with the same address reads 12,000 before and 24,000 after a second Job Hunter purchase. The retest and the cleanup are the owner's to run; neither was run when this was written. The cleanup deletes whole tables' worth of rows and is only safe while every row is a test row.
**Suggested commit:** docs(credits): pill decision, the #110 retest steps and the cleanup SQL
## [2026-12-22 06:00] Karak Credits, part 3: pricing compare, thank-you screen, header balance, richer dashboard (branch `karak-polish` on `karak-gates`, DRAFT, switch OFF)

**Goal:** owner's brief of 22 Dec after his Ziina test payment succeeded: redesign pricing, post-payment, header balance and dashboard for delight and clarity, without touching checkout, ledger, gates, prices or spend values; honest copy; reduced motion; browser checks at both sizes.
**Files:**
- rewritten: `components/credits/CreditsPage.tsx`, `components/dashboard/Dashboard.tsx`. New: `components/credits/CreditsPill.tsx`, `app/api/credits/activity/route.ts`, `docs/karak-credits-part3-redesign-2026-12.md`. Edited: `lib/server/credits.ts` (`activity()`), `lib/server/checkout.ts` (`settleRecentCredits()`), `app/api/credits/route.ts` (`justPaidCredits`), `app/api/credits/return/route.ts` (the pack word), `lib/dashboard/client.ts`, `lib/analyticsEvents.ts` (two dashboard actions), one header line each in `JdMatchPanel.tsx`, `CoverLetterPanel.tsx`, `LinkedinMessagePanel.tsx`, the tests, both smoke scripts, `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released. No price, credit amount, spend value, ledger rule, gate or payment adapter changed. Deviations: the header balance is not in the builder or the checker (those files import no credits code, and the builder bar has no room at 390px: owner's call); no comparison rows for bullet fixes or templates (not on sale); no crosses in the comparison (every pack has every feature); 'Recommended' replaces 'Most popular' (no data behind it). The redesigned screens have not been seen on the real Preview with a real Ziina test payment.
**Suggested commit:** feat(credits): pricing compare, thank-you screen, header balance and a richer dashboard (held, off)
## [2026-12-22 03:40] Karak Credits: both migrations applied to the production database; the short Preview test and its cleanup (branch `karak-gates`, DRAFT #109, switch OFF)

**Goal:** owner's decision of 22 Dec: apply the two Karak migrations to production (Preview shares that database), verify production is untouched, and write the exact test purchase, the rows it creates and the cleanup.
**Files:**
- `docs/karak-preview-test-pack-2026-12.md` (status, the short test, rows, cleanup SQL), `docs/karak-credits-part2-2026-12.md` (checklist steps 4 and 5), `CLAUDE.md`. No code change.
**Notes / risks / follow-up:**
- Applied through the Supabase SQL editor of project `makemycv`; the SQL run was checked by hash against the two files; each answered Success. Verified after: eight `pro_*` tables, `pro_payments` 16 columns with its account link 'set null', the ledger 8 columns, RLS on; 7 accounts and 0 rows in every Karak table. Production after: every credits address 404, builder, checker, JD Match and cover letter 200. NOT done: nobody has signed in on the Preview (the code is the owner's to read), so the signed-in page and the first Ziina call are still his sitting. No key was seen or logged.
**Suggested commit:** docs(credits): migrations applied to production; the short Preview test and cleanup
## [2026-12-22 03:00] Karak Credits: refunds stop at 60 days, the owner's refunds list, the Preview test pack (branch `karak-gates`, DRAFT #109, switch OFF)

**Goal:** owner's brief of 22 Dec: cap refunds at 60 days in copy and logic; on deletion pro-rata only inside 60 days, otherwise a plain warning; an admin list of refunds owed behind the safest existing auth (amount, Ziina reference, date, mark paid; no email, name or CV); a Preview test pack; boundary and admin-denial tests.
**Files:**
- new: `lib/server/adminRefunds.ts`, `app/api/admin/refunds/route.ts`, `app/admin/refunds/page.tsx`, `components/admin/AdminRefunds.tsx`, `docs/karak-preview-test-pack-2026-12.md`. Edited: `lib/credits/policy.ts` (`lastDay: 60`, `refundable()`, three delete warnings), `lib/credits/ledger.ts` (a lot's purchase date), `app/api/credits/route.ts` (`refundableCredits`), `hooks/useCredits.ts`, `Dashboard.tsx`, `CreditsPage.tsx`, `lib/server/spendGate.test.ts` (65 tests), both gates smoke files, `.env.example` (`ADMIN_EMAILS`), `docs/karak-credits-part2-2026-12.md`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released. The refunds list is behind the existing email-code sign-in plus a server-side allowlist (`ADMIN_EMAILS`); there was no admin system and this does not start one, so it is as safe as the owner's mailbox. Marking paid sends no money. The Preview test pack has never been run: it is the first real call to Ziina, and it says where I could not check something from here (whether Preview shares production's database; what Ziina's test page shows). Privacy wording stays unpublished until the accountant confirms 5 years. The key was never seen, asked for, committed or logged.
**Suggested commit:** feat(credits): 60-day refund cap, the owner's refunds list and the Preview test pack (held, off)
## [2026-12-22 00:30] Karak Credits, part 2: the owner's nine decisions replace the defaults (branch `karak-gates`, DRAFT #109, switch OFF)

**Goal:** owner's locked decisions of 21 Dec: refund in full while unspent within 30 days, pro rata after; unused credits refunded pro rata on account deletion; payment records kept 5 years after deletion; keep the 6-digit code; launch offer dated at switch-on and four weeks long; cover letter and message as built; accepting a tailoring plan must stop updating the main CV (after the merge wave); the no-account trial under a hashed address for 90 days; Ziina per its spec.
**Files:**
- new: `lib/server/closeOut.ts`, `lib/server/trialKey.ts`. Edited: `lib/credits/policy.ts` (rewritten: `refundDue()`, `RETENTION`), `lib/credits/pricing.ts` (`LAUNCH_DAYS`, the end date follows the start), `lib/server/gateHttp.ts` and `app/api/credits/route.ts` (hashed trial key, 90 days, `justPaid`), `app/api/account/route.ts` (close-out before delete, behind the switch), `supabase/migrations/20261222_karak_gates.sql` (payments: user link set null, `account_deleted_at`, `refund_due_minor`, `refund_done_at`), `lib/server/accountTestDb.ts`, `components/credits/CreditsPage.tsx` (Check again on a pending payment), tests, both smoke scripts, `.env.example` (`TRIAL_HASH_SECRET`), `docs/karak-credits-part2-2026-12.md`, `CLAUDE.md`. Merged `karak-credits` (the Ziina tests and re-check).
**Notes / risks / follow-up:**
- NOT released. Refunds are worked out by code and PAID BY HAND in the provider's dashboard: no code sends money. On deletion the refund owed is written on the kept payment row; there is no screen or reminder for it yet (a weekly look at the table). Open for the owner: Ziina refunds only within 60 days, pro-rata refunds can be asked for up to 12 months; 5 years to be confirmed with an accountant. Decision 7 (tailoring must not update the main CV) is NOT built, on his instruction, and blocks switch-on. The key was never seen, asked for, committed or logged.
**Suggested commit:** feat(credits): the owner's refund, deletion, retention, trial and launch decisions (held, off)
## [2026-12-21 23:30] Karak Credits, part 2: spend gates, dashboard, pricing page (branch `karak-gates` on `karak-credits`, DRAFT, switch OFF)

**Goal:** owner's brief of 21 Dec: one-screen dashboard with tap-change status; spend gates at the locked prices with one free tailoring trial and auto-refund; Job Hunter as the pricing hero with a dated launch config and no fake was-price; refund and deletion rules; categorical analytics; tests and a switch-off regression.
**Files:**
- new: `lib/server/spendGate.ts` (+test), `gateHttp.ts`, `tracking.ts`; `lib/credits/client.ts`, `policy.ts`; `lib/dashboard/tracking.ts`, `client.ts`; `hooks/useCredits.ts`; `components/credits/TailorCost.tsx`, `UseCredits.tsx`; `components/dashboard/Dashboard.tsx`, `app/dashboard/page.tsx`; `app/api/account/applications/tracking/route.ts`; `supabase/migrations/20261222_karak_gates.sql`; `scripts/gates-smoke.mjs`, `gates-smoke-lib.mjs`; `docs/karak-credits-part2-2026-12.md`. Edited: the three AI routes (one gate line each, a paid rate-limit window), `app/api/credits/route.ts`, `hooks/useTailorPlan.ts`, `useCoverLetter.ts`, `useLinkedinMessage.ts`, `ApplicationPack.tsx`, `JdMatchPanel.tsx` (score before/after), `CoverLetterPanel.tsx`, `LinkedinMessagePanel.tsx`, `AccountEntry.tsx` (optional delete warning), `CreditsPage.tsx`, `lib/credits/pricing.ts`, `lib/analyticsEvents.ts`, `lib/server/accountTestDb.ts`, `scripts/credits-smoke.mjs`, three test pins, `.env.example`, `package.json`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- NOT released; the switch is off and no provider or model was called. The brief's 'locked decisions' text did not reach the session: refund (14 days, unspent only), deletion (unused credits lost, payment rows deleted) and sign-in (the 6-digit code) are cautious defaults in `lib/credits/policy.ts`. The cover letter and message tools stay free inside their daily allowance; credits buy one more past it (charging for them outright would paywall a free tool). Not wired: bullet-fix (its route is on held #96) and premium templates (none exist). Not done: tailoring still updates the CV in the builder on Accept, so 'main CV never overwritten' is true of the dashboard only. The no-account trial is per address and keeps that address for up to a year: it needs a policy line and the owner's yes.
**Suggested commit:** feat(credits): spend gates, dashboard and pricing page for Karak Credits (held, off)
## [2026-12-21 23:50] Karak Credits: Ziina checked against the spec Ziina sent, pending payments end without a webhook, end-to-end tests against a stand-in (branch `karak-credits`, DRAFT #108, switch OFF)

**Goal:** owner's brief of 21 Dec: he holds the Ziina key (never pasted, committed or logged); adapter per the spec; grant only on a server-fetched completed status with a matching amount, idempotent on the intent; plain cancel / pending / failure states with a retry; mocked tests for success, cancel, pending, replay and mismatch; the exact environment variables.
**Files:**
- `lib/server/checkout.ts` (`settleRecent`, one intent per payment), `app/api/credits/route.ts` (`justPaid`), `lib/payments/ziina.ts` (header only), `lib/payments/payments.test.ts` (14 new tests), `docs/karak-credits-2026-12.md` (section 5a).
**Notes / risks / follow-up:**
- The adapter already matched the spec; no request shape changed. New: the balance page asks Ziina again about a person's open payments of the last day (three at most), so 'pending' ends with no webhook. The key is read in one file and goes only into the Authorization header; a test checks addresses, bodies, errors, rows and log lines. Still never done: a real call to Ziina. Nothing switched on.
**Suggested commit:** feat(credits): Ziina end-to-end tests and a re-check for pending payments (held, off)
## [2026-12-21 14:00] Karak Credits: ledger, pricing, Ziina (primary) and PayPal (secondary) checkout, the /credits page (branch `karak-credits`, DRAFT, switch OFF, test mode only)

**Goal:** owner's payment update of 21 Dec: Ziina primary, PayPal secondary, provider-agnostic ledger; verify fees, caps, payout and refund terms from official pages; a net-per-pack table; test mode only, no live keys, no account creation, switch off.
**Files:**
- new: `lib/credits/pricing.ts`, `ledger.ts`, `credits.test.ts`; `lib/payments/provider.ts`, `mode.ts`, `ziina.ts`, `paypal.ts`, `fees.ts`, `payments.test.ts`; `lib/server/credits.ts`, `checkout.ts`, `creditsHttp.ts`; `lib/config/karakCredits.ts`; `app/api/credits/*` (balance, checkout, return, webhook); `app/credits/page.tsx`, `components/credits/CreditsPage.tsx`; `supabase/migrations/20261221_karak_credits.sql`; `scripts/credits-smoke.mjs`; `docs/karak-credits-2026-12.md`. Edited: `lib/server/accountTestDb.ts`, `lib/analyticsEvents.ts`, `.env.example`, `package.json`.
**Notes / risks / follow-up:**
- NOT released. `NEXT_PUBLIC_KARAK_CREDITS` is off; payments need `PAYMENTS_MODE=test` and there is no live mode in the code. No provider account was created, no terms accepted, no key is in the repository, and neither adapter has ever been run against the real provider. Findings: PayPal cannot charge in AED (charged in USD at the peg); PayPal's UAE fee page could not be read (bot check, not worked around), so its figures are unverified; Ziina's Professional account needs no trade licence, is capped at AED 50,000 a month, and Ziina should be asked in writing whether prepaid credits are allowed. NOT built: spend gates on the AI tools, the free tailor trial, the dashboard, a magic link (the existing 6-digit code is reused), data export. Credits must not be sold before the gates exist.
**Suggested commit:** feat(credits): ledger, pricing and a test-mode checkout with Ziina and PayPal (held, off)
## [2026-12-20 13:45] The cookie banner no longer covers the Continue bar

**Goal:** owner's brief of 20 Dec (Muse's first-load check of 18 Dec): on a first visit the consent banner sat on top of the builder's sticky Continue bar and only "Con…" could be read until the banner was answered. Layout only; consent is not changed.
**Files:**
- new: `lib/consentClearance.ts` (`consentClearance()`: how much of the bottom of the window the banner takes), `lib/consentClearance.test.ts` (11 tests), `components/layout/ConsentClearance.tsx` (measures the banner and sets `--mmcv-consent-clear` on `<html>` while it shows), `scripts/banner-overlap-smoke.mjs` (`npm run smoke:banner`).
- edited: `app/layout.tsx` (mounts it beside the banner), `app/globals.css` (`.cv-nav-bar` adds the property to its bottom padding, also in the short-window rule), `components/ui/SegmentedViewToggle.tsx` (the Edit | Preview pill sits above the banner), `app/resume-checker/report/[reportId]/page.tsx` (the phone "Fix" bar pads the same way), `package.json` (`smoke:banner`), `CLAUDE.md`.
**Notes / risks / follow-up:**
- `components/consent/*` and `lib/consent.ts` are untouched, so nothing changes in makemycv-site: same wording, same two buttons, same defaults, same cookie, and Clarity and Google Analytics load on the same condition as before. The banner itself is in the same place.
- With the banner showing, the Continue bar is taller (on a 390px phone its buttons sit at 571 to 616px, the banner starts at 658px); after a choice it is its usual height. No Step 1 wording, validation, event or parameter changed.
- `smoke:banner` (49 checks, phone 390 and desktop 1440, Personal and Experience steps, the preview pill, then a choice and a reload) passed against a local server. It needs `NEXT_PUBLIC_GTM_ID` on the server, or no banner is drawn. Pictures: `_cowork/banner-overlap-2026-12-20/` in the parent folder.
- Not checked in a browser: the checker report's phone bar (it needs a stored report); the unit test pins that it uses the property.
- Not changed: the toast and JD Match's own bars were not looked at for the same overlap.
- The property is set after the page hydrates. The Continue bar is drawn after that, so it does not jump.
**Suggested commit:** fix(layout): keep the Continue bar and other bottom bars clear of the cookie banner
## [2026-12-18 19:30] Checker 3A: one list of checks with evidence, Gulf blockers, and a fix queue (branch `checker-3a`, DRAFT, not merged)

**Goal:** owner + Muse brief of 18 Dec. Truth and the queue's skeleton, no AI changes: name each weakness once, show every check with what was found, one word count / summary length / label / sample score, a nationality check, Gulf blockers on top, and an ordered fix queue that opens the builder at the field and reads the score again after each fix. Held until the owner approves after the 28 Dec read of experiment 1B. Not built: 3B, 3C, JD Match, rubric changes, 1C, title/meta.
**Files:**
- new: `lib/resumeChecker/checks.ts` (23 checks over the engine's 44 signals, evidence, fix targets, `buildFixQueue`), `checks.test.ts`, `corpus.ts` (five made-up CVs), `issueCategories.ts`, `sample.ts`; `lib/summaryGuidance.ts`; `lib/fixQueueState.ts` + test; `hooks/useFixFocusRequest.ts`.
- new: `components/resume-checker/CheckRow.tsx`, `ChecksCard.tsx`, `FixQueue.tsx`; `components/builder/FixQueuePanel.tsx`; `scripts/mock-report-store.mjs`, `scripts/checker-queue-smoke.mjs` (`npm run smoke:queue`).
- removed: `components/resume-checker/CategoryCard.tsx`, `IssueCard.tsx`.
- edited: `lib/scoreEngine.ts` (exports `evaluateSignals`, `totalFromPoints`, `cvWordCount`; summary sentences read `SUMMARY_WORDS`; "About N words"), `lib/sanitize.ts`, `components/builder/steps/SummaryStep.tsx` (one summary length), `lib/analyticsEvents.ts` + test (two events), `lib/store/cvStore.ts` + `startOver.test.ts` (two session keys).
- edited: `app/resume-checker/report/[reportId]/page.tsx`, `ScoreSidebar.tsx` (counts of rows, clickable top fixes), `ScoreRing.tsx` (the one label table), `FixInBuilderButton.tsx`, `ExampleReportPreview.tsx`, `AtsTextPreview.tsx`, `UploadDropzone.tsx` (anchor); `app/builder/BuilderClient.tsx`, `BuilderShell.tsx` (`--builder-h`), `ImportFromReportBanner.tsx` (starts the queue), the UAE Essentials, Experience, Education and Skills steps (open the card a fix points at); `CLAUDE.md`, `docs/analytics-events.md`, `docs/score-parity-smoke-test.md`, `package.json`.
**Notes / risks / follow-up:**
- No score changes: the five corpus CVs score 98 / 94 / 94 / 67 / 49 before and after, and the rubric version stays 4. Rows to fix went 1→1, 3→2, 4→5 (nationality added), 14→9, 20→6.
- Nationality carries no points. The word count is still the engine's estimate, now stated once as "about N words"; a true count moved scores in testing and belongs to the rubric work.
- "Weak bullets" still scores 67 "Strong". The label table was not touched.
- Done / Skip / re-score live in the builder; the report's cards are the way in. The queue exists only after a report's CV was imported in that tab.
- The builder's root height is now `var(--builder-h, 100dvh)`. `smoke:builder` passes; a page that draws `BuilderShell` elsewhere keeps 100dvh.
- Before release: add `fix_queue_viewed` and `fix_queue_action` to a GTM trigger and tag (no new variable). Until then they reach no report. Release the site PR (buttons to the upload box, sample score 82 "Strong") in the same step.
**Suggested commit:** feat(checker): one list of checks with evidence, Gulf blockers and a fix queue into the builder

## [2026-12-18 15:30] Step 1 experiment 1B: Continue always advances; the email is asked once before a download

**Goal:** owner + Muse brief after the 18 Dec read (1A kept: 60.5% vs 55.9%; `error_shown` on 13.2% of Continue presses, the email in 45 of 50). Remove the hard block on the first screen, ask for the email where it matters, and make downloads without an email readable. Not built: 1C (rewording), checker 3A, title/meta, score or template-preview changes.
**Files:**
- new: `lib/emailPrompt.ts` (the once-only mark `mmcv_email_prompt` and `exportGatePlan()`), `lib/emailPrompt.test.ts` (14 tests).
- edited: `lib/exportRecord.ts` — `cv_export` carries `email_present` (`yes` / `no`); `recordCvExport()` takes the exported CV's email and sends only the category. `lib/analytics.ts` (`PARAM_KEYS`), `lib/analyticsEvents.ts` (five new `action` values), `lib/analyticsEvents.test.ts`.
- edited: `components/builder/steps/PersonalStep.tsx` — no resolver, `noValidate`; Continue and "Skip for now" both go on; no red field; a half-typed email is an amber line on blur with its room reserved; `StillToAdd` list above the buttons.
- edited: `components/builder/ExportGateDialog.tsx` (the email question: field, reason, "Save and download", "Download anyway"), `components/builder/BuilderShell.tsx` (asks through `exportGatePlan`, passes the email to the record), `components/jdmatch/JdMatchPanel.tsx` (passes the email to the record; its dialog is unchanged), `lib/validation/cvRequirements.ts` (`EMAIL_EMPTY_LABEL`), `lib/store/cvStore.ts` (`reset()` clears the mark), `app/globals.css` (the list's styles).
- edited: `scripts/builder-smoke.mjs` (1B checks: empty Continue, Skip, amber email line, the question once, "Download anyway", "Save and download", `email_present`, no typed text in any payload), `docs/analytics-events.md`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- `error_shown` is no longer sent; `next_clicked` now counts every press. The kept rate is read from `builder_step`, which did not change. `missing_shown` (with the old `error_reason` list) says what was missing when the screen was left.
- After the one ask, a CV with only the email missing downloads with no dialog. The Review step still lists it. That is the brief ("prompt once"); `email_present` is the number to watch.
- A malformed email typed in the question is said in amber and the dialog stays; "Download anyway" is beside it.
- JD Match's download has no email question; it lists a missing email as before.
- The labels beside first name, last name and email still read "required" although nothing stops. Rewording is 1C.
- GTM needs `DLV - email_present` on the `cv_export` tag and GA4 an event-scoped custom dimension; the site's `PARAM_KEYS` takes the key too.
**Suggested commit:** feat(builder): Step 1 never blocks; ask for the email once before a download; email_present on cv_export

## [2026-12-13 18:05] Import review: the default follows whose CV the file is (merged 2026-12-18, PR #81)

**Goal:** owner's brief of 13 Dec, bug 2 of the trust-bug report. Built on branch `import-same-person`; not to be merged or deployed before the 18 Dec analytics read and his approval. The default was NOT flipped back to Replace.
**Files:**
- new: `lib/importers/samePerson.ts` (`comparePerson()`: same / different / unsure from the names, emails, phone numbers and LinkedIn addresses of the saved CV and the file), `lib/importers/samePerson.test.ts` (26 tests).
- edited: `components/import/MappingReview.tsx` — the preselected option follows the verdict, read once at open. Same person: "Add to my current CV", as before, nothing else changed. Clearly a different person: one amber sentence naming both CVs, "Replace my current CV" preselected, the button reads "Import and replace the saved CV (n sections)". Unsure: one question, nothing preselected, Import waits for a choice. Both options are always shown.
- edited: `scripts/import-smoke.mjs` (new `checkWhoseCv`; two older checks expected "Add" for a saved CV under another name and now expect the question; the file matrix ticks "Add" itself), `CLAUDE.md`.
**Notes / risks / follow-up:**
- "Different" needs names with no word in common AND an email, phone or LinkedIn address that differs with none that agrees. Names alone are "unsure": the parser can misread a name, and a wrong "different" would preselect Replace on the person's own CV.
- Nothing is removed before the Import button; Cancel leaves the saved CV as it was; Undo after the import is unchanged.
- Runs in the browser on data already there. No analytics change: `cv_import` still carries `merge_mode` as before, and the verdict is sent nowhere.
- Asked more often than before: a saved CV with no name (only an email, a headline or a typed job) and a draft made from a description (it has no name or contact details) both get the question when a CV is already saved.
- Not changed: merge still appends the file's roles to the saved ones, so importing the same file twice doubles them. The saved CV still reopens with no prompt (estimate in the task report).
**Suggested commit:** feat(import): preselect add or replace by whose CV the file is; ask when unsure

## [2026-12-13 17:10] Import parser: a sentence cannot become a role (merged 2026-12-18, PR #80)

**Goal:** owner's brief of 13 Dec, bug 1 of the trust-bug report. Built on branch `parser-phantom-roles`; not to be merged or deployed before the 18 Dec analytics read and his approval.
**Files:**
- new: `__fixtures__/phantom-roles/` (six made-up CVs as extracted text: Word-style bullets with no marker, a year inside a sentence, the same text with bullet glyphs, three roles with three header styles, a two-column PDF that lost its glyphs, a messy CV), `scripts/phantom-roles.test.cjs` (`npm run test:phantom-roles`; also seven header shapes where the NEXT role must still open), `__fixtures__/import/word-list-bullets.docx` (a real Word list through mammoth).
- edited: `lib/importers/textParser.ts` — `parseExperienceBlock()`: a line opens a role only on positive evidence. New helpers `readsAsSentence`, `readsAsTitle`, `hasRoleDates`, `partsReadAsHeader`. A year inside a sentence is no longer a role's date; after bullets that came with no marker a line opens a role only when it reads as a title or a line of dates follows it; a sentence is never the employer, the title or the location.
- edited: `scripts/make-import-fixtures.mjs`, `scripts/import-fixtures.test.mjs`, `package.json`, `CLAUDE.md`; new `docs/import-parser-fixes-2026-12.md`.
**Notes / risks / follow-up:**
- Before the fix the corpus failed 38 of 60 checks on main's parser (only the glyph file passed); after, 68 of 68 with the header shapes.
- Parse output of every existing fixture (`DUMP=1` of `test:parser` and `test:import`) is identical before and after, ids aside. The glyph-bulleted corpus file is identical too.
- Roles whose bullets all carry a marker keep the old rule, with one addition: a line that opens like a sentence is not a header.
- Not handled, as before: bullets typed in Title Case with no marker ("Preparation Of Method Statements") still open a role; a year inside an employer's name ("Expo 2020 Dubai") is read as a date; "Role, Company, City" joined by commas is one title; a "Responsibilities:" label line is kept as a bullet. Education and projects blocks were not touched.
**Suggested commit:** fix(import): a sentence cannot become a role; regression corpus for phantom roles


## [2026-12-13 14:50] Import review shows and edits the personal details; one score number on screen

**Goal:** owner's approval of 13 Dec to ship two correctness fixes from the trust-bug report (bugs 3 and 5). No rubric, parser, merge default, analytics payload or validation rule changed.
**Files:**
- edited: `components/import/MappingReview.tsx` — a "Personal details" section: each of nationality, visa status, availability, driving licence and date of birth that the file held is an editable field (the three lists use the builder's own options). The date of birth has a Remove button ("Put it back" undoes it). Before, four were a read-only line and the date of birth was imported without being shown. The header line now lists the date of birth too and points to the section.
- edited: `components/builder/ScoreChip.tsx`, `components/builder/steps/ReviewStep.tsx` — the number drawn is the report's total itself; the count-up is gone.
- deleted: `hooks/useAnimatedNumber.ts` (no user left).
- edited: `lib/scoreEngine.test.ts` (every drawn score reads the total; no count-up), `lib/store/applyImportedCv.test.ts` (a removed date of birth is not on the CV), `CLAUDE.md`.
**Notes / risks / follow-up:**
- Default unchanged: every detail is imported as read unless the person edits or removes it. Templates and the PDF are untouched.
- `lib/scoreEngine.ts` has no diff against main and its golden totals (7 CVs) pass unchanged.
- In Merge mode a date of birth already on the CV stays (merge never overwrites a filled field); removing the imported one does not clear it. Not changed: merge rules were out of scope.
- A field appears only when the file held that detail; one the file lacked is still added in the UAE Essentials step.
**Suggested commit:** fix(import,score): show and edit imported personal details incl. date of birth; draw one score value


## [2026-12-13 14:30] Wording honesty: tip citations, Tailor wording, "solo developer"

**Goal:** owner's approval of 13 Dec to pull the wording-only fixes from the trust-bug report forward. Copy only: no builder logic, parser, score, analytics or URL change.
**Files:**
- edited: `lib/data/tips.ts` — the eleven citations that named Interior360 are removed (the report counted ten; the education tip was the eleventh). The tips' own text is unchanged. `citation` is now optional.
- edited: `components/builder/TodaysTipCard.tsx` — a tip with no citation draws no citation line.
- edited: `components/jdmatch/ApplicationPack.tsx`, `JdMatchPanel.tsx` — the pack and the page say that accepting updates the CV in the builder ("Accepting updates the CV in your builder", "saved to the CV in your builder", the Accept all tooltip).
- edited: `components/jdmatch/JdTailor.tsx` — the three "master CV" sentences now speak only of the skills list, which is what Focus skills leaves alone.
- edited: `components/builder/BuilderShell.tsx`, `app/resume-checker/report/[reportId]/page.tsx` — footer link "Built by a solo developer in Dubai" (was "Built by the MakeMyCV team").
- edited: `components/feedback/RatingStrip.tsx` — "Only the developer of MakeMyCV reads this."
- edited: `lib/server/email.ts` — the two emails sign off "— MakeMyCV".
**Notes / risks / follow-up:**
- No behaviour change: Accept still writes to the builder's CV; the per-job copy is not built.
- Not changed, for the owner: the other citations nobody can look up (Bayt surveys, ILO 2023, LinkedIn 2024, Jobscan, Workable, Harvard Extension, "our review of listings"), the tips whose text states an unsourced finding, and the real employers in `lib/data/preview-profiles.ts` (Careem among them).
- Checks: typecheck, lint at 11, `npm test` (5 suites).
**Suggested commit:** fix(copy): remove unverifiable tip citations, say that Accept updates the builder CV, one identity


## [2026-12-11 06:40] Builder Step 1, experiment 1A: sticky Continue bar, photo in one row, headline examples, quieter tailoring line

**Goal:** the owner's and Muse's approval of 11 Dec to experiment 1A only (1B soft gate / skip / email, and 1C progress / score / preview, are NOT built: the 18 Dec read decides 1B). Baseline, GA4, 11 Nov to 10 Dec 2026: 1,982 users on Step 1, 1,107 on Step 2, 55.9% kept (phone 51.8%, desktop 59.0%). On a 390px phone the Continue button was 2.04 screens below the top of the form.
**Files:**
- new: `components/builder/BuilderViewContext.tsx` — lets a step ask the shell to open the phone preview.
- edited: `components/builder/NavigationButtons.tsx` — the buttons sit in `.cv-nav-bar` (`data-sticky-nav`), sticky at the bottom of the form on EVERY step, with "Saved in this browser" under them; below 1280px a Preview button; with four buttons on a phone Preview is the eye alone and "Skip for now" reads "Skip" (accessible name unchanged).
- edited: `components/builder/BuilderShell.tsx` — provides the preview opener; the Edit | Preview pill is drawn only while the preview is up; the keyboard-focus rule now clears the bar as well as the pill; the 110px / 96px pill clearances are gone; `--ff-col-pad-l/r` beside the column paddings.
- edited: `components/builder/steps/PersonalStep.tsx` — photo controls folded into one row ("Add a photo (optional — common on UAE CVs)"; open from the start when the CV has a photo); Headline, City / Emirate, Phone marked optional; `aria-required` on First name, Last name, Email; example chips and "Not sure yet" under an empty Headline; the day's tip moved after the bar.
- edited: `components/builder/DomainChip.tsx` — `variant="line"`: "Tailoring tips for <field> — change" (the Skills step keeps the pill).
- edited: `app/globals.css` (the bar, the chips, the photo row, the line), `CLAUDE.md`.
**Notes / risks / follow-up:**
- **No validation rule, event name, parameter or value changed.** Checked on a production build: `builder_step1_action` `error_shown` (`name_and_email`), `type_started` (`name`), `next_clicked` (`email`), `builder_step` step 2 on Continue, no page view on the step change, `cv_preview_viewed { surface: mobile }` from the new Preview button.
- **Measured at 390 x 844:** Continue is on screen from the first paint (before: 1,489px down a 731px view); the form is 1,588px tall (before 1,827px); no sideways scroll at 390 or 360; one row of buttons on every step at 390 and 360.
- **Tap targets.** Bar buttons 45px, photo row 44px, the "change" list 44px. The example chips are drawn 36px tall and reach 44px through `::before`, the pattern `.ff-hit-target` uses.
- **Keyboard on a phone: not verified.** The emulator has no on-screen keyboard. The bar is sticky in the page, so on Android and iOS the keyboard covers it while typing; the keyboard's own Go / Enter key still submits the step. Lifting the bar above the keyboard needs `interactive-widget=resizes-content` for the builder, which changes every dialog there: left for a decision.
- **Deviations from the brief.** (1) The phone preview is the existing full preview view, opened from the bar, not a new bottom sheet: it already keeps the form mounted, and it has the template and download controls. (2) The tip is after Continue on Step 1, not in the preview panel. The Summary step still has its tip above the bar; the bar is sticky there, so it is no longer between the fields and the button on screen, only in the page order. (3) "Not sure yet" replaces the examples with one line; nothing else changes.
- **Chip use is not counted.** A chip writes the field through the form, so no `type_started` fires for it. Counting it needs a new value on `builder_step1_action`; not added (the brief: no analytics changes).
- Checks: typecheck, `npm run test:unit` (1,375), lint at 11, `next build`, `smoke:builder` on a production build, a Playwright pass of Tab through Step 1 at 390, 1024 and 1440px (no field left under the bar).
**Suggested commit:** feat(builder): Step 1 experiment 1A — sticky Continue bar, photo in one row, headline examples, quiet tailoring line

## [2026-12-11 05:05] Microsoft Clarity: masked session recordings, behind `NEXT_PUBLIC_CLARITY_ID` (analytics audit row 11)

**Goal:** the last open row of the Phase 2 approval (11 Dec): Clarity installed with strict masking, cookies off, bot detection on, report pages excluded, the consent call wired to the existing banner and the security policy entries added. The owner created the Clarity project the same day (project id `zr4y1449ss`, not a secret). Nothing is recorded until the variable is set in Vercel; that waits for his yes to the privacy wording.
**Files:**
- new: `lib/clarity.ts` (+ test, 43 tests) — who may be recorded (`clarityAllowed`), which addresses Clarity may see (`isRecordableAddress`, `isRecordableReferrer`), the guards around `history.pushState` / `replaceState` / Back that stop Clarity BEFORE the address changes to one with an id in it, and `clarityEvent()` (event names only). `components/analytics/Clarity.tsx` — tells that module the visitor's choice, on load and whenever the banner changes it. All three are byte-identical copies of the site's.
- edited: `app/layout.tsx` (`data-clarity-mask="true"` on `<body>`; `<Clarity />` only with a valid project id and the consent banner), `next.config.ts` (`https://*.clarity.ms` in `script-src` and `connect-src`; no `c.bing.com`), `lib/analytics.ts` (`track()` passes the event's name to Clarity), `components/consent/ConsentBanner.tsx` (the sentence names Microsoft Clarity; same file in the site), `.env.example`, `docs/analytics-events.md` (a Clarity section), `CLAUDE.md` (a "Microsoft Clarity" note in the privacy section).
**Notes / risks / follow-up:**
- **Stricter than the approved list in one place.** The approval said "consent call wired to the existing banner". Clarity is not just told about consent: it is not LOADED without it. An EU, UK or Swiss visitor gets no request to Clarity before Accept (the banner says "nothing is collected until you say yes"), and an opt-out stops the recording and removes Clarity's two cookies. Outside those regions it runs from the start, like GA4, with the one-tap opt-out.
- **The mask is on the whole page, not on a list of components.** The approval listed the CV preview, photo, forms, import review, job text and AI output. `<body>` carries the attribute instead, so a new screen is masked without anyone remembering to tag it, and the Clarity project is on Strict as well. Nothing is unmasked; unmasking a static label later is a one-attribute change and the owner's call.
- **Report ids.** Clarity reads the address bar by itself and restarts on every address change, so the code stops it before a navigation to `/resume-checker/report/<id>` or `?importedFrom=<id>` and starts it again on a clean address. A page opened by a full load from such an address is not recorded either (Clarity stores the referrer). The project also masks `importedFrom`, `t` and `token` as a second net.
- **Checked on a production build with the real project id, from localhost, with a made-up CV (11 Dec, about 04:45 to 04:55 +04).** Clarity's own uploads were captured in the page and decoded. Desktop, builder steps + import review + JD Match: 19 uploads, 316,376 characters, 0 of the CV's words, 0 of the job ad's words, no image data, no `aria-label` / `alt` / `title` attributes, `value` and `placeholder` as dots. Mobile: 8 uploads, 225,526 characters, 0 words. On the report address: 0 uploads and the id in no upload. EU visitor with no choice: 0 requests to Clarity. Opt-out: recording stopped, `_clck` and `_clsk` removed, no upload after a later navigation. No request to `c.clarity.ms` or `c.bing.com` at any point. The recordings in the Clarity dashboard show dots for every word, grey blocks for typed fields and a placeholder for the photo (pictures in `docs/analytics-audit-2026-12/clarity-evidence/`, parent folder).
- **What Clarity does receive in the clear:** the page address (clean), the page title (the same for every visitor), tag and class names, our style sheets, event names, browser, device, country and time zone. The checker's upload page and a real report could not be exercised locally (no KV); the report page is excluded by address, which was tested.
- **To switch on:** set `NEXT_PUBLIC_CLARITY_ID=zr4y1449ss` in Vercel, Production only, in BOTH projects, after the site PR with the privacy wording is live. Check production the same way before leaving it on. To switch off: remove the variable in both and the policy paragraph in one release.
- Checks: typecheck, `npm run test:unit` (1,375 tests), lint at 11, `next build`. `smoke:builder` not run: no form layout changed (the banner's sentence is longer, 170px tall on a 375px phone).
**Suggested commit:** feat(analytics): Microsoft Clarity behind NEXT_PUBLIC_CLARITY_ID, masked, consent-gated, never on a report address

## [2026-12-11 04:20] Analytics: a checker report's "Fix in Builder" counts as `checker_report` in a tab that had opened the builder before

**Goal:** found in the production check of the Phase 2 release (entry below). `entry_path` is worked out once per tab and kept. A tab that had opened the builder first and then went to the checker therefore kept `direct` (or `site`, `saved_cv`) when "Fix in Builder" carried it back, on `builder_start` and on every `builder_step1_action`. Seen on production with a made-up CV.
**Files:**
- edited: `lib/entryPath.ts` — new `linkIntent()`; in `resolveEntryPath()` a link that says what it is for (`?importedFrom=`, `?import=1`, `?template=`) replaces the stored value, and the new value is stored. Without such a link the stored value stands as before.
- edited: `lib/analyticsEvents.test.ts` (one test, 16 in the file), `docs/analytics-events.md` (the rule, and the hours `checker_report` is undercounted for).
**Notes / risks / follow-up:**
- No new event, parameter or value: nothing to change in Tag Manager or GA4.
- Checks: typecheck, the analytics unit tests.
**Suggested commit:** fix(analytics): a link's own intent replaces the tab's stored entry path

## [2026-12-11 03:45] Analytics audit, Phase 2: report ids out of analytics, the missing funnel events, an anonymous AI cost log

**Goal:** the owner's and Muse's approval of 11 Dec to rows 1 to 14 of the Phase 1 analytics audit, with their changes (no new key events; first-screen detail; `checker_start`, `report_carried_to_builder`, `jd_match_failed`; a fixed `fix_type` list; `free_tool_cta_click`; `export_count_bucket`). Branch `analytics-phase2`, cut from `main` (not `stagingmmc`, which holds other unreleased work), so only this is released. The dictionary of every event and value is `docs/analytics-events.md`.
**Files:**
- new: `lib/pageLocation.ts` (+ test, 41 tests), `components/analytics/RouteTracker.tsx`, `components/analytics/CleanVercelAnalytics.tsx`; edited: `app/layout.tsx`, `instrumentation-client.ts`, `instrumentation.ts` — **row 6, the privacy fix.** A checker report's address held its id (`/resume-checker/report/<id>`), and GA4, Vercel Analytics and Sentry were all given it; "Fix in Builder" carried it again as `?importedFrom=`. The page now works out a clean address (`[id]` for the id, only campaign tags and five known keys kept in the query, no fragment) and pushes it to the dataLayer before GTM loads and on every path change; the same cleaning goes on what Vercel Analytics and Sentry are sent. All four files except the layout are byte-identical copies of the site's. **Row 10 rides on the same mechanism:** a page view is pushed when the path changes, not when `?step=` does, so builder step changes stop counting as page views once the Tag Manager version is published.
- new: `lib/analyticsEvents.ts` (+ test, 15 tests), `lib/entryPath.ts`, `lib/aiFetch.ts`, `components/resume-checker/ReportViewed.tsx`, `docs/analytics-events.md`; edited: `lib/analytics.ts` (ten new keys in `PARAM_KEYS`), `lib/exportRecord.ts`, `components/resume-checker/UploadDropzone.tsx`, `FixInBuilderButton.tsx`, `ScoreSidebar.tsx`, `app/resume-checker/report/[reportId]/page.tsx`, `hooks/useJdMatch.ts`, `components/jdmatch/JdMatchPanel.tsx`, `components/builder/BuilderShell.tsx`, `components/builder/steps/PersonalStep.tsx`, `ReviewStep.tsx`, `components/AIResultsModal.tsx`, the six AI hooks — **rows 1 to 5 and 7.** New events: `checker_start`, `cv_upload_started` / `_succeeded` / `_failed`, `ats_report_viewed`, `report_carried_to_builder`, `jd_match_started` / `_completed` / `_failed`, `fix_started` / `_accepted` / `_edited` / `_skipped`, `builder_step1_action`, `ai_helper_used`; `builder_start` gains `entry_path` and `cv_export` gains `export_count_bucket`. Every parameter is a value from a closed list in `lib/analyticsEvents.ts`, every event goes out through a function in that file, and the test fails on a value off its list, on a key missing from `PARAM_KEYS`, and on a call site that fires one of these names itself.
- new: `lib/server/anthropicCall.ts`, `lib/server/aiUsage.ts`, `lib/config/aiPricing.ts` (+ tests, 58), `supabase/migrations/20261211_ai_usage.sql`; edited: `lib/server/supabase.ts`, `lib/server/anthropic.ts` (comment), `lib/resumeChecker/parse.ts`, the seven AI routes — **row 12, the AI cost log.** Every server call to the Claude API now goes through `callAnthropic(label, …)`, which hands the route the same Response and, after the response has gone, writes one anonymous row: route label, model, input and output tokens, outcome, duration band, estimated cost. No text, no IP address, no user, session or request id. 12 months' retention (a share of the writes deletes older rows; the table's comment says so). Views `ai_usage_daily` and `ai_usage_per_report`; the migration ends with the cost-per-export query.
- edited: `CLAUDE.md` — a new section "Analytics: what may be sent", and one sentence beside the "nothing is stored or logged" lines.
**Notes / risks / follow-up:**
- **Nothing reaches GA4 until the Tag Manager version with the new triggers, tags and variables is published.** The code is inert before that: the new events and the clean address land in the dataLayer and go no further.
- **The 44% loss on the first screen has a likely cause in the code:** Continue on the first screen is blocked until first name, last name and a valid email are filled (`personalSchema`). `builder_step1_action` with `action=error_shown` and its `error_reason` will say how often that is what stops people.
- **Deviations from the approved list, each for a reason.** (1) No `back_clicked`: the first screen has no Back button; `left` (tab closed or sent elsewhere before Continue went through) stands in. (2) `fix_type` has `missing_detail`, `weak_summary` and `missing_skill` beside the suggested values, because those are fixes the product offers; `parse_issue`, `date_format`, `length` and `other` are on the list and nothing sends them yet (the checker's findings are text, not buttons). (3) `ai_helper_used` reads the HTTP status only, so a 200 with an empty list counts as `ok`.
- **The migration must be applied to the production Supabase project** (`makemycv`, its own Supabase account) before or with the release. If the release comes first nothing breaks for users: each write fails quietly and those calls are not counted.
- **Privacy wording.** `/api/describe` and the other AI routes still store and log no text. They now leave one anonymous row per call (numbers and two fixed words). Whether the policy on www should say so is the owner's call; nothing in the policy was changed.
- Old GA4 rows still hold report ids in page addresses. Only a GA4 data-deletion request removes them: the owner's decision.
- Checks: typecheck, `npm run test:unit` (1,321 tests), lint at 11, `next build`; the events were read off the dataLayer on a production build in a browser.
**Suggested commit:** feat(analytics): report ids out of analytics, funnel events for the checker, JD Match, fixes, AI helpers and the first screen, anonymous AI cost log

## [2026-12-11 03:32] Detail sweep, third batch: six more findings that change no exported CV (F16, F34, F37, F53, F63, F66)

**Goal:** the owner's "Yes, build the next batch" (11 Dec). The six open S and M findings of the builder detail sweep that change no PDF and no Word file (`docs/builder-detail-sweep-2026-12/FINDINGS.md` in the parent folder, tracker row 22). Each was reproduced on `stagingmmc` ea04282 before it was touched (`_cowork/detail-fixes-2026-12-11b/shots.mjs before`, parent folder); all six held. Three are in the builder's own screens; three make the on-screen preview show what the PDF already prints. Staging only. Before and after pictures: `docs/builder-detail-sweep-2026-12/fixes/batch3-builder.png` and `batch3-preview.png` in the parent folder.
**Files:**
- edited: `components/builder/BuilderShell.tsx`, `components/ui/SegmentedViewToggle.tsx` — **F16 (part).** Below 1280px the Edit / Preview pill floats over the bottom of the form, and a field reached with Tab (or tapped where it showed) took the keyboard underneath it: measured on the Experience step, two of nine fields on a phone and two of nine in an 1100px laptop window. When a control takes the keyboard under the pill, the form now scrolls it 12px clear. Only for `:focus-visible` (every text field; a button or a list only from the keyboard), so nothing moves under a pointer mid-click. After: 0 of 9 on both.
- edited: `lib/skills/suggest.ts`, `lib/skills/suggest.test.ts`, `components/builder/steps/SkillsStep.tsx`, `components/builder/DomainChip.tsx` — **F53.** With no field known, the Skills step offered the first eight "must" entries of the whole skill bank as "Commonly asked for": Salesforce, B2B Sales, Key Account Management, Pipeline Management, Negotiation, Google Ads, Meta Ads, SEO, to a light vehicle driver and to anyone else whose job title matches none of the 16 fields. "Also common" was ten more of the same (HubSpot CRM, Zoho CRM, …), which also kept the general strengths from ever showing. Without a field, a bank entry is now offered only when the CV shows it or the analysed job asks for it; "Also common" holds the general strengths; and the step asks for the field in place ("Choose your field to see the skills employers usually ask for in it." with the same pill as on the Personal step). A field, picked or read from the headline, works as before.
- edited: `lib/templates/capabilities.ts`, `lib/templates/capabilities.test.ts`, `components/builder/CustomizePanel.tsx` — **F63.** On ATS Clean with Highlights off a new colour changes one 2px line (0.3% of the page's pixels, measured) and the panel said nothing. One sentence under the swatches: "On this template your colour is the one line under your name and details. Switch Highlights on to use it on labels, headings and skills too." It goes when Highlights is on. The other five templates that show the colour with Highlights off use it on headings, rules and the headline (0.7% to 1.8%) and get no sentence.
- new: `lib/templates/breakable.tsx`; edited: `lib/templates/executive.tsx`, `corp-sidebar.tsx`, `onyx.tsx`, `sandstone.tsx` — **F34 (preview only).** The four sidebars set `word-break: break-all` on contact lines, so a long email or link ended a line wherever it was full ("krishna" / "murthy", "exampl" / "e.com"): 10 such breaks across the four on the long-name CV. They now end a line where the PDF does (after `.` `/` `-` `_`, before `@`), from the same function (`separatorPieces`): 0 mid-word breaks on all 14 templates, nothing outside the band. ATS Clean, Harvard and Executive Split, named in the finding, already broke at a hyphen with this CV and were left.
- edited: `lib/templates/classic.tsx` — **F37 (preview only).** With languages and no certifications, the Languages block kept to 48% of the page, its rule stopping halfway; the PDF gives it the full width. Two columns now only when there are two lists.
- edited: `lib/templates/harvard.tsx` — **F66 (preview only).** On a CV with an Arabic place name the contact line read "Abu Dhabi, UAE · 0505 000 50 971+ | أبوظبي، الإمارات": the phone number backwards and inside the place name. Each detail on that line is now read on its own (`unicode-bidi: isolate`), as the PDF sets them. The other 13 templates were checked with the same CV: in order before and after.
- edited: `CLAUDE.md` — three bullets under "Builder fields and wording", and a sentence each on `Breakable`, the single list in a `PairRow`, and the Harvard line.
**Notes / risks / follow-up:**
- **No PDF and no Word file changes.** `fidelity:pdf` passes with no cell regressed, also for `--persona=bilingual`. The three preview fixes change what a person sees on screen on Classic (only with languages and no certifications), Harvard (only with Arabic on the contact line) and the four sidebar templates (only where a contact line is too long for the band); in each case the screen now matches the download.
- **F16 is part fixed.** The pill still floats over whatever is at the bottom of the screen while reading or scrolling, in the Edit tab and over the CV in the Preview tab; only the field being typed in is kept clear. Docking it in a bar of its own would end that and costs about 70px of every phone screen: a design decision for the owner. JD Match has the same pill and was not touched.
- **F53: what a driver sees now.** No "commonly asked for" list, the field question, and eight general strengths under "Also common". None of the 16 fields is a driver's (Logistics & Supply Chain is the nearest); a list for drivers, guards, cleaners and technicians is content work that was not done here.
- **Left out on purpose.** **F46** (section headings are widely spaced on screen and tight in the PDF): `CVDocument.tsx` records the difference as deliberate, and matching it would tighten the headings of most templates on screen and in the template gallery, so it goes to the owner as a question. **F64** (the Share button's weight) is his growth call.
- The preview knows no slack: an address a few points wider than the band breaks at a separator on screen and stays whole in the PDF.
- Checks: typecheck, `npm test` (1,217 unit tests), lint at 11, `smoke:pdf`, `smoke:builder` and `fidelity:pdf` on a production build (application pack off).
**Suggested commit:** fix(builder): detail sweep F16, F34, F37, F53, F63, F66: a focused field clears the pill, no skills offered on no basis, the preview breaks links and lays out lines as the PDF does

## [2026-12-11 03:02] Released: the detail sweep's second ten and the template picker badges (PR #72, main 7d4e201)

**Goal:** the owner's "Yes, release it" (11 Dec) to the two entries below: the detail sweep's second batch (F26, F54 to F62; entry of 02:47) and the template picker badges (PR #63; entry of 02:40, another session's work, which was already on `stagingmmc` and was named to him as part of this release).
**Files:**
- none changed for the release itself. PR #72 (`stagingmmc` d0d48b4 into `main`) merged as 7d4e201 on 11 Dec 2026, 02:59 (+04). Its own CI run passed (typecheck, lint, test, builder smoke, PDF smoke) and it was merged with `--match-head-commit`.
- edited: `ROADMAP.md` (the sweep line), this file.
**Notes / risks / follow-up:**
- **Checked on app.makemycv.ae after Vercel reported the deployment complete (03:00), with the analytics hosts blocked, no download and no rating tapped.** All ten measure as on staging: the Continue button moves 0px when LinkedIn is left with "maria santos" in it and the line reads "This should look like linkedin.com/in/yourname"; an empty CV is greeted with "Let's build this out,"; "Degree attested"; the add button is under the list on Languages, Certifications and Education; Level buttons are named; lists read "Select…" and "optional" is 12px in the muted colour; the city pin is 0px off its list; one sign in the Extras header; the pill's ring is on the pill; "red" stays with the amber line and "#abc" becomes "#aabbcc"; the font list reads "Inter: plain and modern". The template picker shows a badge row on all 14 cards (ATS-Friendly or Design-led, with Recommended or New beside it where it applies).
- Not checked on production: anything that needs a download (it would count as an export).
- Open in the sweep after this: 38 findings, the rest of F14, F55 and F62, and the questions for the owner (`docs/builder-detail-sweep-2026-12/FINDINGS.md`, parent folder).
**Suggested commit:** docs: the detail sweep's second ten and the template badges are released

## [2026-12-11 02:47] Detail sweep, second batch of ten: fields that keep their place, and one way of saying small things (F26, F54 to F62)

**Goal:** the owner's "Yes, build it" (11 Dec) to the next ten findings of the builder detail sweep that change no CV (`docs/builder-detail-sweep-2026-12/FINDINGS.md` in the parent folder, tracker row 22). Each was reproduced on `stagingmmc` 53006a4 before it was touched (`_cowork/detail-fixes-2026-12-11/shots.mjs before`, parent folder); all ten held. No template, PDF or Word file changes. Staging only. Before and after pictures: `docs/builder-detail-sweep-2026-12/fixes/batch2-fields.png` and `batch2-wording.png` in the parent folder.
**Files:**
- edited: `components/forms/Field.tsx`, `components/builder/steps/UAEEssentialsStep.tsx`, `lib/sanitize.ts` — **F26.** A loosely typed LinkedIn or Website got its amber line when the field was left: the fields below dropped 24px (so did the Continue button: the lost-click fault of the 2026-10 audit), the field's icon slipped 12px out of line with the input, and the label was tied to no control. The line is now `Field`'s `notice` with a new `reserveNotice` (its room is always there), the input is the Field's only child, and the two lines are worded alike ("This should look like linkedin.com/in/yourname" / "… www.yourportfolio.com"). Measured after: Continue moves 0px, icon offset 0px.
- edited: `components/builder/steps/PersonalStep.tsx` — **F58.** With "Other city…" the pin hung between the list and the input (28px off the list's centre) and the "City / Emirate" label was tied to neither. The Field now holds the list alone and the input follows it: the pin is inside the list and the label names it.
- edited: `components/builder/DomainChip.tsx`, `app/globals.css` — **F60.** The keyboard ring of the "Tailored for" pill was a square 44px box around the list inside the 34px pill. It is drawn on the pill (`.ff-domain-chip`, keyboard focus only).
- edited: `components/builder/steps/UAEEssentialsStep.tsx` — **F59.** "Extras" showed a plus that stayed a plus while open, beside a chevron that turns. The plus is gone.
- edited: `components/builder/CustomizePanel.tsx` — **F61.** "red" or "#abc" typed as a custom colour was swapped back for the old code without a word. Now "#abc" is read as "#aabbcc"; anything else stays in the field as typed, the CV's colour is unchanged, and the line under the field (always there: "A colour code: # and six characters, such as #1e5b54.") turns amber and says "Not a colour code. …". Nothing below it moves. **F62 (part).** The font list read "Inter", "Bricolage", "Instrument"; each now says what kind of face it is ("Inter: plain and modern", "Bricolage: more character", "Instrument: classic serif").
- edited: `components/forms/Field.tsx`, `components/builder/PhotoUpload.tsx`, `PersonalStep.tsx`, `UAEEssentialsStep.tsx`, `EducationStep.tsx`, `LanguagesStep.tsx` — **F57.** "required" (12px) and "· optional" (11px, paler, with a dot) are one style. Examples in empty fields all start with "e.g." (phone, email, LinkedIn and website did not). The six wordings of an empty list ("Select your emirate…", "Select status…", "Select availability…", "Select…", "Select attesting body...", "Select proficiency level") are all "Select…".
- edited: `LanguagesStep.tsx`, `CertificationsStep.tsx`, `EducationStep.tsx`, `ProjectsStep.tsx` — **F56.** The add button was above the list on four steps and under it on Experience. It is under the list on all five. Each language's Level button is read out as "Level for English: Full Professional" (it was tied to no label), and a click on the word "Level" reaches it.
- edited: `EducationStep.tsx` — **F55 (part).** "Degree Attested?" and "Attesting Body" are "Degree attested" and "Attesting body", like every other label.
- edited: `components/builder/steps/ReviewStep.tsx` — **F54.** An empty CV was greeted with "Nearly there, friend." beside 0/100 and a card saying "Getting started". Below 40 (the score's own "Getting started" band) the greeting is "Let's build this out," whatever is missing.
- edited: `CLAUDE.md` — two bullets under "Builder fields and wording".
**Notes / risks / follow-up:**
- **What a person will notice.** Under LinkedIn and Website there is one empty line's room (24px) where the amber line can appear, so the Extras box is that much taller. The add buttons on Languages, Certifications, Education and Projects are under the list, full width, where Education's and Projects' were small buttons in the card's top right corner. The rest is wording.
- **Left as they are, on purpose.** F55: "End year" still opens the full keyboard on a phone and gets no tick. People type "Present" or "Expected 2026" there, which number keys would block, and the tick marks the details the Review step asks for (degree, school, start), not optional ones. F26: the optional fields' line stays amber and the required email's red: one does not stop Continue, the other does. "maria santos" still becomes "https://mariasantos" when the field is left, with the line under it. F62: the Design panel keeps its two headings ("Your call" was the founder's wording, 2026-10-24), and the list shows no sample of each face (a browser's own list cannot be trusted to draw one). F64 (the Share button's weight) and F63 (ATS Clean's colour) were not taken: the first is a growth call for the owner, the second needs all eight Highlights templates read first.
- Checks: typecheck, `npm test` (1,207 unit tests), lint at 11, `smoke:pdf`, `smoke:builder` on a production build (application pack off; it clicks Continue on every step with a field focused, and runs axe on every step).
**Suggested commit:** fix(builder): detail sweep F26, F54 to F62: the LinkedIn line keeps its room, the city pin sits in its list, one wording for examples, lists and marks, add buttons under the list

## [2026-12-11 02:40] Template picker: both badges sit in the row above the thumbnail (PR #63 brought up to date with staging)

**Goal:** PR #63 (every picker card shows ATS-Friendly or Design-led, with Recommended or New beside it; entry of 8 Dec 06:20 below) could no longer be merged. On 10 Dec the detail sweep (F12, entry of 10 Dec below; released to production on 11 Dec, PR #71) took away the corner ribbon that PR had redrawn and put one pill in a row above the thumbnail, still a single badge by priority, so on `stagingmmc` the seven New cards again read only "New" and Classic only "Recommended". `stagingmmc` 1aa2e2d is merged into the branch and the PR's change is rebuilt on the new row. Both rules hold: the structural badge is on every card, and nothing is drawn over the thumbnail.
**Files:**
- edited: `components/templates/TemplateBadges.tsx` - `TemplateTag` draws what `pickerBadges()` returns: the structural pill first, then Recommended or New. Same pill colours as F12. `TEMPLATE_TAG_CSS` holds the row's layout: side by side on a card whose content is 200px or wider, one under the other on every narrower card. "ATS-Friendly" and "Recommended" side by side measure 191px, wider than a phone's card, and the row is two pills tall on EVERY narrow card, not only Classic, so the thumbnails line up across a grid row. `TemplateRibbon` and the flag from 8 Dec are gone, as F12 left them.
- edited: `components/builder/steps/ReviewStep.tsx` - prints `TEMPLATE_TAG_CSS` once in the step's style block; the card keeps `containerType: "inline-size"` so the row can read the card's width.
- edited: `lib/templates/index.tsx` - the comment above the registry says where the two tags are drawn.
- `COWORK_CHANGELOG.md` - the merge kept both sides; the 8 Dec 06:20 entry sits in date order.
**Notes / risks / follow-up:**
- **Measured** on a production build at 390, 375, 360, 320, 768, 900, 1280 and 1600 wide, all 14 cards: the first pill is the structural one on 14 of 14; no pill leaves its row, touches another pill or lies over the thumbnail; the thumbnails start at the same height on every card; no sideways scroll.
- **What a person will notice.** One under the other at 390, 375, 360, 320 and at 1280 (three cards across, card content 188px); side by side at 768, 900 and 1600. Where they stack, each card is 24px taller than after F12, and the six cards with one badge have an empty line under it. That is the price of the thumbnails lining up; the owner may prefer something else.
- Not from this change, seen again at 320 wide: on the selected card the "Selected" marker reaches the card's edge.
- Checks: typecheck, lint at 11, `npm test` (all 5 suites), `npm run build`, `smoke:builder` on the production build (49 checks).
**Suggested commit:** Merge stagingmmc into template-badges; both badges in the row above the thumbnail

## [2026-12-11 02:30] Released: the detail sweep's next three (PR #71, main 47d2c9c)

**Goal:** the owner's "Yes, release it" (11 Dec) to the entry below (F14 end-before-start hint, F12 template card badges, F13 download message).
**Files:**
- edited: this file, `ROADMAP.md` (one sentence). No code.
**Notes / risks / follow-up:** PR #71 from `stagingmmc` (1aa2e2d), merged as main 47d2c9c on 11 Dec at 02:22 (+04). The checks had passed on the push and passed again on the PR's own run before the merge. Checked on app.makemycv.ae once the deploy was ready, in a fresh browser with analytics blocked, nothing downloaded and no rating tapped (`_cowork/detail-fixes-2026-12-10/live-check.mjs` in the parent folder): a job dated "Mar 2023" to "Jan 2021" and a course dated 2019 to 2015 each show "This is earlier than the start. Check both." under the end field, and the field is not marked invalid; all 14 template cards carry the badge in its own row and none lies over a thumbnail. **F13 was not exercised on production** (it needs a download, which counts as an export): only its code was looked for in the released scripts, so it stands on the local checks of the same commit. Still open: the rest of F14 (free-text dates, the tick on "End", the Review list and export dialog). Open PR #63 (`template-badges`, another session) changes the same card badges and will need a merge with this. Nothing is left on `stagingmmc` that is not on `main` except this record.
**Suggested commit:** docs: the detail sweep's next three are released
## [2026-12-10 15:52] Detail sweep, next three: an end date before the start gets a line, and nothing on the Review step is drawn on top of something else (F14, F12, F13)

**Goal:** the three items the owner said yes to building on 10 Dec ("Yes, build it"), from "Next in line" of the builder detail sweep (`docs/builder-detail-sweep-2026-12/FINDINGS.md` in the parent folder, tracker row 22). Each was reproduced on `stagingmmc` a6011d8 before it was touched; all three still held, and F13 measured worse on a phone than written (the Download button just pressed left the screen). No template, PDF or Word file changes. Staging only. Before and after pictures: `docs/builder-detail-sweep-2026-12/fixes/` in the parent folder (`F12-template-cards.png`, `F13-after-download.png`, `F14-end-before-start.png`).
**Files:**
- new: `lib/utils/dateOrder.ts` (+ `dateOrder.test.ts`, 9 tests); edited: `components/forms/Field.tsx`, `components/builder/steps/ExperienceStep.tsx`, `EducationStep.tsx` — **F14.** A job or a course whose end is before its start ("Mar 2023" to "Jan 2021", 2019 to 2015) gets one amber line under "End": "This is earlier than the start. Check both." Nothing is blocked or corrected and the CV prints what was typed, as before. It is said only when it is certain: both dates must be readable ("Mar 2023", "March, 2023", "03/2023", "3.2023", "2023-03", "2023") and a year alone covers the whole year, so "2021" is not before "Mar 2021"; "Present", "soon", "Summer 2019" and a day/month/year are never compared. The line is a new `notice` prop on `Field` (amber, tied to the input with `aria-describedby`, no red border, no `aria-invalid`); it follows the two values as they are typed, never blur, so it cannot move the Continue button during a click.
- edited: `components/templates/TemplateBadges.tsx`, `components/builder/steps/ReviewStep.tsx` — **F12.** On the 14 template cards the diagonal corner ribbon lay over the thumbnail's top-right corner, which is where most templates print the photo, and the magnifier button lay over the end of each description. The badge is now a pill in a row of its own above the thumbnail (`TemplateTag`, same single badge, same colours as the pills in the full-page preview), and the description ends before the button. Each card is 26px taller. `TemplateRibbon` is gone; nothing else used it.
- edited: `components/builder/BuilderShell.tsx`, `components/builder/DownloadSupportCard.tsx` — **F13.** After a download the green "downloaded" message was a toast that landed on "Share MakeMyCV" and the template cards (on a phone, on the score card), and the strip that opens under the progress bar pushed the whole page down by its height: the Download button just pressed moved 131px on a laptop and 205px on a phone, off the screen. Now (1) the strip says it, as the first words of its sentence ("Your PDF downloaded — check your Downloads folder. Want a person to read it too? …"), and no toast is drawn; the toast stays for a backup, which opens no strip. (2) When the strip opens after a download started inside the form, the form is scrolled by what the pressed button moved, before the paint, so the button stays under the pointer and the strip takes the top of the view instead; on a laptop the Review step's pinned left column is scrolled for the rest. Closing the strip gives the same amounts back. If the button cannot be brought back exactly, nothing is scrolled. A download from the top bar scrolls nothing.
- edited: `CLAUDE.md` — two bullets under "Builder fields and wording": the date rule, and "nothing on the Review step is drawn on top of something else".
**Notes / risks / follow-up:**
- **Measured** on a production build with the production switches on (`_cowork/detail-fixes-2026-12-10/shots.mjs` and `paths.mjs` in the parent folder), at 1700, 1440 and 390 wide. F12: the ribbon lay over the thumbnail on 14 of 14 cards before, the badge on 0 of 14 after; no description runs under the button. F13: the pressed button moved 131px (laptop) and 205px (phone) before, 1px after; toast over template cards and buttons before, no toast after. Also checked: dismissing the strip puts the scroll back; a second download behaves the same; a top-bar download scrolls nothing; a download from the full-page preview (which closes itself) ends on the strip; a backup still gets its toast; "Export anyway" in the gate dialog keeps the Download button still.
- **What a person will notice.** The template cards look different: a small pill above each thumbnail where the corner ribbon was. **This is a change of look the owner chose once (the ribbon), so it is his to accept or send back.** After a download on the Review step, the heading "Looking good, …" and the top of the first row of template cards scroll out of view under the strip (they are one scroll away), where before the whole page dropped. On a phone the strip is 20px taller for a PDF (one more line of text).
- **Not done, on purpose.** F14's other half: the date fields still take any text ("soon", "yesterday" as a date of birth) and "Start" gets a tick where "End" gets none; only the end-before-start slip is flagged, and only on the two steps, not in the Review step's list or the export dialog. The strip is the same two offers at the same height: the review line is the paid test's exposure and the pack button was the owner's request, so neither was shortened. The strip's sentence now starts with the confirmation, which could move clicks on "Human review" either way: watch `human_review_post_export` at the next read.
- Checks: typecheck, `npm test` (1,207 unit tests), lint at 11, `smoke:pdf`, `smoke:builder` on a production build (application pack off), `fidelity:pdf` gate with no cell changed.
**Suggested commit:** fix(builder): detail sweep F14, F12, F13: a hint for an end date before the start, no ribbon over the thumbnail, the download message in the strip and the pressed button stays put
## [2026-12-09 11:55] Released: the preview no longer cuts a long sidebar name mid-word (PR #70, main 3efb7a4)

**Goal:** the owner's "Yes, release it" (9 Dec) to the entry below.
**Files:**
- edited: this file, `CLAUDE.md` (one sentence). No code.
**Notes / risks / follow-up:** PR #70 from `stagingmmc` (c4b7b26), merged as main 3efb7a4 on 9 Dec at 11:49 (+04). The checks had passed on the push and passed again on the PR's own run before the merge. Checked on app.makemycv.ae once the deploy was ready, in a fresh browser with analytics blocked, nothing downloaded and no rating tapped (`_cowork/detail-fixes-2026-12-08/name-check.mjs` in the parent folder): with the name "Rajesh Venkataraman Subramaniam-Krishnamurthy" the surname's second half is on one line in the preview on Executive, Onyx and Sandstone; before this release the same check showed it on two lines on Executive. The fault was on production from 11:33 to 11:49 on 9 Dec, in the preview only. Nothing is left on `stagingmmc` that is not on `main` except this record.
**Suggested commit:** docs: the sidebar-name preview fix is released
## [2026-12-09 11:45] Preview: a long surname is no longer cut mid-word in the sidebar (found on production after the release below)

**Goal:** fix a fault the group 2 commit (4af2d7a) put into the preview, seen on app.makemycv.ae in the check after the release: on Executive, "Subramaniam-Krishnamurthy" printed as "Subramaniam-" / "Krishnamurth" / "y" in the preview, while the PDF prints "Krishnamurthy" whole.
**Files:**
- edited: `lib/pdf/lineBreaks.ts` (+ test) — new `fitNameCss()`: the preview's size for a sidebar name (from `sizeToFit`, as before) and whether a word may be cut mid-word. 4af2d7a had put `overflow-wrap: break-word` on the name for every CV. CSS knows no slack: "Krishnamurthy" is about 1px wider than Executive's 160px column, so the browser cut its last letter off, where the PDF (and the preview before 4af2d7a) lets it run 1px into the padding. Now a word is cut only when it is still wider than the column and its slack at the smallest size, which is when the PDF cuts it too.
- edited: `lib/templates/executive.tsx`, `onyx.tsx`, `sandstone.tsx` — the name's style comes from `fitNameCss()`.
- edited: `CLAUDE.md` — the rule, in "Where a PDF line or a PDF page may break".
**Notes / risks / follow-up:** preview only; no PDF and no Word file changes. Who sees the fault on production until this is released: a CV on Executive, Onyx or Sandstone whose name has one word a few pixels wider than the sidebar's text column (on the test name, Executive only); their download is right. Why the checks missed it: the fidelity personas have short names, and the long-name pictures were made from the PDF. Checked: a production build with the long name on the three templates, surname on one line on each (`_cowork/detail-fixes-2026-12-08/name-check.mjs` in the parent folder; the same script against production shows two lines on Executive); typecheck, `npm test` (1,198 unit tests), lint at 11, `smoke:pdf`, `smoke:builder`, `fidelity:pdf` with no cell regressed. On `stagingmmc`, **not on `main`**: it waits for the owner's yes like any release.
**Suggested commit:** fix(preview): a sidebar name is cut mid-word only where the PDF cuts it
## [2026-12-09 11:40] Released: the detail sweep's fix-first ten (PR #69, main d6134b3)

**Goal:** the owner's "Yes, release both" (9 Dec) to the two entries below.
**Files:**
- edited: `ROADMAP.md`, this file. No code.
**Notes / risks / follow-up:** PR #69 from `stagingmmc` (4af2d7a), merged as main d6134b3 on 9 Dec at 11:33 (+04). The checks had passed on the push and passed again on the PR's own run before the merge. Checked on app.makemycv.ae in a fresh browser once the deploy was ready, with analytics blocked, nothing downloaded and no rating tapped: the main button reads "Continue →", the progress bar says "Personal Info", a headline typed as "Staff Nurse (ICU) - Level 2 / C# & C++" keeps every character, and the Review step shows "Download as Word", the sentence about the plain layout, no ".docx" and the box "Still to fill in" with "Personal Info: Email is still empty". **Not exercised on production:** a PDF download (it would count as an export), so the three PDF fixes stand on the checks of the same commit: the local production build, the stress sweep (0 of 252) and CI's PDF smoke. Found in that check: the preview cuts a long surname mid-word on Executive (entry above; fixed on `stagingmmc`, not released). No environment variable, analytics event, migration or site change went with the release.
**Suggested commit:** docs: the detail sweep's fix-first ten are released
## [2026-12-08 14:55] Detail sweep, group 2: three fixes that change a PDF (F43, F35 + F50, F39)

**Goal:** items 5, 6 and 7 of the "Fix first" list of the builder detail sweep (`docs/builder-detail-sweep-2026-12/FINDINGS.md` in the parent folder, tracker row 22): the ones that change how a downloaded PDF looks. Each finding was rendered again on `stagingmmc` e69956a before it was touched; all three still held, and F39 turned out wider than written (nine templates, Classic among them, not six). Staging only: **these change existing CVs, so they wait for the owner's yes.** Before and after pictures: `docs/builder-detail-sweep-2026-12/fixes/` in the parent folder.
**Files:**
- new: `lib/pdf/lineBreaks.ts` (+ `lineBreaks.test.ts`, 10 tests) — where a PDF line may break. `wholeWords` (the callback react-pdf asks about every word), `breakToFit` (a string wider than its column may end a line after `.` `/` `-` `_` or before `@`, with no hyphen drawn; anything that fits stays whole), `sizeToFit` (a name keeps its size unless one word is wider than the column), and `textWidthEm`, an estimate of a string's width per character class, measured with fontkit on the three PDF faces (within 4% on the test strings).
- edited: `components/pdf/CVDocument.tsx` — **F43.** The Professional PDFs printed a hyphen nobody typed where a centred row wrapped ("UAE •-", "Native / Bilingual-"). Cause: react-pdf asks its hyphenation callback about the runs of spaces too, and draws a hyphen after any word followed by something other than exactly one space; those rows use a two-space separator. The callback is now `wholeWords`, registered once for every template, which answers spaces one at a time. No other template had a visible fault from this, and their pages are unchanged.
- edited: `components/pdf/CVDocument.tsx`, `lib/templates/executive.tsx`, `onyx.tsx`, `sandstone.tsx` — **F35 + F50.** Sidebar of Executive, Onyx, Sandstone and Corporate. A long email or link was printed smaller by length (down to 5.8pt) and still ran out of the band, over the main column or off the paper; a long surname was cut at the band's edge ("Subramaniam-Kr"). Now every contact line is a `SidebarLine`: full size, and a string too wide for the band wraps at a separator inside it. The four size-by-length steps are gone. The name wraps after its hyphen and is made smaller only when one unbroken word is wider than the band (never below 70%); the preview uses the same function with the same numbers, so the two agree. A string may run into half the band's side padding before it is broken (`slack`): an address 3pt too wide reads better whole than cut in two.
- edited: `components/pdf/CVDocument.tsx` — **F39.** A page could end on a section heading with nothing under it, or on a bullet's dot with its text on the next page. Three causes in react-pdf, each fixed at the shared primitive: `minPresenceAhead` is ignored on a node with no sibling before it (`KeepAnchor`, an empty View, in `PdfHeading`, the new `SideLabel` and Classic's `heading()`); a heading View could itself be split, leaving the label behind its rule (`wrap={false}`); and a heading followed by a block that cannot break (an education entry, a project) needs to move with it whatever its height (`keepWithFirst`, 21 places). Bullet rows are `wrap={false}`, so a dot never stays behind. Languages and Certifications side by side (Classic and the two Professionals) are a `PairRow`: the two headings are one unbreakable row, because with a keep rule on each heading one column went to the next page while its neighbour stayed (the fidelity check caught that on the first pass, as a changed section order on Professional). Banner's "first heading" counter became a pure lookup (lint: a render-time reassignment).
- edited: `CLAUDE.md` — "Where a PDF line or a PDF page may break": the three rules and why.
**Notes / risks / follow-up:**
- **Measured.** One long CV in 18 lengths on each of the 14 templates (252 PDFs, `_cowork/detail-fixes-2026-12-08/sweep.cjs` in the parent folder), counting pages that end on a bare heading or a bare dot: 46 of 252 before (Classic 7, Modern 6, ATS Clean 5, Gulf 1, Chronicle 3, Onyx 6, Sandstone 4, Professional 7, Professional Photo 7), 0 of 252 after. A finer run on Classic and the two Professionals (72 lengths each, `FINE=1`), which also checks that the two side-by-side headings stay on one page and neither is bare in its own half: 84 of 216 before, 0 of 216 after. Five test CVs on 14 templates before and after, compared text run by text run: 54 of 70 PDFs are identical; the 16 that differ are the sidebar templates with a long name or address, the two-page cases the keep rule moved, and the Professional rows.
- **What an existing CV's owner can see.** (1) Professional: the stray hyphen is gone; nothing else moves. (2) The four sidebar templates, only with a name, email or link too wide for the band: that line now takes two lines at full size, so the sidebar below it sits one or two lines lower (on the long test CV, Corporate's certifications moved to page 2). A CV whose strings fit is unchanged. (3) Any template, only on a CV of two pages or more where a page ended on a bare heading or dot: the heading or bullet moves to the next page.
- **Trade-offs taken.** A wrapped email is two strings in the PDF's text layer ("name.surname" / "@example.com"); its `mailto:` link is whole. The old code avoided that by shrinking, and failed at it. A bullet no longer splits across two pages: a long bullet at a page end moves whole. A heading moved by the keep rule keeps its section gap above it on the new page (13 to 16pt lower than a page that starts with text), as headings moved by the old rule already did.
- **Left as it is.** The preview still breaks a long sidebar address anywhere (`break-all`) while the PDF breaks at separators; the name agrees in both.
- Checks: typecheck, `npm test` (5 suites, 1,197 unit tests), lint at 11, `smoke:pdf`, `smoke:builder` on a production build (application pack off), `fidelity:pdf` gate passed with no baseline changed (42 cells; the page-1 block difference moved on three two-page cells, inside the gate's 3 points: ATS Clean dense 10.26 to 9.63, Chronicle dense 9.67 to 9.43, Professional dense 2.03 to 2.98).
**Suggested commit:** fix(pdf): detail sweep group 2: no stray hyphen, long names and addresses wrap inside the sidebar, no heading or bullet dot alone at a page end
## [2026-12-08 14:20] Detail sweep, group 1: seven fixes that change no CV (F01, F04 to F11, F15, F18 to F21, F24, F25)

**Goal:** the "Fix first" list of the builder detail sweep (`docs/builder-detail-sweep-2026-12/FINDINGS.md` in the parent folder, tracker row 22), the items that change no CV. Each finding was looked at again on `stagingmmc` e69956a before it was touched; all still held. Staging only.
**Files:**
- edited: `lib/sanitize.ts`, new `lib/sanitize.test.ts`, `components/builder/steps/UAEEssentialsStep.tsx` — **F04.** The name-like fields dropped characters as they were typed, with no message: "Staff Nurse (ICU) - Level 2" became "Staff Nurse ICU - Level 2", "C# / C++ Developer" became "C / C Developer", "O’Brien" lost its apostrophe when a phone typed the curly one. Each field now keeps what the templates, the PDF and the Word file already print: brackets, the curly apostrophe and the comma everywhere, and a digit in a name ("John 3rd"); `# + / & : |` and the two dashes in job titles, headlines and degrees (and `!` in company names); `/` and `&` in places, languages and nationality, which has its own rule now (`sanitizeNationalityLive`) because it shared the person-name one. Still removed: emoji, `< > { } [ ] = * @ $ % ^ ~` and control characters. Skills, phone, email, year and grade are unchanged.
- edited: `components/builder/steps/ReviewStep.tsx`, `components/builder/BuilderShell.tsx` (`EXPORT_COPY`), `components/coverletter/CoverLetterPanel.tsx`, `components/jdmatch/JdTailor.tsx` — **F01 + F06.** One name, "Word": the buttons read "Download as Word" (they read "Export .docx", "Download .docx" and "Word (.docx)"), the hint reads "PDF is best for applications. The Word file is a plain, editable layout: it does not follow the template.", and the message after the download says the same (JD Match’s Word button has it as a tooltip). The two error messages say "the Word file" and "the PDF".
- edited: `components/preview/TemplatePreviewModal.tsx` — **F05.** The full-page preview has a solid header bar. Its title, ribbons and "does not print your date of birth" notice were drawn on a see-through backdrop, on top of the builder's logo, score and step bar. The page below it is scaled exactly as before.
- edited: `components/builder/steps/ReviewStep.tsx` — **F21.** The amber box names the missing detail under its step ("Personal Info: Email is still empty"), from `getMissingItems()`, the list the export dialog already used. It said "2 sections recruiters expect are still empty: Personal Info, Education" when one email and one school name were empty. Title "Still to fill in"; the sentence above it counts details, not sections.
- new: `lib/utils/photoSetting.ts` (+ test); edited: `components/builder/CustomizePanel.tsx`, `components/builder/steps/PersonalStep.tsx`, `lib/templates/capabilities.ts` (+ test) — **F24 + F25.** One photo setting for two screens: "Hidden" in the Design panel now switches off "Show photo on CV" on the Personal step, and switching it on there shows the photo again in the shape it had (it did nothing while the shape was "hidden"). The Design panel draws the Photo control only where it changes the page: not on a CV with no photo; on Harvard and Professional one line says the template prints no photo; on Professional Photo, which is always round, it offers Round and Hidden (`TEMPLATES_WITH_FIXED_PHOTO_SHAPE`, checked against the template sources). **How a photo prints is unchanged**: a photo, the switch on and a shape other than "hidden", as before; no saved CV is rewritten until its owner taps one of these controls.
- edited: `components/builder/CustomizePanel.tsx` — **F10 + F11.** The colour every new CV starts with is a twelfth swatch ("Pine"), so it is ticked, the custom-colour field starts closed and the swatches make two rows of six. For screen readers: Round / Square / Hidden and Off / On are named groups whose buttons say which is selected, the eight slider buttons are named after their slider ("Decrease page margins"), and each slider reads "3 of 5".
- edited: `lib/scoreEngine.ts` (+ test), `components/builder/StepBeads.tsx`, `StepHeader.tsx`, `NavigationButtons.tsx`, `app/globals.css` (`.cv-nav-row`), `components/builder/steps/ExperienceStep.tsx`, `EducationStep.tsx`, `SkillsStep.tsx`, `app/builder/BuilderClient.tsx`, `lib/utils/steps.ts` — **the wording pass.** F07: the score card says "Excellent CV" where the top bar says "Excellent" (it said "Outstanding CV"), and the lowest band is "Getting started" in both places; a test pins that the card's words start with the chip's. F08: the progress bar says "Personal Info" (it said "Contact"), the tiny labels print the full name where the segment has room and its first word where not (no "UAE Ess."), and the second "STEP 06 / 10" beside the heading is gone (screen readers still hear "Step 6 of 10"). F09: the main button reads "Continue →" on every step, and Skills has the "Skip for now" its neighbours Experience and Education have. F15: at 375px no button breaks its words: the Back / Skip / Continue row tightens its paddings, and paired buttons drop below each other. F18: one "No work experience yet?" line, only while the CV has no job (there were two, also on a CV with four jobs). F19: the AI button is "Suggest bullets with AI" in both places; "(% , AED" lost its stray space. F20: UAE Essentials' tip no longer repeats its subtitle, and Summary gives one length (the counter's 30 to 120 words) instead of "2–3 lines" twice as well.
- edited: `scripts/builder-smoke.mjs` — follows the new button names ("Continue →", "Download as Word") and the box title.
**Notes / risks / follow-up:** nothing here changes a template, the PDF or the Word file. Three things a person will notice that are more than wording: Skills can be skipped (the Review step and the export dialog still say a skill is missing); the Design panel shows no Photo control on a CV without a photo; and "Hidden" now also flips the Personal step's switch. Left as it is: "Certs" still stands for "Certifications" under the bar where the segment is narrower than the word (it is one word and does not fit at 1280px); the CV checker's own score words (`components/resume-checker/ScoreRing.tsx`) were not part of the finding. Checks: typecheck, `npm test`, lint at 11, `smoke:pdf`, `smoke:builder` on a production build, `fidelity:pdf` with no cell changed. Before and after probes and pictures: `_cowork/detail-fixes-2026-12-08/g1/` in the parent folder.
**Suggested commit:** fix(builder): detail sweep group 1: characters kept in name-like fields, one name for Word, one photo setting, wording pass
## [2026-12-08 10:05] Describe yourself: schooling said without a degree name is kept ("high school", "12th pass")

**Goal:** the first live draft (a made-up description, sent to production after the switch-on) left out "I finished high school in 2018". Find out why and fix it.
**Files:**
- edited: `lib/describe/prompt.ts` — the prompt had no section about education at all. Asked ten times with the same description, the model wrote the schooling as an entry with a year and nothing else (no level, no school) five times, and `readDescribeReply()` drops an entry with nothing to print, as it should. A new EDUCATION paragraph says that schooling with no degree name is still education and the level the person said goes in `degree` ("High school", "12th pass", "Matric", "Secondary school", "electrician course"), that a country or city alone is not a school, and that an entry with a year alone is not returned. The checks are unchanged: the level is still kept only when it is made of the person's own words.
- edited: `lib/describe/guards.ts`, `lib/describe/reply.ts` — from the review of PR #68: the CV has no "not completed" field, so "I started BCom but did not finish it" could come out as "BCom", a qualification the person does not have. `unfinishedStudies()` finds the courses the text says were not finished ("did not complete", "dropped out", "left after", "failed" in the same sentence; with two courses in a sentence it is read part by part, and a part that names none belongs to the course named just before it) and the reader leaves them out and counts them. A degree that says so itself in the person's words ("12th fail", "Diploma in hotel management (not completed)") is kept. The prompt says the same.
- edited: `lib/describe/prompt.test.ts`, `guards.test.ts`, `reply.test.ts` — the prompt sentences are pinned; unfinished-course cases (89 tests in this folder).
- edited: `scripts/describe-eval.mjs` — six more made-up people: four whose schooling has no degree name (high school, 12th pass, matric plus a course, secondary school) and two who did not finish a course; thirteen cases now.
**Notes / risks / follow-up:** measured against the real model (Haiku 5.5, low effort): the same description ten times before the change kept the schooling 5 times of 10, after it 10 of 10; the full run of thirteen kept every finished schooling entry and the injection case still got no MBA. The two unfinished-course cases, five runs each: "did not complete it" printed as "Diploma in hotel management (not completed)" every time; "dropped out" was left out every time (the model wrote "not completed", which the person had not typed) and the review screen counts it. A wrongly dropped course is the cheap error: a finished course in a sentence that also says something else failed ("finished high school and then failed the driving test") is left out too. Not covered: a course still going on ("pursuing MBA") prints bare, as it did before. About 200 more input tokens a draft, so the cost is as before (about 0.0005 USD). Seen and left alone: where the person names no degree the model sometimes puts "High school" in `school` rather than `degree`; either prints. No page change, no new event, nothing new sent or stored.
**Suggested commit:** fix(describe): schooling with no degree name is kept as the person said it
## [2026-12-08 09:36] Released: bold personal-details labels and the Highlights switch

**Goal:** the owner's "Yes, release it" (8 Dec) to the two entries below.
**Files:**
- edited: `ROADMAP.md`, this file. No code.
**Notes / risks / follow-up:** PR #67 from `stagingmmc` (38a8636), merged as main 35b63ff. The checks on the commit had passed on its push to `stagingmmc`; the PR's own run of the same jobs was still going at the merge (main held nothing staging did not: its one extra commit is the merge of #66). Checked on app.makemycv.ae in a fresh browser after the deploy was ready (nothing downloaded, no rating tapped): the Design panel shows the Highlights switch with its own sentence on Classic, ATS Clean, Modern, Professional and Banner and no switch on Executive and Harvard; switching it on for Classic is saved and brings the colour swatches back; the preview pages print skills in boxes on Classic, ATS Clean, Modern, Banner and Professional with the switch on; the personal-details labels are bold on Harvard and Professional. No environment variable, analytics event or site change goes with it. Still to do, by the owner: send the reply to the user who asked (draft in the parent folder, `_cowork/highlights-2026-12-08/reply-to-subahan.md`). Not done: renamable sections (his "Software" heading), on the on-hold list.
**Suggested commit:** docs: the Highlights switch and the bold labels are released

## [2026-12-08 10:40] Highlights and bold labels across the templates, not only the two the user named

**Goal:** the owner's point on the entry below: the user showed a direction, so apply it wherever it fits. All 14 templates were put side by side with the same sample CV and read on the three things he raised: are the personal-details labels emphasised, do skills print as a line or as boxes, can the user choose the colour.
**Files:**
- edited: `lib/templates/harvard.tsx`, `lib/templates/professional.tsx` (both Professional variants), and their PDF layouts in `components/pdf/CVDocument.tsx` — the personal-details labels are bold for everyone. Harvard printed "Nationality: Emirati" in one weight; Professional printed the label lighter than the value. Same words.
- edited: `lib/templates/banner.tsx`, `chronicle.tsx`, `gulf-standard.tsx`, `professional.tsx` and their PDF layouts — the Highlights switch. These four print skills as a line of text; with the switch on they print as boxes in a tint of the chosen colour. Chronicle, Gulf Standard and Professional also put the colour on the labels (Banner's are in the colour already).
- edited: `lib/templates/modern.tsx` and its PDF layout — the Highlights switch. Modern printed in fixed slate and emerald with no colour control; on, the pills, their labels and the section headings take the chosen colour. Off, nothing changes.
- edited: `lib/templates/capabilities.ts` — `TEMPLATES_WITH_HIGHLIGHTS` is now eight ids; Modern left `TEMPLATES_WITHOUT_ACCENT` and joined Classic in `TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS`; new `highlightsSummary(templateId)`, the sentence under the switch, which differs by template because they start from different places.
- edited: `lib/templates/skillItems.tsx` (`SkillChips` can centre its rows, for Professional), `components/builder/CustomizePanel.tsx` (prints `highlightsSummary`), `lib/templates/capabilities.test.ts` (one more test; the PDF count is per layout because the two Professionals share one), `scripts/pdf-smoke.tsx` (eight `-highlights` PDFs), `scripts/builder-smoke.mjs` (Modern, Banner, Executive), `CLAUDE.md`, `ROADMAP.md`, `DECISION_LOG.md`.
**Notes / risks / follow-up:** what was left alone and why. Executive, Executive Split, Corporate, Onyx and Sandstone already print skills in boxes or a sidebar list, already emphasise the labels and already take the colour, so they get no switch. Harvard gets the bold labels and nothing else: boxes and colour would stop it being the Harvard format. Visible to existing users without any switch: the bold labels on Harvard, Professional and Professional Photo (and ATS Clean, from the entry below). Everything else is behind the switch, off by default. Checked: `tsc`, `npm test` (5 suites, 1,166 unit tests), lint at 11, `smoke:pdf` (every template, plus the eight with the switch on), `smoke:builder` on a production build, `fidelity:pdf --gate` with the switch off (42 cells, none regressed against the baseline) and the six new templates with the switch on (text 100% on all six; Banner's block difference is 11.2% against 9.4% without the switch, the same pre-existing wrap difference in its profile paragraph). Pictures in the parent folder, `_cowork/highlights-2026-12-08/` (`audit-before-*.png`, `after-on-*.png`, `fidelity-highlights-all/`). Found on the way, for the detail sweep and not fixed here: the builder smoke's accessibility pass only passes because Classic is the selected template when it runs; with Executive selected the live preview fails the contrast check on the pages that show it. On `stagingmmc`, not on `main`.
**Suggested commit:** feat(templates): Highlights on six more templates; bold personal-details labels on Harvard and Professional

## [2026-12-08 08:55] Highlights on ATS Clean and Classic; bold labels on the personal-details line

**Goal:** the second email from the user whose first one led to the skills release of 5 Dec. He asked for (1) the labels "Visa:", "Available:", "Driving licence:", "Nationality:" on ATS Clean in bold or in a colour, and (2) a more modern look for ATS Clean and Classic that keeps their structure: skills in boxes, labels in a colour, ideally a colour he can choose. The owner asked for it to be built and tested.
**Files:**
- new: `lib/templates/highlights.ts` — `highlightsOn(settings)` and `resolveHighlights(theme)` (label and heading ink, chip fill, chip border), read by the preview and the PDF so the two cannot drift. Opaque colours only, for the PDF.
- edited: `lib/types/cv.ts` — `CvSettings.highlights?: boolean`. Undefined or false is the plain layout, so no saved CV changes.
- edited: `lib/templates/ats-clean.tsx`, `components/pdf/CVDocument.tsx` (ATS Clean) — the personal-details labels are bold for everyone (same words, same order, same separators). With Highlights on: skills as boxes, labels, section headings and their rules in the chosen colour.
- edited: `lib/templates/classic.tsx`, `components/pdf/CVDocument.tsx` (Classic) — with Highlights on: skills as boxes, labels and section headings in the chosen colour. Off, Classic is exactly as before.
- edited: `lib/templates/skillItems.tsx` (`SkillChips`), `components/pdf/CVDocument.tsx` (`PdfHighlightSkillChips`) — the boxes, on the existing chip primitives; right-to-left lists keep their order.
- edited: `lib/templates/capabilities.ts` — `TEMPLATES_WITH_HIGHLIGHTS` (ATS Clean, Classic), `TEMPLATES_ACCENT_ONLY_WITH_HIGHLIGHTS` (Classic), `accentShows(templateId, settings)`. Classic left `TEMPLATES_WITHOUT_ACCENT`.
- edited: `components/builder/CustomizePanel.tsx` — a "Highlights" Off / On switch above Colours, drawn only for the two templates. On Classic the fixed-colours line now ends "Switch on Highlights to choose a colour." and the swatches appear when it is on.
- edited: `lib/utils/docxExport.ts` — the Word export prints the same labels in bold (it printed them plain). Same text.
- edited: `lib/templates/capabilities.test.ts` (4 new tests), `scripts/pdf-smoke.tsx` (two extra PDFs with the switch on), `scripts/builder-smoke.mjs` (switch on and off on Classic), `scripts/pdf-fidelity.mjs` and `lib/data/preview-profiles.ts` (persona `highlights`, `/preview/<id>?persona=highlights`), `DECISION_LOG.md`, `ROADMAP.md`, `CLAUDE.md`.
**Notes / risks / follow-up:** opt-in on purpose. Classic is the default template and the stored colour defaults to teal, so reading the colour without a switch would have turned every Classic CV teal; and ATS Clean's plain skills line was a decision of the October template audit (defect 9), which stays the default. The boxes are still plain text in the PDF: the text layer reads the same words in the same order (fidelity run: text 100% on both templates). Checked: `tsc`, `npm test` (5 suites), lint at 11, `smoke:pdf`, `smoke:builder` against a production build, the fidelity triptychs for both templates with the switch on and off, and the PDF and Word files downloaded from the builder itself (pictures and files in the parent folder, `_cowork/highlights-2026-12-08/`). ATS Clean's preview and PDF differ by about 10% in vertical position with or without the switch; that was there before (baseline 10.51) and is not from this change. Not done: the "Software" heading in his mock-up is a renamed section, which is F1 on the on-hold list (second time the same user reaches for it); the Word export has one layout for every template and gets no boxes or colour. On `stagingmmc`, not on `main`: the release is the owner's call because it adds a design option he has not seen.
**Suggested commit:** feat(templates): Highlights switch on ATS Clean and Classic; bold personal-details labels

## [2026-12-08 07:55] Describe yourself: links on every ending, Escape while drafting, and what a full list cuts off

**Goal:** three more findings, from the review of PR #66, fixed before the feature goes live.
**Files:**
- edited: `lib/describe/shared.ts` — the bare-address matcher of 07:15 knew a dozen endings, so "sana.me", "sana.co" or "sana.ai" still went to the AI provider. It now knows the common endings and every country's two letters, and `looksLikeAddress()` leaves alone what is written like an address and is not one: a name on `NAMES_LIKE_ADDRESSES` (longer now: Bayut.com, Propertyfinder.ae, Amazon.ae), an ending with a capital in text that is not all capitals ("Sales.Net profit", "Sr.QA", "Open.AI"), a short form before the full stop ("asst.hr", "Pvt.Ltd.in"), a time ("10.pm"), and an ending that is an everyday word (`WORD_ENDINGS`: "lulu.in 2019", "emaar.site engineer", "dubai.al futtaim") unless the address has a path or three parts.
- edited: `components/builder/DescribeDialog.tsx` — Escape did close the dialog while a draft was being made, though the Cancel button and the backdrop were disabled. The request went on, and its draft then opened the review screen on someone who had just left. Escape is ignored while drafting.
- edited: `lib/describe/reply.ts`, `lib/importers/adapter.ts`, `components/import/MappingReview.tsx` — a reply with more jobs, bullets, skills, languages, courses or certificates than a draft holds was cut without a word. What is past a limit is now counted (`dropped.cut`, apart from `dropped.total`: nothing was wrong with those), passed to the review as `viaDescription.cut`, and the review note says in its own sentence how many were left out for length.
- edited: `lib/describe/shared.test.ts`, `reply.test.ts`, `route.test.ts` (84 tests in this folder); `CLAUDE.md`.
**Notes / risks / follow-up:** the link promise still has one gap, on purpose, and `CLAUDE.md` names it: an address on an ending that is also an everyday word, typed with two parts and no path ("sana.in", "sana.it", "sana.design"), is sent, because the same letters are far more often a sentence end with no space ("lulu.in 2019"). Removing those would take employers out of the drafts of the people this feature is for. A file name with a country ending ("notes.md", "app.py") is removed as a link; nothing is invented, the words are just not sent. tsc clean, lint 11/11, `npm test` passes, `smoke:describe` passes on a production build with the switch on.
**Suggested commit:** fix(describe): links on every ending; Escape waits for the draft; items cut for length are counted

## [2026-12-08 07:15] Describe yourself: bare web addresses are removed; "current" and nationality are tied to the person's own words

**Goal:** three findings from the review of PR #64, fixed before the feature goes live. Each one let the draft, or what is sent, say more than the page promises.
**Files:**
- edited: `lib/describe/shared.ts` — `stripContact()` also removes an address typed without "https://" or "www." ("sana.com", "sana.co.uk", "portfolio.sana.dev/work") and hands it back as the website. Before, only addresses with a scheme, "www." or one of three named sites were removed, so a personal site typed bare went to the AI provider although the sentence above the button says links are removed. Degrees ("B.Com", "M.Com") stay; so do names written like an address that are on the short list `NAMES_LIKE_ADDRESSES` (ASP.NET, Socket.IO, Booking.com, Souq.com); so does "sales.Net profit" (two sentences with a missing space).
- edited: `lib/describe/guards.ts`, `lib/describe/reply.ts` — new `currentRoles()`. "Current job" was accepted for any job once the text said "now" or "since" anywhere, so with one current and one past job the model could mark the past one. Now, with two or more jobs in the draft, the words that say so must stand in the same sentence (or the same part of it, split at commas and "then", "and", "before") as a word only that job has. One job in the draft: as before.
- edited: `lib/describe/guards.ts` — `statesNationality()` no longer accepts the word "national", "citizen" or "passport" anywhere in the text. The cue has to stand beside the nationality: "Indian national" (not followed by "Bank"), "nationality: Indian", "Indian passport holder", "citizen of India", or "I am Indian" / "I am from India" as before.
- edited: `lib/describe/shared.test.ts`, `guards.test.ts`, `reply.test.ts` — 8 new tests (82 in this folder). `CLAUDE.md` — the privacy note and the truthfulness bullet say the same.
**Notes / risks / follow-up:** all three err on the side of leaving something out. An employer written like an address that is not on the list ("Cars24.com" is, "Pets.ae" is not) is removed and the job arrives without its employer, to be typed on the review screen: add the name to the list with a test. A sentence that names two jobs with no comma between them, or "I am still there" on its own, marks no job as current: the person ticks the box. Seven made-up descriptions were run against the real model after the change (0.0032 USD): the three with two jobs kept "current" on the right one. tsc clean, lint 11/11, `npm test` passes.
**Suggested commit:** fix(describe): remove bare web addresses; tie "current" and nationality to the person's own words

## [2026-12-08 06:50] "Describe yourself in your own words" is switched on

**Goal:** the owner's "Yes, switch it on" (8 Dec), to the feature and to the privacy sentence proposed in the entry below.
**Files:**
- edited: `CLAUDE.md`, `lib/config/describeCv.ts` (comment), `DECISION_LOG.md` - the places that said "off" now say on, and what switching it off takes.
**Notes / risks / follow-up:** first opened as PR #64 from its own branch (`describe-cv`, cut from `main`), because staging also held the rating change of 05:44. That change was released while #64 was in review (PR #65), so #64 was closed unmerged and the release goes from `stagingmmc` as usual, together with the review fixes in the entry above. Done outside the repo, in this order: (1) `NEXT_PUBLIC_DESCRIBE_CV=1` in Vercel, production and preview, plain, with a comment; (2) this release, so production is rebuilt with the switch; (3) the privacy page on www in the same hour (its "AI features" paragraph names the feature). No GTM change: the feature reuses `cta_click`, `cv_import` and `cv_import_failed`. Read: `cv_import` with `file_type=description` against `cta_click` with `cta_id=describe_open`, and `cv_export` from people who started that way. Cost to watch: 2 spend units a draft on the shared daily budget, at most 5 drafts a day per IP.
**Suggested commit:** docs: the plain-words intake is switched on

## [2026-12-08 06:40] The rating ask is released: column added, app and site live, events in Tag Manager

**Goal:** finish the release of the tap rating (entry of 05:44 below) after the owner signed in to Supabase.
**Files:**
- edited: `CLAUDE.md` - where the four rating events are in Tag Manager, and that this is released.
**Notes / risks / follow-up:** done outside the repo, in this order: (1) `supabase/migrations/20261208_rating_tags.sql` run in the SQL editor of the production project (`makemycv`, eu-west-1); checked after: column and `ratings_tags_max` present, RLS on, no policies, 30 ratings, all with no reasons yet. (2) Site PR #56 (`staging` to `main`, 4cb40f7) merged first so the privacy page was live before reasons were stored, then app PR #65 (eb0e337). **PR #65 came from a branch `release-reviews-tap` at 848713e, not from `stagingmmc`**, so the plain-words intake (8b8266a, switched off, waiting for the owner's yes) stayed out of `main`; `main` is merged back into `stagingmmc` here. (3) Checked on production: the privacy page says 8 December 2026 and describes the reasons; `/api/ratings/summary` returns `liked` and `likedFrom` (both empty until people tap); the builder's bundle has the new question; `PATCH /api/rating` answers. **Not done on production: tapping a face**, because that would put a rating of ours into the real average. (4) GTM version 13: `rating_view` and `rating_reasons` added to the `CE - feedback & engagement events` trigger, new variable `DLV - changes`, and the GA4 feedback tag sends `changes`. Found on the way: no tag sent `changes` before, so `pack_plan_shown` and `pack_accepted` reach GA4 without their counts; adding `changes` to the builder funnel tag would fix that. `changes` is not registered as a custom dimension in GA4 yet. One typed line is waiting for the owner's approval in `ratings` (5 stars, consent ticked, 4 Dec); `approved_at` is his to set.
**Suggested commit:** docs: the rating ask is released

## [2026-12-08 06:20] Template picker: every card shows ATS-Friendly or Design-led; "New" no longer hides it

**Goal:** found on production on 8 Dec while building the templates video. A picker card drew ONE badge by priority (Recommended, then New, then the structural one), so the seven New templates showed only "New" and Classic only "Recommended". Five of the New ones are single-column (Harvard, Gulf Standard, Chronicle, Banner, Professional Photo) and two are sidebars (Onyx, Sandstone); the card did not say which, although the line above the grid points people to single-column layouts for online applications. The registry comment said New "never displaces the structural badge". On screen it did. **Not yet approved by the owner: this is a pull request for him to review.**
**Files:**
- created: `lib/templates/badges.ts` (+ test) - the badge types (moved out of `index.tsx` so a lib test can import them) and `pickerBadges()`, which returns the structural badge and at most one extra tag (Recommended, else New). The test also reads the registry and fails when a template has no structural badge, or two, or when "Recommended" is on anything but Classic.
- edited: `components/templates/TemplateBadges.tsx` - `TemplateRibbon` draws the structural badge as the corner ribbon on every card (same ribbon, same colours as before) and the extra tag as a small flag on the top-left edge, in the colours the New and Recommended ribbons had.
- edited: `components/builder/steps/ReviewStep.tsx` - one style line on the card (`containerType: "inline-size"`) so the flag can read the card's width.
- edited: `lib/templates/index.tsx` - the types are re-exported from `./badges`; the comment above the registry now describes what is drawn. No badge renamed, none moved between templates.
- edited: `components/builder/CustomizePanel.tsx` - removed a comment that said the font-size, line-height and section-spacing sliders were not shown yet. All four are in the panel.
**Notes / risks / follow-up:** what changes on screen: Classic's corner ribbon now reads "ATS-Friendly" with "Recommended" as the flag (it read "Recommended"); the seven New cards read "ATS-Friendly" or "Design-led" in the corner with "New" as the flag (they read "New"); the other six cards are unchanged. The full-page preview already listed every badge and is untouched. The card's text for screen readers is unchanged (name and description; it never read the badges). No test asserted one badge per card, so none was changed. The site's templates page has the matching change in the site repo (there the structural badge was replaced by "Photo-first" on five cards). On a phone the card is about 150 to 165 px wide and "Recommended" would run into the corner ribbon, so the flag reads the card's width (`container-type: inline-size` on the card, a `cqw` unit in the flag's `top`) and sits lower by exactly the shortfall; on wider cards it stays 12 px from the top. Checked on a production build of this branch at 390, 360, 320 and 1280 px: 14 cards, each with its structural ribbon, 8 with a flag, the flag clear of the ribbon by 7 px or more, no sideways scroll. tsc clean, lint 11/11, all five suites pass (1074 unit tests, 8 of them new), `smoke:builder` passes with its axe pass on the Review step, `next build` passes.
**Suggested commit:** fix(templates): picker cards show ATS-Friendly or Design-led on every template; New and Recommended sit beside it
## [2026-12-08 06:00] Describe yourself in your own words: a draft CV from plain text (built, switched off)

**Goal:** owner's request, "continue, build the plain-words intake" (phase 4 of the Pro plan: free text in, base CV out, through the existing review screen). A person with no CV types a few sentences about their work, in simple English, and gets a draft to check. Free, no sign-in. Everything is behind a new switch, `NEXT_PUBLIC_DESCRIBE_CV`, which is off: with it off the page draws nothing new and the new route answers 404.
**Files:**
- added: `lib/config/describeCv.ts` - `DESCRIBE_CV_ON`.
- added: `lib/describe/shared.ts` (+ test) - limits (12 words to 4,000 characters), the sentence above the button (`DESCRIBE_DISCLOSURE`), `stripContact()` (email addresses, phone numbers and links come out of the text and go straight to the contact fields in the browser), `describeProblem()` (too short, or not English), `parseDescribeRequest()` (the server clips and strips again).
- added: `lib/describe/prompt.ts` (+ test) - the prompt (a clerk filling in a form, not an author) and `DESCRIBE_SCHEMA`, the JSON schema sent as `output_config.format`.
- added: `lib/describe/guards.ts`, `lib/describe/reply.ts` (+ tests) - what a draft may hold whatever the model wrote: names made of the person's own words; bullets and summary with no new figure, tool, licence, stronger claim or capitalised name, and mostly the person's own words; a language level, "current job", a driving licence and a nationality only when the text states them. What fails is dropped, never repaired, and counted.
- added: `app/api/describe/route.ts` - same pattern as `/api/tailor`: 404 when off, 5 a day and 2 a minute per IP, validation before spend, 2 units on the shared budget, one retry for an unreadable reply, 422 `nothing_to_draft`, nothing stored or logged.
- added: `hooks/useDescribeCv.ts`, `components/builder/DescribeDialog.tsx` - the dialog (text box, disclosure with a privacy link above the button, "nothing to draft" in plain ink, faults in red, focus trap).
- edited: `components/builder/BuilderShell.tsx`, `components/builder/steps/PersonalStep.tsx` - the button under the file import; the draft opens on the import review screen; Cancel there goes back to the text; the text is cleared after a confirmed import.
- edited: `components/import/MappingReview.tsx` - a note that this is a draft and how many items were left out. Also two accessibility faults the new browser check found on the existing screen: two grey lines below 4.5:1 contrast (now `text-slate-500`) and achievement inputs with no label (now "Achievement 1", "Project detail 1").
- edited: `lib/importers/adapter.ts` (`viaDescription`), `lib/importers/importErrors.ts` (`"description"` file type), `lib/server/anthropic.ts` (`DESCRIBE_MAX_TOKENS`), `lib/tailor/reply.ts` (`parseObject` exported), `package.json` (`smoke:describe`), `.gitignore` (`/.describe-eval`).
- added: `scripts/describe-smoke.mjs` (browser check, route mocked, switch on and off), `scripts/describe-eval.mjs` (seven made-up descriptions against the real model).
- added: `lib/describe/route.test.ts` - a source check of the route, the switch, the dialog and the wiring.
- edited: `CLAUDE.md`, `DECISION_LOG.md`.
**Notes / risks / follow-up:** **Switched off, and not to be switched on before the privacy policy on www names it and the owner has said yes** (it is the fourth feature that sends a person's text to our server). Proposed sentence for the policy's "AI features" paragraph, not published: "If you use 'Describe yourself in your own words', the text you type is sent to our AI provider to draft your CV. Email addresses, phone numbers and links are removed in your browser before it is sent. We do not store the text or the draft; the draft is saved in your browser only when you add it to your CV." Found by one real call through the route, not by the mocked browser check: about four replies in ten were JSON that did not parse (a stray quote in the education block; 5 of 12 real calls), so the route answered "couldn't draft your CV" after two paid calls. Fixed by sending the schema; 14 of 14 and then 7 of 7 real calls parsed afterwards. The same real run put "India" in Nationality from "12th pass from india"; a nationality is now kept only when the person says it about themselves. Known limits the checks cannot see: a fact moved from one job to another, and a change of meaning made of the person's own words; the review screen is the answer to both. A licence the person names (for example "DOH license") is sometimes left out of the draft by the model; nothing is invented, the person adds it on the review screen. English only. Cost on Haiku 5.5 at low effort: about 0.0005 USD and 2 to 3 seconds a draft. No new analytics event names, so no GTM change. Checked: tsc clean, lint 11/11, all five suites pass (describe: 74 tests), `smoke:describe` on a production build with the switch on (1280 and 375 px, axe included) and off, `smoke:import` and `smoke:builder`, two real drafts through the page on a local build with made-up people. Not checked: a screen reader; a real phone.
**Suggested commit:** feat(describe): draft a CV from a description in plain words (switched off)
## [2026-12-08 05:44] The rating ask is tap, tap, done: faces, then what you liked, then an optional line

**Goal:** the owner's request of 8 Dec ("people don't like to type... tap, tap, tap, and done", then "Yes, please build it and make it premium"). The review before it found: ratings were collected (30, average 4.4, shown on www) but the second step was a text box nobody used (no quote on the site), nothing was learned from a low score, and with the pack on the stars waited for the 4th download, so about 3 in 100 exporters were asked.
**Files:**
- edited: `lib/feedback/rating.ts` (+ test) - `RATING_TAGS` (the reasons a person can tap, `like_*` after 4 or 5, `fix_*` after 1 to 3), `chipsFor(surface, stars)`, `parseRatingFollowUp` (was `parseRatingQuote`; reasons, a typed line, or both), `tagsForStars`, `countLiked`, and `liked` / `likedFrom` on the public summary.
- edited: `app/api/rating/route.ts` - `PATCH` saves reasons as often as they change without spending the one-time token, and the typed line once (it spends the token). Reasons from the wrong side of the score are dropped, a line after a score below 4 is never marked quotable, the follow-up has its own rate limit, and a database without the new column still saves the typed line.
- edited: `app/api/ratings/summary/route.ts` - adds how often each "liked" reason was tapped by people who gave 4 or 5; reads the scores again without the column if the database does not have it, so the home page's count cannot disappear.
- created: `components/feedback/RatingFace.tsx` - the five faces, drawn as SVG in the product's colours (emoji differ by phone).
- edited: `components/feedback/RatingStrip.tsx`, `app/globals.css` - faces, then chips, then "Add a few words". The face is the rating and is saved by the tap. Reasons save themselves 2.5 s after the last tap and when the card closes or the tab is hidden. After a happy rating the line can be offered for quoting (tick, first name, role, as before); after an unhappy one it is a note to the team. The email block is unchanged.
- edited: `lib/exportAsks.ts` (+ test) - the rating is the first ask, on the 2nd download (pack on: next, rating, next, email, next, follow; pack off: next, rating, email, follow). The first download is still never an ask.
- created: `supabase/migrations/20261208_rating_tags.sql` - `ratings.tags text[] not null default '{}'`, at most 8.
- edited: `CLAUDE.md`.
**Notes / risks / follow-up:** **NOT in production and the migration is NOT applied**: the Supabase dashboard asked for a sign-in in both browsers, and that is the owner's. Order for the release: (1) run the migration in the production project, (2) app and site together (the site's privacy page describes the reasons), (3) GTM: add `rating_view` and `rating_reasons` to the events trigger (their parameters `surface`, `stars`, `changes` are existing variables); until then those two reach the data layer and go nowhere. Released before the migration the app would not break (the fallbacks above) but tapped reasons would not be saved. The owner's 21 Nov order put email ahead of the rating; he said yes on 8 Dec to swapping them, which will slow email sign-ups from the post-download card. A mis-tapped face cannot be changed (as before). The cover letter and LinkedIn message pages still do not ask. Checked in a browser against the mock backend on a production build, at 800 px and 375 px: 2nd download shows the faces; 5 then two chips then a line with the tick stored `tags: [like_easy, like_uae]`, the line and `quote_consent: true`; 2 then one chip then a note stored `tags: [fix_download]` and `quote_consent: false`; the four events fired with enums and counts only. tsc clean, lint 11/11, all five suites pass.
**Suggested commit:** feat(feedback): rate with a face, tap what you liked or what went wrong; rating asked on the 2nd download

## [2026-12-07 23:20] Pro accounts are switched on

**Goal:** the owner's "Yes, switch it on" (7 Dec), finished. He signed in to the Supabase account that holds MakeMyCV's project so the tables could be made.
**Files:**
- edited: `CLAUDE.md` - the four places that said "off" now say on, where the tables are, and what switching it off takes (the automated review of PR #62 pointed out that removing the variable also removes "Delete account" while the data is still stored, so the policy section stays until the tables are empty, or says how to ask for deletion).
**Notes / risks / follow-up:** done outside the repo, in this order: (1) `supabase/migrations/20261207_pro_accounts.sql` run in the SQL editor of the production project (`makemycv`, eu-west-1); the statements in the editor had the same SHA-256 as the file's; checked after: five `pro_*` tables, RLS on, no policies, no access for `anon` or `authenticated`, full access for `service_role`, and `ratings` held the same 30 rows the live site reports, so it is the project the app uses. (2) `NEXT_PUBLIC_PRO_ACCOUNTS=1` in Vercel, production and preview, plain, with a comment. (3) This commit, so production builds with the variable. (4) The site's privacy page, released in the same hour (site repo). The project is on Supabase's free plan, which keeps no backups, so the policy's "backups are replaced within 30 days" holds with room. **Not done by me and still to do:** a first real sign-in on the live site (a real inbox and a real code: the owner's), which is also the first run against the real database and a real Resend email.
**Suggested commit:** docs: Pro accounts are switched on

## [2026-12-07 23:05] Pro accounts: two codes checked at the same instant let one request in, not two

**Goal:** a point from the automated review on PR #61. After the fix that lets either of two codes work, two requests holding the two different codes could each mark its own code used before either cleared the address, and both were signed in.
**Files:**
- edited: `lib/server/account.ts` (+ test) - the step that uses a code is now ONE statement that takes every code the call saw live (`id=in.(…)&used_at=is.null`); the call goes on only if its own code is among the ones it took. A code issued in between is not named, so it is left alone.
- edited: `CLAUDE.md`.
**Notes / risks / follow-up:** both codes went to the same inbox, so this was not a way in for a stranger; it broke the "first one used ends both" rule the code states. The tests run the second request to its end at two chosen points inside the first, and one of them fails against the old single-code step. **Still switched off.** tsc clean, lint 11/11, all five suites pass (1066 unit tests).
**Suggested commit:** fix(account): one statement takes every live code, so two codes cannot both sign in

## [2026-12-07 22:30] Pro accounts: a sign-out with no connection is finished later; two codes asked for at once both work

**Goal:** two points from the automated review on PR #60 (merged with the switch off), fixed before the switch goes on. (1) A sign-out, or "Start a new CV", made with no connection left the HttpOnly session cookie in the browser: after a reload online, the last person was signed in again on a shared computer. (2) Two code requests for one address at the same instant could each leave a code; only the newest row was checked, so the code in the email that arrived last could be refused.
**Files:**
- created: `lib/account/pendingSignOut.ts` - a mark (`mmcv_sign_out_pending`, always "1") written before the sign-out request and removed only when the server has answered.
- edited: `lib/account/store.ts` (+ test) - `signOut()` and `forgetSession()` go through it; `startAccount()` ends the session first while the mark stands and shows no account until that worked; a successful sign-in removes the mark; a new notice `sign_out_pending`.
- edited: `lib/account/shared.ts` (+ test), `components/account/AccountEntry.tsx` - one sentence under "Sign in with email" when the server could not be reached.
- edited: `lib/server/account.ts` (+ test) - `verifyCode` checks every live code for the address (at most 5) and takes a try from each on every call, so the five tries belong to the address.
- edited: `scripts/account-smoke.mjs` - a sign-out whose request is lost, a reload that still cannot reach the server, then one that can.
- edited: `CLAUDE.md`.
**Notes / risks / follow-up:** while a sign-out is owed and the server still cannot be reached, the page shows no sign-in line at all (a reload online brings it back). A browser that refuses storage has no mark, so there the old gap remains; the request is still sent. Someone who clears the mark by hand in the browser's tools before the next online load gets the old cookie back, which needs the same access as copying the cookie itself. Issuing a code is still not one database step (PostgREST has no transaction here); the fix is on the checking side. **Still switched off**, still waiting for the tables in production. tsc clean, lint 11/11, all five suites pass (1063 unit tests), `smoke:account` passes with the new case (83 checks).
**Suggested commit:** fix(account): finish a sign-out the server never heard; accept either code after a double request

## [2026-12-07 22:08] Pro accounts: unused accounts are deleted after 24 months; GTM carries the four account events

**Goal:** the owner approved the privacy wording and the switch-on ("Yes, switch it on", 7 Dec). The wording says an account nobody signs in to for 24 months is deleted, so the app has to do it.
**Files:**
- edited: `lib/account/shared.ts` - `ACCOUNT_LIMITS.unusedDays = 730`.
- edited: `lib/server/account.ts` (+ test) - every sign-in deletes accounts whose last sign-in is older than that, with their applications, sessions and ledger (the tables cascade). The person signing in is stamped first, so someone who comes back after 25 months keeps their account. No scheduled job.
- edited: `CLAUDE.md`.
**Notes / risks / follow-up:** the sweep runs only when somebody signs in, so the period is "24 months, then the next sign-in by anyone". The policy on www states 24 months: change `unusedDays` and the policy together. GTM: version 12 (published 7 Dec) adds `account_code_sent`, `account_signed_in`, `account_signed_out`, `account_deleted` to the `CE - builder funnel events` trigger; no new tag was needed. **Still switched off.** What is left for the switch: the migration on the production Supabase project (the Supabase connector in this session cannot see that project and the dashboard is not signed in, so this waits for the owner), then `NEXT_PUBLIC_PRO_ACCOUNTS=1` in Vercel and the site's privacy commit (held locally in the site worktree, not pushed) released in the same hour. tsc clean, lint 11/11, all five suites pass (1053 unit tests), `smoke:account` passes.
**Suggested commit:** feat(account): delete accounts unused for 24 months

## [2026-12-07 21:24] Pro accounts: sign-in by email code and saved applications on the server (built, switched off)

**Goal:** owner's request, "build the sign-in and server storage for Pro", after his rule of 6 Dec that Pro data lives on the server and the free version stays in the browser. Everything here is behind a new switch, `NEXT_PUBLIC_PRO_ACCOUNTS`, which is off: with it off the page draws nothing new and every new route answers 404.
**Files:**
- added: `supabase/migrations/20261207_pro_accounts.sql` - five tables: `pro_users`, `pro_login_codes`, `pro_sessions`, `pro_applications`, `pro_credit_ledger`. RLS on, no policies, all rights taken from `anon` and `authenticated`; only the server key reads or writes. NOT applied to any project yet.
- added: `lib/config/proAccounts.ts` - `PRO_ACCOUNTS_ON` (needs the application pack on too) and the conditions for switching it on.
- added: `lib/account/shared.ts` (+ test) - limits, the notice a person agrees to (`ACCOUNT_DISCLOSURE`, version `2026-12-07`), the cookie name, email and code parsing, `mergeApplications`, the delete question, one plain sentence per failure.
- added: `lib/server/account.ts` (+ test), `lib/server/accountHttp.ts`, `lib/server/accountTestDb.ts` - the logic as `makeAccounts(db, now)`: a 6-digit code (10 minutes, 5 tries, one use, stored as a hash, a new one ends the old one), a session (32 random bytes in an HttpOnly, Secure, SameSite=Lax cookie `mmcv_session` for 90 days; only its hash stored), saved applications (latest 30 kept, CV capped at 200 KB, photo stripped again on the server, a repeat upload ignored), rename, delete, delete account, credit balance. A code nobody used is swept a day after it ran out, so an address with no account behind it does not stay in the table.
- added: `app/api/account/` - `route.ts` (state, delete account), `code`, `verify`, `sign-out`, `applications`, `applications/[id]`. Each returns 404 first when the switch is off; changing requests must come from this app's own pages (`sameOrigin`); rate limits by IP, by email hash and by user.
- added: `lib/account/store.ts` (+ test), `hooks/useAccount.ts` - the browser's view of the account, read with `useSyncExternalStore`; nothing about the account is kept in browser storage.
- added: `components/account/AccountEntry.tsx` - the sign-in line at the foot of "Your applications": email, the notice and a privacy link above "Email me a code", the code field, then "Signed in as …", "Sign out" and "Delete account" (asked once, keyboard on "Keep my account").
- edited: `lib/server/supabase.ts` (`sbInsertNew`, `sbDelete`), `lib/server/email.ts` (`signInCodeEmail`), `lib/applications.ts` (`parseApplicationRecord`).
- edited: `components/jdmatch/SavedApplications.tsx`, `ApplicationPack.tsx`, `JdMatchPanel.tsx` - signed in, the list is the account's and the browser's merged, the intro says "Saved in your account, the latest 30", the pack card says "Saved to your applications in your account."; the list (or just the sign-in line) is also drawn under the "First, you'll need a CV" screen, so a person on a new device can reach their applications and download them with no CV in the builder.
- edited: `lib/store/cvStore.ts`, `components/builder/StartOverDialog.tsx` - "Start a new CV" ends the session in this browser and the dialog says so; the account keeps its applications.
- edited: `components/builder/BuilderShell.tsx`, `components/builder/steps/ReviewStep.tsx` - with the switch on, "there is no account" becomes "not in any account" (it would be untrue otherwise). Unchanged with it off.
- added: `scripts/mock-account-backend.mjs`, `scripts/account-smoke.mjs` (`npm run smoke:account`); edited: `package.json`, `.gitignore`, `lib/applications.test.ts`, `CLAUDE.md`, `DECISION_LOG.md`.
**Notes / risks / follow-up:** this is the first feature that stores CV content on our server, so it is a founder decision with a disclosure requirement: **do not switch it on** before (1) the migration is applied to the production Supabase project, (2) the privacy policy on www describes accounts and the `mmcv_session` cookie (draft wording is in the parent folder, `docs/monetisation-plan-2026-11/pro/PRO_ACCOUNTS_SWITCH_ON.md`), (3) GTM has tags for `account_code_sent`, `account_signed_in`, `account_signed_out`, `account_deleted`, (4) the owner has said yes. The browser list stays the first landing place for a save (it cannot fail on a bad connection); signed in, it is a waiting room that empties into the account. Credits: the ledger table and `creditBalance()` exist and nothing writes to them; payments are not built. A signed-in person on a new device can download a saved CV but there is no "put this CV in the builder" action yet. **Checked:** tsc clean, lint 11/11, all five suites pass (1051 unit tests, 67 new); `npm run smoke:account` passes at 1280 and 375 wide against a production build with a stand-in for PostgREST and Resend (sign-in with a bad address, a wrong code and the right one; cookie flags; applications move to the account; rename, download, delete; a second device with no CV; delete account; "Start a new CV"; requests from another site refused; axe on every state); `SMOKE_ACCOUNTS=off` passes on a build without the switch (no sign-in line, no account request, 404 on every route); `smoke:pack` still passes. The migration was run on a real Postgres engine (PGlite, twice, with the constraint, cascade, RLS and grant checks). **Not checked:** a real Supabase project (PostgREST's handling of `on_conflict=user_id,client_id` and of the citext match is only exercised against the stand-in), a real email through Resend, and the limiter with KV present.
**Suggested commit:** feat(account): Pro sign-in by email code and saved applications on the server, behind NEXT_PUBLIC_PRO_ACCOUNTS (off)

## [2026-12-07 16:50] Docs: the home page on www now leads to the pack

**Goal:** the owner asked for a way in to the application pack from the home page ("Yes, add it", 7 Dec). The card is in the site repo (site PR #51); this entry records what it ties to in this repo.
**Files:**
- edited: CLAUDE.md — "Entry links from the site" names the home page card and says it has to go if the pack is switched off; the tailoring disclosure is now five places to update together, the fifth being the card's last line.
**Notes / risks / follow-up:** no code change here. The card sends people with no CV in the browser to JD Match's "First, you'll need a CV to match" screen. Clicks on it are `cta_click` with `cta_id=home_pack_tailor_cv` on www.
**Suggested commit:** docs: the home page card that leads to the pack

## [2026-12-07 16:00] Pack card: a link down to "Your applications"

**Goal:** owner's request, "add the link from the pack card to Your applications". After "Accept all" the pack card says "Saved to your applications on this device.", but the list it names sits below the whole result block, out of sight, and nothing on the card led to it.
**Files:**
- edited: `components/jdmatch/ApplicationPack.tsx` - beside the "Saved" line, a text link "See your applications" (44px touch target, underlined, accent-dark). It brings the list into view with the smallest scroll that shows all of it (`block: "nearest"` on the list's section) and puts the keyboard on its heading; the address does not change; with reduced motion the scroll is instant. The first release aligned the heading with the top of the page, and on the live site at desktop width that also scrolled the window and pushed the top bar out of view; changed the same day. Shown only when the pack was saved (not in the "could not be saved" state). New optional prop `onSeeApplications`.
- edited: `components/jdmatch/SavedApplications.tsx` - the heading's id is exported as `APPLICATIONS_HEADING_ID`.
- edited: `components/jdmatch/JdMatchPanel.tsx` - counts the click: `cta_click` with `cta_id=pack_applications`, `cta_location=pack_card`.
- edited: `lib/applications.test.ts` - the card links by the list's own id, only beside the "Saved" line, and the click carries an id and no text.
- edited: `scripts/pack-smoke.mjs` - the link's text and height, the keyboard lands on the heading, the address is unchanged, the heading is on screen, one `cta_click`; the `events` helper now reads `cta_id` and `cta_location`.
- edited: `CLAUDE.md` (saved applications note).
**Notes / risks / follow-up:** no new event name, so no GTM change: `cta_click` and its two parameters are already tagged. The "Link clicks" column in `DAILY_PULSE.md` reads `post_export_pack` only, so this id does not touch it. The link is on the "done" card only; the idle card has no link (someone with saved applications and no match sees the list directly, as before). tsc clean, lint 11/11, all five suites pass (984 unit tests), `SMOKE_PRICE=on npm run smoke:pack` passes at 1280 and 375 wide (384 checks, accessibility scan of the pack card included).
**Suggested commit:** feat(jd-match): link from the pack card to "Your applications"

## [2026-12-07 14:30] Pack: a rewrite can no longer put the candidate in charge, or change only a word's form

**Goal:** owner's request, "fix the wording weak spots in the pack". Two were seen on production on 5 and 6 Dec with a made-up accountant CV: "Responsible for accounts payable for about 120 suppliers." came back as "Manage accounts payable for about 120 suppliers." (the CV never said the person managed it), and "Helped the external auditors during the year-end audit." came back as "Supported the external auditors during the year-end audit." (the same sentence, offered as a change).
**Files:**
- edited: `lib/tailor/guards.ts` (+ test) - two new checks. `strongerClaims(newText, sourceText)`: families of words for being in charge (manage, lead, head, oversee, supervise, direct, own, run, drive, in charge, spearhead, champion, orchestrate, pioneer), for a result (improve, increase, reduce, grow, boost, optimise, streamline, maximise, minimise, accelerate, transform, exceed, achieve, win, save, successful) and for a level (senior, expert, specialist, advanced, extensive, proven, strong); a rewrite may use a family only when its source does. Verb forms only ("manager", "management", "sales leads", "payroll run" do not count), and the ambiguous ones (lead, own, run, drive, grow) count only where a verb would stand. `isCosmeticRewrite(original, newText)`: true when the two are the same words in the same order once endings, articles and punctuation are taken off and help / assist / support / aid are treated as one word. `checkRewrite` takes a fifth argument, the text that backs a claim word (the bullet itself by default); `TailorGuard` gains `strongerClaim`.
- edited: `lib/tailor/reply.ts` (+ test) - a cosmetic bullet or summary is dropped as `cosmetic` (after the word-for-word `unchanged` check, before the guards); a bullet that fails the new guard is dropped and counted under `strongerClaim`; the summary's claim words may come from anywhere in the excerpt. `dropped.bullets` gains `cosmetic` and `strongerClaim`.
- edited: `lib/tailor/prompt.ts` (+ test) - the line that invited "a plain verb for what was done" is replaced: 'Responsible for accounts payable' is 'Handle accounts payable', not 'Manage', 'Lead', 'Own', 'Oversee', 'Run', 'Drive' or 'Head' unless the same bullet already uses it; keep 'Helped', 'Assisted', 'Supported', 'Took part in'; no result or level word the text does not have; a synonym swap, a change of tense or a dropped 'the' is not a rewrite. The "checked by software" sentence names the two new reasons a rewrite is thrown away.
- edited: `scripts/tailor-eval.mjs` (reports the two new columns), `scripts/pack-smoke.mjs` (fixture carries the two new counters), `CLAUDE.md` (truthfulness rules).
**Notes / risks / follow-up:** a dropped rewrite is the safe failure: the person keeps their own bullet. The cost is fewer changes on some CVs. Regrading the three saved runs of real replies (15 calls) with the new checks drops exactly the two weak spots and nothing else. A fresh run of the five test pairs on Sonnet (low effort) with the new prompt: "Handle accounts payable, processing around 450 supplier invoices a month in Tally." kept; the "Helped" to "Supported" swap was still proposed once and dropped as `cosmetic`; no `strongerClaim` drop; every figure kept; 9 of 16 proposed bullet rewrites kept, the rest dropped as `unchanged` echoes or `cosmetic`. So the prompt alone does not stop the swap; the code check does. **Not covered:** a change of meaning that uses none of the listed words. One was seen in that run: a summary said the engineer "follows site safety rules" where the bullet says "Make sure workers follow site safety rules" (it understates, it does not overstate). The word lists are short on purpose; add a word with a test when one is seen. The page does not say why a rewrite was dropped (it never has). tsc clean, lint 11/11, all five suites pass (983 unit tests).
**Suggested commit:** fix(tailor): drop rewrites that put the candidate in charge or change only a word's form

## [2026-12-07 10:30] After a download: the pack link is a button and comes round more often

**Goal:** owner's request, "make the pack link after download more visible". On 5 and 6 Dec 50 people downloaded a CV and none clicked the pack link on the post-download card (GA4 `cta_click`, `cta_id=post_export_pack`), and nobody started a pack. The link was underlined text under the paid-review sentence, and it showed on the first download in every four.
**Files:**
- edited: `lib/exportNextSteps.ts` (+ test) - the pack link is `featured`, with a short button label ("Tailor it to the job ad") and one sentence of `detail` ("Paste the ad and get this CV matched to it, with a cover letter and a recruiter message."). Same `cta_id`, same destination. The pack-off pair is unchanged.
- edited: `components/builder/DownloadSupportCard.tsx` - a featured single link is drawn as an offer: white panel, the question and the sentence, and a filled 44px button that takes the full width on a phone. Plain link rows (pack off, and JD Match's own card) are unchanged.
- edited: `lib/exportAsks.ts` (+ test) - with the pack on the row order is next, email, next, stars, next, follow: the pack row on every odd download. An ask with nothing to show gives way to the next ask, never to the pack row. With the pack off the order is what it was.
- edited: `lib/exportRecord.ts` - hands `APPLICATION_PACK_ON` to the rotation.
- edited: `CLAUDE.md`, `DECISION_LOG.md`, `scripts/builder-smoke.mjs` (comment only).
**Notes / risks / follow-up:** the sentence above the row (karak / paid review) and its alternation are untouched, and a test now pins that; the review offer's exposure count for the 21 Dec gate is unaffected. On odd downloads the review sentence and the pack button share the card, and the button is the stronger of the two, so clicks through to the review page could drop a little: read that beside the gate. Email, stars and follow each come round once in six downloads, down from once in four. No price, "free" or "Pro" on the button (test). Checked on a local production build with the pack and review flags on: the button showed on downloads 1, 3 and 5, an ask on 2 and 4; 44px tall; no sideways scroll at 320px; the click went to `/jd-match` and pushed `cta_click` with `post_export_pack`. tsc clean, lint 11/11, all five suites pass, `SMOKE_PRICE=on npm run smoke:pack` passes. That smoke first failed on one accessibility check: JD Match's own card now shows its plain next-step links more often, and their hover state (`hover:opacity-80`) measured 4.47:1 on the card's green. The plain links now thicken the underline on hover and keep their colour. Read the result in `docs/monetisation-plan-2026-11/DAILY_PULSE.md` ("Link clicks").
**Suggested commit:** feat(builder): make the pack offer after a download a button, shown on every other download

## [2026-12-06 03:10] JD Match: the old interest question no longer shows beside the pack

**Goal:** found while testing PR #54 on production: under the match results the page asked "An idea, not on sale and not built yet. We're thinking about letting you keep a saved copy of your CV for each job you apply to", and directly below it listed "Your applications", which is that saved copy. The sentence stopped being true when saved applications were released.
**Files:**
- edited: `components/jdmatch/JdMatchPanel.tsx` - `<PassInterestPrompt />` renders only when `APPLICATION_PACK_ON` is false.
- edited: `lib/passInterest.test.ts` - fails if the panel shows the question beside the pack, or renders it in a second place.
- edited: `lib/config/passInterest.ts`, `CLAUDE.md` - notes.
**Notes / risks / follow-up:** with the pack on in production this retires the interest question there. Its read (at 200 views) will not be reached; the plan already said the pack flow and the price question replace it. `NEXT_PUBLIC_PASS_INTEREST` can stay as it is in Vercel: it now only matters where the pack is off. `pass_interest_view` / `pass_interest_click` stop arriving in GA4 from production once this is released; the daily pulse notes say so.
**Suggested commit:** fix(jd-match): do not ask about an unbuilt "saved copy" beside the saved applications

## [2026-12-06 02:30] Decision recorded: Pro data on the server, free in the browser

**Goal:** the owner asked where a saved CV lives and what happens on another device, then decided: "the pro version should always be on server and not in browser, free version can stay in browser", and asked for it to be kept in the documentation.
**Files:**
- edited: `DECISION_LOG.md` - new entry "2026-12-06 — Where data lives": the decision, what it covers, why, and the consequences (saved applications and credits move to the server before Pro is sold; the privacy promise changes for Pro users only; PDPL points; sign-in stays optional).
- edited: `CLAUDE.md` - the Pro section states the rule and that no further Pro feature is to be built on browser storage.
**Notes / risks / follow-up:** docs only, no code. The saved applications released the same day are device-only and are now marked as a preview. The build that follows from this is a sign-in (email and one-time code), server storage for credits and applications, and the privacy changes; it belongs with the payments work.
**Suggested commit:** docs: record that Pro data lives on the server and the free version in the browser

## [2026-12-06 01:10] Pack: "nothing is stored" made true now that applications are saved on the device

**Goal:** saved applications (entry below) keep the accepted CV and the job ad in the person's browser. Two sentences on JD Match still said nothing is stored, which was true of our servers only.
**Files:**
- edited: `lib/tailor/disclosure.ts` (+ test), `scripts/pack-smoke.mjs` - the sentence above "Tailor my CV" ends "...are not sent, and we keep none of it."
- edited: `components/jdmatch/JdMatchPanel.tsx` - the intro ends "only the job text is sent, and we never keep it."
**Notes / risks / follow-up:** the privacy policy on www is unchanged and still true: it says what is sent and that we do not log or store it. Reviewed and run by the main session: tsc, lint 11/11, 961 unit tests; on a local production build with both flags on and the real AI service, accepting a pack saved an application (no photo in the stored record), the list showed before a match on the next visit, the price question replaced the offer on the second visit with no request made before an answer, and "10 packs" stored `ten` and brought the offer back. The price flag stays off in Vercel until the owner approves the two prices.
**Suggested commit:** fix(jd-match): say "we keep none of it" now that a pack is saved on the device

## [2026-12-06 00:40] Saved applications in the pack, and a price question behind a new flag that is off

**Goal:** two things the pack was missing. (1) A person applies to several jobs and needs to find the exact CV they sent to each: every accepted pack is now saved on the device and listed on `/jd-match`. Part of the pack, so it shows whenever `NEXT_PUBLIC_APPLICATION_PACK=1`. (2) A price screen as an interest test, behind a NEW flag `NEXT_PUBLIC_PACK_PRICE_TEST`, off by default: nothing is sold and nothing is blocked. With either condition off the page is what it was. Branch `pro-tailor-engine`; nothing pushed, merged or released.
**Files:**
- created: `lib/applications.ts` (+ test) - the list under `makemycv:applications`: `{ v: 1, items }`, a parse that discards rather than guesses (a payload that is not ours is removed, a record that is not exactly ours is dropped), at most 12 records, newest first, the oldest dropped when a 13th is saved. A record is `id`, `createdAt`, `title` (the job title from the match, else "Application"; one line, 80 characters), `jobText` (12,000 characters), `changes` (the count kept) and `cv`, the tailored CV at the moment of accepting, without the photo and stamped with the CV schema version so `migrate()` can bring an old snapshot forward. `withCurrentPhoto()` puts the current CV's photo and photo settings on a snapshot for export. A write the browser refuses never throws: the oldest record is dropped, the write is tried once more, then it gives up and reports `saved: false`.
- created: `hooks/useSavedApplications.ts` - the list for a screen, read with `useClientValue` (no setState in an effect, nothing read with the pack off).
- created: `components/jdmatch/SavedApplications.tsx` - "Your applications": per row the name in a field (saved on blur or Enter, Escape puts it back), the date, the changes kept, and "Download CV", "Word", "Show the job ad" (opens under its own button), "Delete" (asks once, inline, keyboard on "Keep it"). One line about the photo only when the current CV has one. It produces no file itself.
- edited: `components/jdmatch/JdMatchPanel.tsx` - accepting a pack (where `pack_accepted` fires) saves the application; the list renders under the results and also before any match; `downloadTailored(kind, origin, application?)` is still the page's ONE download function, so a saved application passes the same gate, `recordCvExportStarted` / `recordCvExport` and file name; the post-download card renders under the list when the file came from it, and its "next for this job" links carry the saved ad.
- edited: `components/jdmatch/ApplicationPack.tsx` - the pack card says "Saved to your applications on this device." with the name in a field, or, when the browser refused the write, "This application could not be saved on this device." The idle card takes `priceQuestion` (shown INSTEAD of the offer) and `notice` (one line above it).
- edited: `lib/store/cvStore.ts` - `reset()` calls `clearApplications()`. `components/builder/StartOverDialog.tsx` - when there are saved applications the dialog adds "It also deletes the N saved application(s) on this device, and the backup file does not include them."
- created: `lib/config/packPriceTest.ts` (`PACK_PRICE_TEST_ON`), `lib/config/packPricing.ts` (the ONE place the prices live: `three` = 3 packs for AED 19, `ten` = 10 packs for AED 49), `lib/packPrice.ts` (+ test: both records, when to ask, what follows an answer, the button words), `hooks/usePackPrice.ts`, `components/jdmatch/PackPricePrompt.tsx` (heading "Your first pack was free", the agreed text, three buttons built from the price list, and the thanks line).
- edited: `lib/analytics.ts` (a note: the new events reuse `format` and `outcome`, so `PARAM_KEYS` gains nothing), `lib/store/startOver.test.ts`, `scripts/pack-smoke.mjs`, `.env.example`, `CLAUDE.md`.
**Notes / risks / follow-up:**
- **The price question needs the owner's yes on the two prices (AED 19 for 3 packs, AED 49 for 10) before `NEXT_PUBLIC_PACK_PRICE_TEST` goes on.** Showing a price is a statement about what we intend to charge, even with "not on sale" next to it.
- **GTM first.** Five new event names need a trigger and tag published before either number can be read: `application_saved`, `application_download` (with `format` = pdf | docx), `application_deleted`, `pack_price_view`, `pack_price_choice` (with `outcome` = three | ten | none). `format` has a Data Layer Variable in the container; check that `outcome` has one too (`pass_interest_click` sends it). Without the tags both features work and nothing is counted.
- **Counting was chosen to run always.** `mmcv_pack_count` goes up each time a plan is shown, whenever the pack is on, whether or not the price flag is. So a browser that had its first pack before the question was switched on is asked on its next one. With the price flag off the count is written and never read.
- **Where the question stands.** In place of the "Prepare my application for this job" offer, so there is no "Tailor my CV" button and no request before an answer. It is asked when this browser has been shown at least one plan and has not answered, which includes a person who discarded their first plan and comes back to the card in the same visit. After any answer the offer is back with "Thanks, that helps us decide. Packs stay free for now." above it, and this browser is never asked again. Where storage is blocked the plan count cannot be kept either, so that browser is never asked.
- **The snapshot is the CV at the moment of accepting**, as asked. Three ways it can differ from the file that was sent: the person turns on "Focus skills on this job" before downloading; they tick more of "the ad also asks for" and accept again; they edit the CV in the builder first. A later download of the saved application gives the accepted version in each case. The list says "your CV as it was when you accepted the changes".
- **Two sentences on the page say "nothing is stored" / "never stored".** They are about our servers, and that is still true. The pasted ad is now also kept in the browser inside a saved application; the pack card and the list both say so. If the owner reads those sentences as a promise about the device too, the wording wants a look.
- The export dialog's "Go back and fix" goes to the builder, which edits the current CV, not a saved snapshot. A saved application with a gap can only be exported as it is ("Export anyway").
- An application is saved only when at least one of the plan's changes was kept, because that is when `pack_accepted` fires. "Nothing to change" saves nothing.
- With the flags off the new code is in the JD Match bundle and unreachable, as the pack's own card is.
- Not built: a link from the pack card down to the list; editing a saved CV; export or import of the list (the backup file does not include it, and the start-over dialog says so).
**Verification:** tsc; lint 11/11; `npm test` (5 suites, unit 961, 54 new). `npm run build` three times: both flags off, pack on, both on. Flag-off build: `npm run smoke:builder` all checks, `SMOKE_PACK=off npm run smoke:pack` (a stored list and count do not show, the stored list is untouched, no `pack_*` or `application_*` event), `/api/tailor` 404. Pack-on build: `npm run smoke:pack` at 1280px and 375px, everything it checked before plus: the card's "Saved to your applications on this device." and the name field, the stored record (title, 4 changes, the ad, the tailored CV, no photo), rename by Enter and by leaving the field, an empty name becomes "Application", the rename and the list survive a reload and show before any match, "Show the job ad" by keyboard, PDF and Word of a saved application named `CV_Pack_Smoke.*` after the current CV's first name was changed (so the file is the saved CV), one `cv_export` each, the post-download card under the list, the inline delete question and its focus, a browser that refuses the write is told and claims no save, "Start a new CV" removes the list and its dialog says so, no price question on the second pack, axe with no serious or critical violation on every new state. Both-on build: `SMOKE_PRICE=on npm run smoke:pack`, 370 checks: for each of the three answers at both widths the first pack shows no question, the second visit shows it instead of the offer with no request before an answer, `pack_price_view` once it is on screen, the right `outcome`, the stored answer, the offer back with its disclosure, "Tailor my CV" carries on, a reload does not ask again; then the whole pack flow again as a browser that had answered. New states looked at by eye at both widths. Not verified: a real full-storage browser (the refusal is simulated by making `setItem` throw for that key), the content of a saved PDF beyond its name and size, a real model call (not needed: `/api/tailor` is untouched), and anything on Vercel.
**Suggested commit:** feat(jd-match): saved applications in the pack; pack price question behind NEXT_PUBLIC_PACK_PRICE_TEST (off)

## [2026-12-05 22:40] A way in to the application pack after a download

**Goal:** the pack went live on JD Match, which about six people a day reach. Some 35 people a day download a CV, and that is the moment they are about to apply. The owner asked for the way in ("continue, add the way in after download").
**Files:**
- created: `lib/exportNextSteps.ts` (+ test) - the first download's "next step" links as a pure function. Pack off: the pair it has been since 2026-11-21 (JD Match, cover letter). Pack on: one link, "Tailor it to the job ad, with a cover letter and recruiter message", to `/jd-match`, with its own `cta_id` `post_export_pack`. The cover letter link goes when the pack is on, because the pack includes the letter.
- edited: `components/builder/DownloadSupportCard.tsx` - the builder's default links come from that function.
- edited: `components/jdmatch/JdMatchPanel.tsx` - with the pack on, the intro opens with "Applying for a job? Paste the ad below. After the match, Tailor my CV prepares the whole application...", so someone arriving from the card sees what they came for.
**Notes / risks / follow-up:** the sentence above the row (karak / paid review) is untouched, so the review offer's exposure count for the 21 Dec gate is unaffected. Only the row on the first download (and every fourth) changes. Clicks arrive in GA4 as `cta_click` with `cta_id=post_export_pack`, which GTM already forwards. With the flag off nothing changes, and `smoke:builder` still checks the old pair on a flag-off build.
**Verification:** tsc; lint 11/11; `npm test` (907 unit tests, 3 new); flag-on build: a real download in the builder at 375px shows the row with the one link (44px tall, no horizontal overflow), JD Match shows the new opening line, `smoke:pack` passes.
**Suggested commit:** feat(builder): lead the first download to the application pack

## [2026-12-05 21:40] Application pack: privacy wording made true for release, own daily budget

**Goal:** the owner approved the pack's data flow on 5 Dec ("Yes, go ahead"), so the two things the release was waiting on are done here and on www.
**Files:**
- edited: `components/jdmatch/JdMatchPanel.tsx` - the JD Match intro says "only the job text is sent". With the pack on that has one exception, so the same paragraph now ends "The one exception is Tailor my CV, which tells you what it sends before you press it." Shown only when `NEXT_PUBLIC_APPLICATION_PACK=1`; flag off, the page is unchanged.
- edited: `CLAUDE.md` - "Privacy posture" names the tailoring tool as the third and widest exception, with the four places that must change together (payload, disclosure sentence, the `/jd-match` intro line, the policy on www).
- edited earlier the same day (commit ebfb5e7): `lib/server/spendGuard.ts`, `app/api/tailor/route.ts`, `lib/tailor/route.test.ts` - the pack counts model calls against its own daily budget (`aiGuard:pack:<date>`, `AI_PACK_DAILY_CAP`, default 300) instead of the budget the free AI tools share.
**Notes / risks / follow-up:** the policy line is on www in site PR #46, released from a branch off `main`. Still needed before the numbers can be read: a GTM trigger for `pack_started`, `pack_plan_shown`, `pack_accepted`, `pack_nothing_to_change`. Not built yet: saved applications, the free-first-pack count, the price screen, Word in the pack card.
**Verification:** tsc; lint 11/11; `npm test`; one real run in a browser on a local production build with the flag on (4 changes, figures kept, one skipped and left untouched, three saved, pack card shown).
**Suggested commit:** fix(jd-match): say the pack's exception where the page promises "only the job text is sent"

## [2026-12-05 20:30] Application pack: "Prepare my application for this job" on JD Match, behind a flag that is off

**Goal:** wire the tailoring engine of the entry below into the product as one flow on JD Match: tailor the whole CV to the pasted ad, review every change before anything is saved, then get the tailored CV, the cover letter and the recruiter message from one card. Behind `NEXT_PUBLIC_APPLICATION_PACK`, off by default. With the flag off the page is what it was and the new route answers 404. Nothing pushed, merged or released.
**Files:**
- created: `lib/config/applicationPack.ts` - `APPLICATION_PACK_ON = process.env.NEXT_PUBLIC_APPLICATION_PACK === "1"`.
- created: `app/api/tailor/route.ts` - POST, body from `buildTailorRequest`, re-validated by `parseTailorRequest`. Order: flag (404 when off), key (503), per-IP windows `mmcv_tailor_daily` 6 per 24 h and `mmcv_tailor_burst` 2 per 60 s (429), validation (400), spend guard, model. One retry when the reply is `unusable`, inside the same 25 s and charged again. A refusal, an empty plan, or a plan with nothing left after the checks and nothing missing is a 422 `nothing_to_change`. Unreadable twice is a 502, not "nothing to change" (that would be a false answer). The upstream error text goes to `logAiFailure` only. No KV write, no logging of either text. Answers `{ plan, dropped }`.
- edited: `lib/server/anthropic.ts` (`TAILOR_MODEL = "claude-sonnet-5-5"`, `TAILOR_EFFORT = "low"`, `TAILOR_MAX_TOKENS = 4096`), `lib/server/spendGuard.ts` (`takePackCall()`: the pack's own daily budget, key `aiGuard:pack:<date>`, cap `AI_PACK_DAILY_CAP`, default 300 calls).
- created: `hooks/useTailorPlan.ts` - loading, error, rate-limited and nothing-to-change states; one `fetch`, to `/api/tailor`.
- created: `lib/tailor/staged.ts` (+ test) - `planToPackItems(plan, cv, makeId)`: one reviewable item per change (summary, each bullet, the skill order) with before, after and the staged change. A bullet is offered only where the CV still has it word for word; the summary only where the CV's summary was sent whole; the skill order only when it moves something. `missingTermCategory` (which add path a missing term takes; anything that reads like a licence goes through the guarded one) and `isCompoundTerm` ("ACCA, CPA or CA" gets no tick).
- created: `lib/tailor/disclosure.ts` (+ test) - the sentence above the button, built from one entry per field of the excerpt. The test fails when the sentence and `payload.ts` drift apart, when a name, contact detail or photo turns up in a request, and when the component stops printing the sentence above its button.
- created: `lib/tailor/outcome.ts` (the 422's `error` value and its sentence, client-safe), `lib/tailor/skillOrder.ts` (`reorderSkills`, moved out of `applyPlan.ts` so both replay paths share it), `lib/tailor/route.test.ts` (source contract: model, windows, order, no storage, no logging of the request, flag, one download path, analytics carry counts only).
- edited: `lib/jdMatch/applyFix.ts` - `PendingChange` gains `summary`, `skillOrder` and an optional `original` on `bullet`. A change that carries `original` is applied only while the CV still says it. The three older shapes replay exactly as before (tested).
- created: `components/jdmatch/ApplicationPack.tsx` - one card, four states: the offer (heading, one sentence, the disclosure, "Tailor my CV"), the review (before / after and Keep / Skip per change, the "ad also asks for these" list, Accept all / Discard all), "nothing to change" (plain ink, with what the ad asks for), and "Your application pack" (download, cover letter, recruiter message). Focus moves to the new heading when the state changes; a skipped row stays in place so the rows never move under the pointer.
- edited: `components/jdmatch/JdMatchPanel.tsx` - renders the card under the score when the flag is on; a plan is appended to the page's own `pendingChanges`, so the preview, "Hide changes", "Accept all", "Discard all" and the leave dialog work on it unchanged. The pack's download is `downloadTailored("pdf", "pack")`: same gate, same export record, same file name; the post-download card now renders under whichever buttons started the download. A new analysis or "Clear" drops a plan written for the previous ad.
- edited: `lib/analytics.ts` (`changes` added to `PARAM_KEYS`), `lib/tailor/applyPlan.ts` (imports `reorderSkills`), `package.json` (`smoke:pack`), `.env.example`, `CLAUDE.md` (feature switch).
- created: `scripts/pack-smoke.mjs` - Playwright with system Chrome, `/api/jd-match` and `/api/tailor` answered by fixed replies. `npm run smoke:pack` against a flag-on build, `SMOKE_PACK=off npm run smoke:pack` against a flag-off build.
**Notes / risks / follow-up:**
- **Before the flag goes on: a privacy-policy line on www and the owner's yes.** This sends more of the CV than the cover letter or the LinkedIn message: headline, summary, every role with its bullets, skill names, certification names, visa status and availability, plus the job ad. CLAUDE.md's "Privacy posture" still names two exceptions; make it three in the same change that turns this on. ROADMAP still has new features on hold.
- **GTM first.** Four new event names need a trigger and tag published, and `changes` needs a Data Layer Variable: `pack_started`, `pack_plan_shown { changes }`, `pack_accepted { changes }`, `pack_nothing_to_change`. Counts only, never text. Without the tags the feature works and nothing is counted.
- **The disclosure is longer than the one in the brief.** The brief's sentence named headline, summary, job history and skills. The excerpt also carries certification names, visa status and availability, so the sentence on the page names all seven: "This sends your headline, summary, job history, skills, certifications, visa status and availability, plus the job ad, to our AI service. Your name, contact details and photo are not sent, and nothing is stored." Shortening it means removing those fields from `payload.ts`, not from the sentence.
- "Nothing is stored" is true of the CV and the ad. The per-IP rate limiter keeps a counter keyed by IP address in KV for up to 24 h, as it does for every other AI route.
- **The checks cannot see a stronger verb.** In a real call (see Verification) the model turned "Responsible for accounts payable" into "Manage accounts payable". No figure, product or credential was added, so no guard fired. That is why every change is shown before and after with its own Keep / Skip, and why nothing is saved without "Accept all". "Accept all" without reading is still possible.
- Cost and limits: the pack has its own daily budget, counted in model calls (default 300 a day, about US$3 at the eval's price; `AI_PACK_DAILY_CAP`). It was first charged 8 units a call to the shared 1500, where about 187 tailorings would have switched off every AI feature for the day; changed in review the same day so the pack can only switch itself off. Six a day per IP.
- A missing term is added as the ad words it. One that offers alternatives ("SAP or Oracle ERP") is listed without a tick. A term the bank does not know and that does not read like a licence is added as a skill without the "I hold it" question, as JD Match's own chips do.
- With the flag off the card's code is still in the JD Match bundle (the constant is not tree-shaken across modules), unreachable. The same is true of the pass-interest prompt.
- Not built: Word download from the pack card (the "Download for this job" block below still has it), and a way to edit a proposed rewrite before keeping it.
**Verification:** tsc; lint 11/11; `npm test` (5 suites, unit 903). `npm run build` with the flag on and off. `npm run smoke:pack` against the flag-on build at 1280px and 375px: the card and the disclosure above its button, the request carries the job ad and the seven disclosed fields and no name or contact detail, a before and an after for each of 5 changes, nothing written before accepting, Skip removes one change without moving the rows, the licence guard on the missing list, accepting writes the 4 kept changes and leaves the skipped bullet alone, the pack card's three actions, the download (`CV_Pack_Smoke.pdf`, one `cv_export`), the four events with counts, "nothing to change" as a note in normal ink, a failed request as an alert, axe with no serious or critical violation on all five states. `SMOKE_PACK=off npm run smoke:pack` against the flag-off build: no card, no request, no `pack_*` event; `/api/tailor` answers 404. `npm run smoke:builder` against the flag-off build: all checks. Real model, three calls through the route on the local flag-on build with invented CVs from the eval: the accountant, 200 in 4.4 s (summary rewritten, 3 bullets, skills re-ordered, 10 missing, nothing dropped); the largest request the excerpt allows (8 roles, 64 bullets), 200 in 4.4 s; and the nurse on the final code, 200 in 4.3 s (summary rewritten, 3 bullets, skills re-ordered; the DHA licence, ACLS, Cerner and JCI appear only in the missing list). Tokens are not visible through the route. Not verified: the route on Vercel (KV-backed limiter and spend guard under real traffic), the 429 and 504 paths against the real route, and the flow with a real person's CV.
**Suggested commit:** feat(jd-match): application pack, tailor the whole CV to the ad with a per-change review (flag off)
## [2026-12-05 19:45] Tailoring engine: the library core of "tailor my whole CV to this job ad" (no route, no UI)

**Goal:** build and measure the part of a Pro "tailor my whole CV to this job ad" feature that can be judged before anything is wired: what would leave the browser, the prompt, the checks that enforce truthfulness in code, and applying a plan to a CV. Pure library code with tests and an eval. Nothing existing changes behaviour; no route, component or store imports `lib/tailor/`.
**Files:**
- created: `lib/tailor/payload.ts` (+ test) - `TAILOR_LIMITS`, `buildTailorRequest(cv, jobText)`, `parseTailorRequest(raw)`. The excerpt: headline, summary, up to 8 non-blank roles (id, title, company, period, up to 8 bullets of 400 characters), up to 40 skill names, certification names, visa status, availability. No name, contact details, photo, education, languages, nationality, date of birth or driving licence. Job text capped at 12,000 characters; under `JD_MIN_TEXT` (40) or with nothing to tailor the parser returns null. A bullet keeps its CV position (`bullets[i]` is the CV's bullet i, "" for a blank one), so a blank bullet cannot shift a rewrite onto the wrong line.
- created: `lib/tailor/prompt.ts` (+ test) - `buildTailorPrompt(request)` returns `{ system, user }`. The advert and the excerpt are fenced with `asData()`; the system prompt carries `DATA_NOT_INSTRUCTIONS`, the never-add list, `{{number}}`, replace-only bullets, UK/UAE English, and one JSON object as output.
- created: `lib/tailor/guards.ts` (+ test) - the checks: a figure the source does not have, a figure the original had and the rewrite lost, a product the excerpt does not name (`namesUnmentionedProduct` from `lib/ai/skillGuard.ts`), a credential the excerpt does not name (built from the bank through `isCredentialTerm`) or a claim word ("licensed", "certified", "accredited", "chartered") the excerpt never uses.
- created: `lib/tailor/reply.ts` (+ test) - `readTailorReply(data, request)` returns `plan` (with `dropped` counts per reason), `declined` (a refusal, or nothing proposed) or `unusable` (cut off, prose, wrong shape). A bullet rewrite must point at an existing, non-blank, uncut bullet, differ from it and be at most 600 characters. `skillOrder` is reduced to the CV's own skills. `missing` is capped at 12 short terms, loses any term the excerpt already contains word for word, and loses degrees, languages and the driving licence (the excerpt never has them, so it cannot call them missing).
- created: `lib/tailor/applyPlan.ts` (+ test) - `applyTailorPlan(cv, plan)` returns a new CvData: summary (only where one exists), bullet rewrites through `applyBulletRewrite` (only while the CV still says what the rewrite was written from), skill order. It never reads `plan.missing` and never adds anything.
- created: `scripts/tailor-eval.mjs`, `scripts/tailor-eval-cases.mjs` - manual eval, five invented CV / advert pairs plus an injection probe run by name. Calls the Messages API by raw fetch for one model at one effort, writes a table and a before/after report. `--regrade=<json>` grades saved replies again with no API call.
- edited: `.gitignore` (`/.tailor-eval`, the script's default output folder).
**Notes / risks / follow-up:**
- **Not a feature yet, and not approved as one.** ROADMAP has new features on hold. The excerpt is wider than the cover letter's (every role, not the latest one), so a route on top of this is a founder decision with a sentence on the page and a line in the privacy policy on www, and CLAUDE.md's privacy section would need the third exception added.
- Eval (34 calls, about USD 0.13, report in `_cowork/pro-tailor-2026-12/eval.md` in the parent folder): no kept change stated a fact that is not in the CV, at Haiku 5.5 low, Haiku 5.5 medium or Sonnet 5.5 low; the nurse case never mentioned DHA, ACLS, JCI or Cerner outside the missing list; an advert carrying instructions to the model was ignored by all three. Cost per tailoring: about USD 0.001 on Haiku low, USD 0.0095 on Sonnet low (2 to 3 seconds, better summaries).
- **The numbers, product and credential guards never fired on live output** (0 of 86 proposals). They are proven by unit tests only. The lost-figure guard was added after the runs (Sonnet turned "6 years of experience" into "experience" once) and checked by regrading the saved replies.
- The guards cannot see a new claim made of ordinary words (a stronger verb, a wider scope). A screen has to show before and after for each change; "accept all" without reading is not safe.
- `{{number}}` was never produced in the eval. A summary is never written for a CV that has none (deliberate: that is authoring). Bullets over 400 characters are never rewritten.
- A screen that offers to add something from `missing` must ask first when it is a credential (`isCredentialTerm`), as every add path does.
- A route would need its own model constant if it uses Sonnet; `CLAUDE_MODEL` is Haiku and the other routes should stay on it.
- The script's `--env-file` path is the caller's; the key is read from the environment and never printed or written to the output.
**Verification:** tsc; lint 11/11; `npm test` (5 suites, unit 868, 80 new in `lib/tailor/`). The eval as above. No build or smoke run: nothing in `app/` or `components/` changed or imports the new code.
**Suggested commit:** feat(tailor): library core for tailoring a whole CV to a job ad, with guards, tests and an eval (not wired)
## [2026-12-05 17:30] JD Match: a labelled interest question for a Job Hunt Pass, behind a flag

**Goal:** the 5 Dec GA4 read showed about 1% of people who see the paid review offer click it, so the merged monetisation plan (`docs/monetisation-plan-2026-11/MERGED_PLAN_2026-12-05.md` in the parent folder) builds no checkout and asks first. The owner said "Yes, build it" to the interest question. It asks whether people would use a saved CV version per job, and whether they would pay AED 29 for it. Nothing is sold, built or collected.
**Files:**
- created: `components/jdmatch/PassInterestPrompt.tsx` - two questions under the JD Match results, after every free action. First: "An idea, not on sale and not built yet... Would you use that?" (Yes, I'd use it / Not for me). Only after Yes: "If we build it, it would be a one-time AED 29 for 30 days... Would you pay that?" (Yes, I'd pay that / No). Then a thank-you that says nothing is on sale. No link, no form, no email, no CV data. Renders nothing unless `NEXT_PUBLIC_PASS_INTEREST=1`.
- created: `lib/passInterest.ts` (+ test, 7 cases), `lib/config/passInterest.ts` - the stage order and the per-browser record `mmcv_pass_interest` (versioned, discarded on mismatch). A browser that answered is not asked again. The test also fails if the component stops saying "not on sale" or gains a link, input, form or fetch.
- edited: `components/jdmatch/JdMatchPanel.tsx` (one line at the end of the result column), `.env.example`, `CLAUDE.md` (feature switch).
**Notes / risks / follow-up:**
- **GTM first.** Two new event names need a trigger and tag published before the flag goes on: `pass_interest_view { surface: "jd_match" }`, fired when the question is half on screen, once per session, and `pass_interest_click { surface, outcome }` with outcome `yes | no | would_buy | would_not_buy`. Both parameters already have Data Layer Variables. Without the tags the prompt shows and nothing is counted.
- The plan's first draft offered the email sign-up after a Yes. Not built: that list's consent text is for CV tips, so putting launch interest on it needs its own consent wording and a privacy-policy line. The second question (would you pay AED 29) replaces it as the stronger signal, with no personal data.
- The price question says "The builder and downloads stay free". That repeats the public promise; change the sentence if the promise changes.
- Read-out rule (plan): after 200 views, build the pass at 8% or more Yes and at least 5 "would_buy"; stop under 3% Yes.
- The post-export card and the review offer are untouched, so the 21 Dec gate read is unaffected.
**Verification:** tsc; lint 11/11; `npm test` (5 suites); `npm run build` with the flag on and off. Against `next start` with the flag on and a mocked `/api/jd-match` reply: the question renders last in the column at 800px and 375px (no horizontal overflow, buttons 44px high), the view event fires only once it scrolls into view, Yes then "Yes, I'd pay that" pushes `yes` then `would_buy` and stores `{v:1,use:"yes",price:"would_buy"}`, focus lands on the new sentence after each answer, and a reload no longer shows it. With the flag off: absent, no events; `smoke:builder` all checks (axe on JD Match clean). Not run with the flag on: axe on the prompt itself (the smoke opens JD Match without a result).
**Suggested commit:** feat(jd-match): ask about a Job Hunt Pass before building one (flag off)
## [2026-12-05 15:10] Docs: record what is on hold so no session starts it by accident

**Goal:** the owner asked that everything put on hold from the 26 Nov user feedback be written down in the repo, so future sessions know. Until now it was only in the project folder's `docs/ai-mission/FEATURE_BACKLOG.md` (outside git) and in passing in the F3/F4 changelog entry.
**Files:**
- edited: `ROADMAP.md` - new "⏸️ On hold — owner decision, do not start without asking" section: custom or renamable sections (F1), user section reordering (F2), and the hint line for the General / Technical switch, each with what exists today and the revisit rule; the general hold on new features until the paid-test checkpoint. F3/F4 added under Shipped (PR #50, 5 Dec). Governance rule 2 now says where on-hold items go. `Last updated` 2026-12-05.
- edited: `DECISION_LOG.md` - entry "2026-11-28 — User feedback of 26 Nov: two requests built, three things on hold": what was built, what is on hold, why, and when to revisit.
- edited: `CLAUDE.md` - the docs map row for ROADMAP / DECISION_LOG now says to check the On hold list before starting any feature (CLAUDE.md is loaded into every session; ROADMAP is not).
**Notes / risks / follow-up:** docs only, no code. Reaches `main` with the next release.
**Verification:** read back; no code touched, so no gates run.
**Suggested commit:** docs: record the features on hold (F1, F2, skills-switch hint) in ROADMAP, DECISION_LOG and CLAUDE.md

## [2026-11-28 16:10] Skills: separate items on ATS Clean, Classic and Professional too (backlog F3)

**Goal:** the first F3 pass (entry below) left ATS Clean, Classic and Professional alone because they were not in the approved four, though they also printed skills as one joined line. The owner asked for the same treatment ("Yes, add those three").
**Files:**
- edited: `lib/templates/{ats-clean,classic,professional}.tsx`, `components/pdf/CVDocument.tsx`, `lib/templates/skillItems.tsx` (`className`, `centered`) - each skill is its own item that wraps whole, with a lighter separator and half an em either side: gray-400 "·" on ATS Clean, slate-400 "·" on Classic, Professional's own light "•" (#CBD5E1), still centred. ATS Clean stays plain text, not chips. Professional's PDF used to wrap differently from its preview and printed a stray dash ("Client Relationship Management-"); both now break at the same skill.
**Notes / risks / follow-up:** ATS Clean with the Arabic-only test CV moved from 10.26% to 11.55% page-1 block difference. The skills block itself matches in both renderers; the number comes from a vertical drift that starts earlier, in the education entry, which this change did not touch. Every other cell matched or improved.
**Verification:** tsc; lint 11/11; `npm test` (5 suites); `npm run build`; `smoke:pdf`; `smoke:arabic` 98/98; against `next start`: `fidelity:pdf --gate` 42 cells, no regression; `--persona=skills-mix`, `arabic-only`, `bilingual` on the three; `smoke:builder` all checks; real Review-step downloads of the three read back with pdf.js (text in order, separators intact). Before/after in `_cowork/skills-f3-f4-2026-11-28/compare/`.
**Suggested commit:** fix(templates): print skills as separate items on ATS Clean, Classic and Professional (F3)

## [2026-11-28 15:20] Skills: separate items on four templates, Technical Skills everywhere, a General / Technical switch (backlog F3, F4)

**Goal:** a user wrote in on 26 Nov with four requests. The owner approved two on 28 Nov and lifted the feature hold for them only: skills that "look like one continuous sentence" (F3) and software skills that should stand apart (F4). F1 (renamable sections) and F2 (user section order) stay on hold and were not touched.
**Files:**
- created: `lib/templates/skillItems.tsx`; edited: `lib/templates/{banner,chronicle,gulf-standard,harvard}.tsx`, `components/pdf/CVDocument.tsx` (`PdfSkillItems`), `lib/utils/skills.ts` (`skillNames`, `skillListDirection`, + tests) - **F3.** These four printed skills as one joined line (" · " or ", "), so a two-word skill could break across lines ("Cross-" / "cultural Communication") and the list read like a sentence. Each skill is now its own item that wraps only as a whole, with the template's own separator in a lighter colour and half an em of space each side: slate-400 "·" on Banner, the slate-400 "|" Chronicle and Gulf Standard already use between role and company, Harvard's grey contact-line "|". Same in the preview and the PDF. An Arabic-first list still flows right to left.
- edited: `lib/templates/{corp-sidebar,exec-split,executive,modern,onyx,sandstone}.tsx`, `CVDocument.tsx`, `lib/utils/skills.ts` (`skillGroups`, + tests) - **F4a.** These six printed all skills in one list. Technical skills now get a second "Technical Skills" heading in each template's own heading style, with the same chips or rows, live and PDF. A CV with no technical skill (every CV until someone tags one) prints exactly as before. Harvard already printed a "Technical:" line and is unchanged.
- edited: `components/builder/steps/SkillsStep.tsx`, `app/globals.css` - **F4b.** Tapping a skill opens its panel; it now has "List under: General | Technical" (two aria-pressed buttons, 46px touch targets). Works for typed skills too. Technical chips show a small mono "tech" tag. Stored in the existing `CvSkill.category`; no new storage.
- edited: `lib/utils/docxExport.ts` - **F4c.** The Word file prints SKILLS and TECHNICAL SKILLS as two sections. Still comma-joined text.
- edited: `lib/data/preview-profiles.ts`, `scripts/pdf-fidelity.mjs`, `app/preview/[templateId]/page.tsx` - a synthetic `skills-mix` review persona (16 skills, half technical) for `/preview/<id>?persona=skills-mix` and `pdf-fidelity.mjs --persona=skills-mix`.
- edited: `lib/types/cv.ts`, `docs/cv-schema-reference.md` - `category` documented.
**Notes / risks / follow-up:**
- ATS Clean, Classic and Professional also join skills into one line (" · ", ", ", " • "). They were not in the approved four and ATS Clean's single text line is a deliberate 2026-10 audit choice, so they are unchanged. Applying the same item layout to them is one line per renderer; owner's call. (Done later the same day at the owner's request: entry above.)
- The Word export keeps commas between skills (Word wraps by word, and the request was about the templates).
- In the PDF each skill is now its own text run; the text layer still reads "A · B · C" in order (pdf.js puts a space at each gap, checked on all ten touched templates). A parser that glues runs without spaces would read "A ·B ·C"; the separator still splits them.
- The switch is in the panel that opens when a skill is tapped; nothing on the step says so. If people do not find it, a one-line hint under "Your skills" is the next step.
**Verification:** tsc; lint 11/11; `npm test` (5 suites, unit 781, 15 new); `npm run build`; `smoke:pdf`; `smoke:arabic` 98/98; against `next start`: `smoke:builder` all checks, `fidelity:pdf --gate` 42 cells, no regression; `--persona=skills-mix`, `arabic-only` and `bilingual` on all 14 templates (Arabic-only block diffs within 0.2 points of the last recorded run). Real downloads from the Review step for the ten touched templates read back with pdf.js, and a Word file read back with mammoth. The switch exercised on desktop and phone (picked and typed skills, stored, preview updates); axe with the panel open: no serious or critical issue. Before/after captures in `_cowork/skills-f3-f4-2026-11-28/`.
**Suggested commit:** five commits on `skills-layout-f3-f4`: chore(preview) persona; fix(templates) F3; feat(templates) F4a; feat(skills) F4b; feat(export) F4c

## [2026-11-23 13:40] AI prompts: the three points left open by the prompt review

**Goal:** the release of the four prompt fixes listed three things not done. The owner asked for them ("fix the three open points too").
**Files:**
- created: `lib/ai/skillGuard.ts` (+ test), edited: `app/api/ai-improve/route.ts`, `lib/ai/improvePrompt.ts` - **skill suggestions could name a product the user never mentioned** ("AutoCAD" for a site engineer who typed no tool). The skills system prompt now says so with the general form to use ("CAD software", "Spreadsheets", "ERP systems"), and the route removes any suggestion that names a known product (about 65 product families: Office, SAP, Oracle, Salesforce, AutoCAD, Tally and so on) unless the user's headline, roles, bullets or existing skills name that product or another name of the same family. General categories always pass. If nothing is left, the answer is the usual "nothing to suggest". The builder's own one-tap skill chips are unchanged.
- edited: `lib/ai/improvePrompt.ts` (+ test) - **summaries were written from job titles alone.** The builder has always sent each role's bullets with a summary request; the prompt dropped them. The first 3 roles now bring up to 4 bullets each, and the system prompt says to build the summary from them. Nothing new leaves the browser.
- edited: `scripts/ai-eval.mjs` - **the repeatable check only covered bullets and summaries with no job field.** It now sends each fixture's job field, sends bullets with the summary request, covers skills, and also counts named regulators, licences and products the input did not contain. Default run is 10 requests (the route's daily per-IP limit).
**Notes / risks / follow-up:** on `stagingmmc` only. Live check against the model (direct API calls with the compiled prompts): skills for 4 job fields, 40 suggestions, none named a product the input lacked, so the new route check removed nothing (the accountant whose bullet says "Tally" got "Tally software"); summaries for 3 fields, 9 summaries, no invented number, all drew on the bullets. Seen and not fixed: one summary added "FTA requirements" for an accountant whose input mentions VAT but not the FTA; one skills list offered "Bilingual communication (English and Arabic)" with no language in the input; summaries still contain soft claims around a blank ("Achieved {{number}} reduction in ..."), which the UI makes the user fill or remove. The product list in `skillGuard.ts` is hand-kept: a product not on it passes.
**Verification:** tsc, lint 11/11, `npm test` (5 suites; 8 new tests), `npm run build`, `node --check scripts/ai-eval.mjs`, and the live check above. `scripts/ai-eval.mjs` itself was not run end to end (it needs a server with the rate-limit store).
**Suggested commit:** fix(ai): skills never name an unmentioned product; summaries use the role's bullets; wider eval script

## [2026-11-23 12:10] AI prompts: four fixes from the prompt review

**Goal:** the owner asked whether the fixed prompts behind the builder's AI features are current and useful. The review of the six call sites (all on `claude-haiku-5-5`) found four defects; the owner approved fixing all four ("Yes, fix all four").
**Files:**
- created: `lib/ai/improvePrompt.ts` (+ test), edited: `app/api/ai-improve/route.ts` - **the job-field line contradicted the truthfulness rules.** With a job field set, a sentence was put in front of the system prompt, such as "every bullet should quantify revenue ... in AED or %", "name systems (Opera PMS, HACCP)" or "HSE (NEBOSH)", while the prompt behind it forbids invented numbers, systems and certifications; the bullet-shaped sentence also went out with the skills and summary prompts. It is now a FIELD CONTEXT paragraph after the rules, worded per prompt type: the kind of evidence the field looks for, `{{number}}` where the input has no figure, and a named standard, system or regulator only when the input already names it. "MOH" is now "MOHAP". The three prompts moved from the route to the lib file unchanged apart from this and the data tags below; the summary prompt no longer lists "bullets" as a source, because none are sent.
- created: `lib/resumeChecker/parseReply.ts` (+ test), edited: `lib/resumeChecker/parse.ts` - **the checker's parse prompt disagreed with its validator.** It said "return null" for a missing field; every schema field is an optional string, which rejects null, so one null sent the whole reply to the soft fallback (confidence "low", the model's spelling and layout findings discarded). The prompt now says to leave the field out and never write null, nulls are stripped before validation anyway (`stripNulls`), and the soft fallback keeps the model's signals when that part is well formed. The example no longer contains real organisation names, and the rule for a current role matches the example (`endDate: "Present"`).
- created: `lib/ai/untrusted.ts` (+ test), edited: `app/api/jd-match/route.ts`, `app/api/cover-letter/route.ts`, `app/api/jd-match/rewrite-bullet/route.ts`, and the two lib files above - **pasted text was not marked as data.** Only the LinkedIn prompt said so. The job ad, the CV excerpt, the typed fields and the bullet now sit inside tags (`<job_description>`, `<job_ad>`, `<cv_excerpt>`, `<candidate_input>`, `<bullet>`, `<cv_text>`), and each system prompt says tagged text is never an instruction. The CV text in the parse prompt is not altered in any way (bullets must come back word for word).
- created: `lib/jdMatch/rewriteReply.ts` (+ test), edited: `app/api/jd-match/rewrite-bullet/route.ts` - **a failed bullet rewrite looked like an honest "no".** Two unreadable replies were returned as `200 { variants: [] }`, which the panel shows as "can't add this truthfully", and nothing was logged. That case is now logged (`ai_unparseable`) and answered 502 with "Couldn't read the rewrite this time. Please try again."; a model refusal still reads as `[]`. A variant that carries more `{{number}}` blanks than the original bullet is dropped (a rewrite may not ask for a figure the bullet never had); other blank spellings are normalised.
- edited: `app/api/cover-letter/route.ts` - found during the live check: "Third-person facts, first-person voice" produced a letter that switched to "Sara has worked ... she prepared" in the middle paragraph. The prompt now asks for the first person throughout. Two runs after the change were first person.
- edited: `lib/server/anthropic.ts` - header comment said four routes; there are six.
**Notes / risks / follow-up:** this changes what users see in AI suggestions, so it is on `stagingmmc` only; production needs the owner's go-ahead. Live check against the model (direct API calls with the compiled prompts, plus the three routes on a local server with no KV, so no production counter was touched): bullets for 8 job fields, old line against new, 32 bullets each: invented numbers 0 and 0; named regulators or systems the input never mentioned 7 (WPS, MOHRE, RERA, AED ...) against 1 (the currency "AED" before a blank). Skills and summaries for 3 fields: no invented number. Parse, 3 runs on a sparse CV with an instruction planted in it: no nulls, valid, both spelling mistakes found, planted instruction ignored. Planted instructions were also ignored by ai-improve, rewrite-bullet, jd-match and the cover letter. Not done: skills suggestions can still name a product the input never mentioned ("AutoCAD" for a site engineer, a pre-existing behaviour of the base prompt); summaries are still written from titles alone; `scripts/ai-eval.mjs` still covers only bullets and summaries without a job field; no route reports a reply cut off at the length limit as such (it reads as unparseable and is retried or logged).
**Verification:** tsc, lint 11/11, `npm test` (5 suites, 27 new tests in 4 files), `npm run build`, and the live check above.
**Suggested commit:** fix(ai): field context no longer contradicts truthfulness; parse accepts nulls; pasted text marked as data; failed rewrite is not a refusal

## [2026-11-23 10:20] Checker: count a human-review exposure when the line is seen

**Goal:** the Day 30 stop rule is read against `human_review_view` ("0-1 sales from about 800 exposures"). On the checker report the event fired on mount, but the line sits under the whole report, so people who left before reaching it were counted as exposed. Raised by the automated review on PR #42.
**Files:**
- edited: `components/resume-checker/HumanReviewLine.tsx` - the event fires from an IntersectionObserver when half the line is on screen, once per session as before. Without observer support nothing is counted.
**Notes / risks / follow-up:** checker exposures (`surface: post_checker`) recorded from 21 to 23 Nov 2026 are page loads, not views; read the gate from 23 Nov for that surface, or discount those days. The post-export line is unchanged (it renders at the top of the builder, so mount is a view). Not checked on a real report: reports need Vercel KV, which is not available locally.
**Verification:** tsc, lint 11/11, `npm test` (5 suites), `npm run build`.
**Suggested commit:** fix(analytics): count the checker's human-review exposure on view, not on load

## [2026-11-21 22:12] Three import data-loss fixes from the automated review of PR #45

**Goal:** an automated (Codex) review of PR #45 left three comments on the import code from batch A. Each was read against the code and is real. The owner approved fixing them on 21 Nov ("Yes, fix them").
**Files:**
- edited: `lib/utils/cvContent.ts` (`hasUserEnteredData`, `hasTypedContent`, `sameCvContent`, `sameSectionContent`), `components/import/MappingReview.tsx`, `components/builder/BuilderShell.tsx`, `components/builder/ImportFromReportBanner.tsx` - **a nearly empty CV was replaced without asking.** The three import screens asked `isCvEmpty()`, which looks only at name, headline, summary, skills, roles, degrees, certificates and projects. A CV holding only an email, a phone number, a photo, a language or the UAE details counted as empty: the review opened on Replace with the choice hidden, and no Undo was offered afterwards. They now ask `hasUserEnteredData()`: any text the user typed, picked or uploaded, anywhere in the CV. `isCvEmpty()` is unchanged and still serves JD Match.
- edited: `lib/store/cvStore.ts` (`applyImportedCv`) - **Merge dropped cards the user had started.** It kept an experience card only if it had a role, a company or a bullet, and an education card only if it had a school, degree or field. A card with only dates, a location or a note was removed. Merge now drops only cards with nothing typed in them.
- edited: `lib/store/cvStore.ts` (`updateSection`, `setData`, `importJson`), `BuilderShell.tsx` - **Undo could throw away later edits.** Undo restores the whole CV from before the import, and the ATS-report banner kept offering it for as long as it stayed open. Any write that changes the CV now ends that import's Undo: the banner's link disappears, and the toast's Undo answers "Not undone: your CV has changed since that import." Two automatic writes are deliberately not counted as edits: the forms writing back what the import gave them, and the Personal step guessing the job field when the headline box loses focus.
- created: `lib/utils/cvContent.test.ts`; edited: `lib/store/applyImportedCv.test.ts` (32 new unit tests, 706 to 738), `scripts/import-smoke.mjs` (three new browser checks), `CLAUDE.md`.
**Notes / risks / follow-up:**
- A builder where someone has typed only an email now gets the add / replace choice and an Undo toast after importing. That is the intended cost of the stricter test.
- Undo is all or nothing by design. Once the user edits, the way back is gone and the edit stays; there is no partial undo.
- A new automatic write to the store (a normaliser, a default set on mount) would end Undo the moment an import lands. `smoke:import`'s "Undo after a Replace puts the previous CV back" catches that.
- Not checked in a browser: the ATS-report banner's "Undo import" link disappearing after an edit. It reads the same store field as the toast, which was checked. Reaching the banner needs a checker report, which needs the AI key.
- The new smoke checks were not run against the build before the fix; the unit tests pin each rule directly.
- The review threads on GitHub were not replied to or resolved.
**Verification:** tsc; lint 11/11; `npm test` 5 suites (unit 738); `npm run build`; against `next start`: `smoke:import` all cases pass (six import-safety checks, three new), `smoke:builder` 44 checks pass. In Chrome, after an import: leaving the headline box (the job field was re-guessed) and walking six steps without typing both left Undo working; typing in the Summary step made Undo refuse and kept the text.
**Suggested commit:** fix(import): count every entered field, keep started cards on merge, end Undo after an edit

## [2026-11-21 21:35] Audit batch B: entry links, fair scoring, honest templates, exports and AI errors

**Goal:** batch B of the 21 Nov product audit (`docs/makemycv-uae-audit.md` in the parent folder, section 6.5: Q3, Q4, Q6, Q9, Q11–Q17), approved by the owner on 21 Nov with four decisions: a driving licence of "None" no longer costs a score point; the first export's card shows the next step and asks for nothing; the email promise drops "about twice a month"; both disputed site lines are reworded. Ships with the site entry of the same time (`makemycv-site`, branch `audit-batch-b`) — deploy the two together.
**Files:**
- edited: `next.config.ts`, `components/builder/BuilderShell.tsx` - **[Q3 / O1, O2]** the root redirect moved from `app/page.tsx` into the config (307), so `/?utm_source=…` and every other query string now reaches the builder. `/builder?template=<id>` selects that template once the saved CV has loaded and then removes the parameter; an unknown id changes nothing.
- edited: `components/builder/steps/PersonalStep.tsx` - **[Q4]** `/builder?import=1` puts the keyboard on the import button, which reads "Choose your CV file to import (PDF / DOCX)" in the accent colour. The parameter is removed, so a reload is not "invited" again.
- edited: `lib/data/uaeOptions.ts`, `lib/scoreEngine.ts` (+ tests), `scripts/parser-fixtures.test.cjs` - **[Q6 / A5, A13]** two visa options, "Residence visa" and "Outside UAE, available to relocate". Import maps "Residence visa", "UAE Residence" and "Residence visa - transferable" to the first (the last used to be stored as "Cancelled / transferable"). The driving-licence check is not applicable when the answer is "None", so a person without a licence is no longer a point short. `SCORING_RUBRIC_VERSION` 3 → 4. The parser fixture that used "Residence visa" as its example of an unmappable value now uses "Valid until 2027", plus six new mapping checks.
- edited: `lib/utils/essentials.ts`, `lib/templates/banner.tsx`, `chronicle.tsx`, `gulf-standard.tsx`, `harvard.tsx` - **[Q9]** the licence prints as "Driving licence", not "DL", on every template that printed the short label and in the Word export. Each chip carries a `key`; the four templates that looked a chip up by its label now use the key.
- created: `lib/templates/capabilities.ts` (+ test), `components/templates/TemplateOmissionNote.tsx`; edited: `components/builder/steps/ReviewStep.tsx`, `components/preview/TemplatePreviewModal.tsx`, `components/builder/CustomizePanel.tsx`, `lib/templates/index.tsx`, `lib/templates/professional.tsx`, `components/pdf/CVDocument.tsx` - **[Q11 / T6, T7, T8]**
  - Professional Photo obeys "Show photo on CV" in the preview and the PDF. It printed the photo with the switch off;
  - one sentence in the Review step and in the full-page preview when the template will not print something the user has switched on: "The Harvard template does not print your photo or your date of birth. Pick another template if you want them on your CV." Silent when there is nothing to report;
  - the colour swatches are replaced by one line on Classic, Modern and Harvard, where the colour has no effect. On Classic, the default template, the control did nothing;
  - `ignoresAccent` left the registry; `capabilities.ts` is the one list, and its test reads the template sources.
- created: `lib/exportRecord.ts`; edited: `lib/exportAsks.ts` (+ test), `components/builder/DownloadSupportCard.tsx`, `BuilderShell.tsx`, `components/jdmatch/JdMatchPanel.tsx` - **[Q12 / E5]** card order is next step, email, stars, follow (was follow, stars, email). The first export shows "Applying for a job with it?" with links to JD Match and the cover letter. A row with nothing to ask gives way to the next one. JD Match's "Download for this job" now does what the builder's download does: it stops at the export dialog for missing content or unfilled blanks ("Go back and fix" opens the builder at that step), it fires `cv_export_started` and `cv_export`, and it shows the card (with links to the cover letter and the recruiter message).
- edited: `lib/feedback/subscribe.ts`, `lib/server/email.ts`, `BuilderShell.tsx`, `components/coverletter/CoverLetterPanel.tsx`, `lib/coverLetter/payload.ts` (+ test), `lib/skills/setAside.ts` - **[Q13 / E9, P2]** the sign-up line says "Occasional UAE job-search tips by email" (consent text version `2026-11-21`); nothing sends on a schedule. The builder footer no longer calls AI suggestions "the one exception": it says the CV is saved in this browser only, that the AI tools and the CV checker send the text they need, and links the privacy policy. The cover letter's "What leaves your browser" list now names the first name, which has been sent since v1; a test ties that list to the payload type.
- created: `lib/ai/improveReply.ts`, `lib/ai/improveOutcome.ts` (+ test); edited: `app/api/ai-improve/route.ts`, `hooks/useAIImprove.ts`, `components/AIResultsModal.tsx`, `components/builder/steps/ExperienceStep.tsx`, `lib/server/logRouteError.ts` - **[Q14 / A9, A6]** a refusal, an empty list, a cut-off reply and malformed output all used to reach the user as "Internal server error". An unreadable reply is now asked once more (same 25 s budget, one more spend unit); a refusal or empty list is not. Nothing usable is a 422 shown in plain ink: "Nothing to suggest for this role yet. Add the job title and one or two things you did there, then try again." An empty 200 no longer leaves a blank modal. The limit message says when it resets ("You can use AI help again in about 3 hours.").
- created: `components/builder/StartOverDialog.tsx`, `lib/store/startOver.test.ts`; edited: `ReviewStep.tsx`, `lib/store/cvStore.ts` - **[Q15 / O7]** "Start a new CV" under the backup buttons. The dialog opens with the keyboard on Cancel, offers "Download a backup first", and then clears the CV. `reset()` also clears three session keys that hold CV-derived text (checker preview, cover letter and LinkedIn seeds).
- created: `lib/utils/fileName.ts` (+ test); edited: `lib/utils/download.ts`, `hooks/useDownloadCV.ts`, `lib/utils/docxExport.ts`, `lib/coverLetter/docx.ts` - **[Q16 / E4]** one naming rule. "Renée Müller" downloads as `CV_Renee_Muller.pdf` (was `CV_Rene_Mller.pdf`); a name in Arabic keeps its letters (was `CV_MakeMyCV.pdf`); with no name the file is `CV.pdf`. Word and the cover letter use the shared download helper, which appends the link before clicking it.
- edited: `lib/consent.ts`; created: `lib/consent.test.ts` - **[Q17 / P1]** the consent choice is pushed as an `arguments` object. Checked on production first: after the Array the code used to push, `google_tag_data.ics.entries.analytics_storage` had no `update`; after an `arguments` push it had `update: false`. "Opt out" and "Accept" used to take effect only on the next full page load. The file is byte-identical in the site repo.
- edited: `scripts/builder-smoke.mjs` (15 new checks: file names, first and second card row, template deep link, template notices, colour line, unknown template id, `?import=1`, Start over), `CLAUDE.md`.
**Notes / risks / follow-up:**
- **Read GA4 with these in mind from the release date:** `cv_export` rises because JD Match downloads now count; EU visitors who accept are counted from the click instead of from their next page load, and visitors who opt out stop being counted at once. No new event names. New `cta_id` values on the existing `cta_click`: `post_export_jd_match`, `post_export_cover_letter`, `post_export_linkedin_message`.
- File names change for existing users: Word was `First-Last-CV.docx` and is `CV_First_Last.docx`; the cover letter was `First-Last-Cover-Letter-Company.docx` and is `Cover_Letter_First_Last_Company.docx`.
- The rubric bump discards each browser's stored score baseline once (the "since import" figure in the top bar), as every rubric change does.
- "Start a new CV" has no undo, by design. The backup is the way back.
- The AI allowance is still per internet address (audit A6): the message now gives a time, the limit itself is unchanged.
- Not changed: the Word export still leaves out date of birth, photo and attestation (audit E3); the sentence above the card row (karak / paid review) alternates as before.
- Not checked: real phones. At 1200–1499 px the Design panel is a sticky rail that slides over the left column once the gallery is scrolled; that is the existing layout and it covers the backup buttons and the new link alike until the page is scrolled back up.
- This file's newest entries sit inside the "Format" code fence, as they did before this batch. Left as is so entries from parallel sessions merge cleanly.
**Verification:** tsc; lint 11/11; `npm test` 5 suites (unit 706, was 638; parser 265); `npm run build`; against `next start`: `smoke:builder` 44 checks pass, `smoke:import` all cases pass; `smoke:pdf` all pass; `fidelity:pdf` gate: no cell regressed. In Chrome at 1440 and 375 px with the AI routes stubbed: both AI messages, the JD Match download (file `CV_Amina_Khan.pdf`, both events, card, export dialog, "Go back and fix" → `/builder?step=experience`), the template notices, the Start-over dialog; no horizontal overflow at 375 px.
**Suggested commit:** fix: audit batch B (entry links, visa options, template notices, export record and names, AI errors, start over, consent update)

## [2026-11-21 19:45] Audit batch A: six fixes for wrong output and lost work

**Goal:** batch A of the 21 Nov product audit (`docs/makemycv-uae-audit.md` in the parent folder, section 6.5), approved by the owner on 21 Nov ("Batch A fixes"). Each item stops something wrong reaching an employer, or stops a user losing work. Audit ids in brackets.
**Files:**
- edited: `components/builder/BuilderShell.tsx`, `components/builder/steps/ReviewStep.tsx` - **[Q1 / E1]** the download reads the CV from the store when it runs, not from the render it was created in. "Download PDF" in the template preview changes the template and downloads in the same tick, so it exported the PREVIOUSLY selected template while the screen showed the new one. The export gate reads the same way.
- edited: `lib/ai/placeholders.ts` (`BLANK_RE`, `countUnfilled`), `lib/validation/cvRequirements.ts` (`getUnfilledBlanks`), `components/builder/ExportGateDialog.tsx`, `BuilderShell.tsx`, `steps/SummaryStep.tsx`, `steps/ExperienceStep.tsx` - **[Q2 / A1]** the ready-made idea bullets and summary starters leave `__` and `[your industry]` for the user; nothing checked they were filled, so they could be exported as written. The export dialog now lists each line with blanks ("2 blanks to fill in the bullets for Sales Executive") and says a blank is printed as it is; "Go back and fix" opens that step; the summary's word-count line and each role's "n of 8" line show the count. `PLACEHOLDER_RE` (the AI contract) is unchanged; inserting a ready-made line is not blocked.
- edited: `lib/store/cvStore.ts` (`applyImportedCv`, `importUndo`, `undoImport`), `components/import/MappingReview.tsx`, `BuilderShell.tsx`, `components/builder/ImportFromReportBanner.tsx`, `lib/store/uiStore.ts`; created: `lib/utils/cvContent.ts` (`isCvEmpty`, moved from `JdMatchPanel.tsx`) - **[Q5 / O3, O4, O10]** import no longer costs a user their CV:
  - the review opens on "Add to my current CV" when the builder already holds content, and on replace only when it is empty (where the choice is now hidden). One line under the options says what each does;
  - Merge fills a personal detail when the CV's value is missing OR blank. It tested for exactly `""`, and the UAE details are `undefined` until the UAE step is opened, so Merge discarded every imported visa status, notice period, licence, nationality and date of birth the review had just shown as found;
  - Merge drops the seeded blank experience / education cards, and does not add a skill, language or certification already on the CV by name (merging one file twice no longer doubles them);
  - the CV, parse signals and score baseline from before an import are kept in memory; the import toast offers Undo for 15 s and the ATS-report banner offers "Undo import" until dismissed;
  - the ATS-report banner said "Kept your existing CV. Nothing imported." after a successful Merge, and "Reports can't carry visa status…" when they can. Both corrected;
  - toasts take an optional `key`: a newer toast in the same slot replaces the older one, so two imports in a row leave one Undo, not two.
- edited: `components/builder/steps/LanguagesStep.tsx` - **[Q7 / D2]** a language is added with no level. Both add paths preset "conversational", so one tap printed "Arabic — Conversational (B1–B2)". Every template, the PDF and the DOCX already print the name alone when no level is set (checked in all 14 + 11 PDF call sites).
- created: `lib/jdMatch/credentialGuard.ts`; edited: `lib/data/domainSkills.ts` (`isCredentialTerm`), `components/jdmatch/JdMatchPanel.tsx`, `steps/SkillsStep.tsx` - **[Q8 / A2]** a licence or certification is added only after "I hold it", wherever it comes from. JD Match staged one in a single tap (chips, coach and heat map all go through `handleAdd`, which now asks); AI skill suggestions that name a credential are held back and offered through the existing confirm chips. Same words as the Skills step.
- edited: `lib/store/cvStore.ts` (`ensureSkillIds`) - **[Q10 / D1]** the load-time skills normaliser rebuilt each skill without `category`, so every reload turned a technical skill back into a general one and the "Technical Skills" heading vanished from six templates.
- created: `lib/ai/blanks.test.ts`, `lib/store/applyImportedCv.test.ts`, `lib/store/ensureSkillIds.test.ts`, `lib/store/uiStore.test.ts`, `lib/jdMatch/credentialGuard.test.ts` (36 new unit tests, 602 to 638; the blanks suite runs against the real idea and starter banks).
- edited: `scripts/builder-smoke.mjs` (preview "Download PDF" exports the previewed template), `scripts/import-smoke.mjs` (three import-safety checks; the P1 check now picks "Replace my current CV"), `CLAUDE.md`.
**Notes / risks / follow-up:**
- `cv_import`'s `merge_mode` mix will move toward `merge` from the release date; read GA4 import numbers with that in mind. No new event names, so no GTM work.
- Undo is in memory only: a reload ends it. It is a safety net for the minutes after an import, not a second saved CV.
- The blanks check warns; "Export anyway" still exports. JD Match's "Download for this job" still skips the export dialog altogether (audit E5, not in this batch).
- `isCredentialTerm` matches a bank name or alias, so "Food Safety" (an alias of HACCP) also asks for confirmation — the same behaviour the paste path already had.
- JD Match still adds a certification with a blank issuer, by design; the Certifications step asks for it.
- Not changed: scoring, templates, PDF layouts, AI prompts. Nothing new leaves the browser.
- Not checked: phone widths for the two new dialogs, and real devices.
**Verification:** tsc; lint 11/11; `npm test` 5 suites (unit 638); `npm run build`; against `next start`: `smoke:builder` all pass and `smoke:import` all cases pass. The new preview-download check FAILS on the unfixed build (150e255: "previewed ats-clean, exported modern") and passes here. JD Match guard driven in Chrome with a mocked `/api/jd-match` (skill staged in one tap; certification and a PMP filed as a hard skill both ask; Cancel stages nothing). Export dialog, both counters and the Languages step looked at in a browser.
**Suggested commit:** fix: audit batch A (preview download, unfilled blanks, safe import, language level, licence guard, skill grouping)

## [2026-11-21 18:40] Scanned-PDF import by in-browser OCR, behind NEXT_PUBLIC_OCR_IMPORT (off)

**Goal:** tracker item 15 (docs/growth-roadmap-2026-11/TRACKER.md). `no_text_layer` (a scanned or image-only PDF) was 20 of 31 import failures in the week of 9 Nov. With `NEXT_PUBLIC_OCR_IMPORT=1` such a PDF is read by OCR in the browser and goes through the normal review. **The flag is off by default and is not set in Vercel; nothing changes in production until it is.**
**Download size (the Vercel free-plan question):** one first OCR import downloads about **3.3 MB**, under the 5 MB mark: worker 30 KB + wasm core 1.27 MB (brotli; 3.9 MB raw) + English data 1.96 MB (already gzipped) + about 10 KB of tesseract.js in a lazy chunk. tesseract.js 7.0.0's default English data is 2.95 MB (4.3 MB total); the smaller `tessdata_fast` model read the fixture identically, so it is the one used. Both folders are served `immutable`, and tesseract.js keeps the language data in IndexedDB, so a second scan on the same device downloads nothing. A person who never picks a scan downloads none of it (checked: a text PDF makes no `/ocr/` request).
**CSP:** no change. Worker, core and language data are same-origin (`worker-src 'self'`, `connect-src 'self'`), and the wasm compiles under the `'unsafe-eval'` already in `script-src`. Nothing is fetched from jsDelivr (tesseract.js's default) or any other host; the smoke asserts no off-origin request while a scan is read.
**Files:**
- created: `lib/importers/ocr.ts` (+ `ocr.test.ts`, 19 cases) - the flag, budgets (`OCR_MAX_PAGES` 3, `OCR_TIMEOUT_MS` 90 s counted from when the scan is detected, minimum confidence 45), asset paths, `cleanOcrText` and `runOcrFallback`. Pure; no browser API.
- created: `lib/importers/ocrBrowser.ts` - pdf.js renders each page to a canvas (long edge 2340 px), tesseract.js reads it. Loaded only when a scan is picked with the flag on.
- edited: `lib/importers/pdfAdapter.ts` - `parsePdfBytes` takes an optional `ocr` fallback; without it (flag off) a scan throws `no_text_layer` as before. The text goes through `parseTextToDocument` like any import. `PDF_TIMEOUT_MS` / `withDeadline` untouched.
- edited: `lib/importers/importErrors.ts` (`ImportParseError.ocrOutcome`), `lib/importers/adapter.ts` (`ParsedDocument.viaOcr`, `onOcr` on `parse`).
- edited: `components/builder/BuilderShell.tsx` - the import overlay says "Reading your scanned PDF", that it takes longer, and which page is being read. `components/import/MappingReview.tsx` - a line asking the person to check every field, email and phone first.
- edited: `lib/analytics.ts`, `docs/import-errors.md` - `cv_import` / `cv_import_failed` carry `import_path: "ocr"` when OCR ran, and a failed read adds `ocr_outcome` (`load_failed` / `timeout` / `low_text` / `error`). Enums only. With the flag off neither param is sent.
- created: `scripts/copy-ocr-assets.mjs`, run on `postinstall` - copies the worker and the three LSTM core builds from `node_modules` to `public/ocr/tesseract-7.0.0/` (git-ignored, 11.3 MB raw; the browser fetches one build). Fails the install if `TESSERACT_VERSION` in `ocr.ts` and the installed version disagree.
- created: `public/ocr/lang/4.0.0_fast/eng.traineddata.gz` (committed, 1.96 MB: it is not on npm), `public/ocr/README.md`.
- edited: `next.config.ts` (`/ocr/*` cache header only), `package.json` (`tesseract.js` 7.0.0 exact, postinstall), `.gitignore`, `.env.example`, `CLAUDE.md`.
- edited: `scripts/import-fixtures.test.mjs` - real OCR over the existing `scanned-cv.pdf` fixture (the result must equal the text-layer import of the same page), text PDFs never reach OCR and parse identically with and without the fallback, flag-off error unchanged. `scripts/import-smoke.mjs` - `SMOKE_OCR=1`, `SMOKE_VIEWPORT`, `SMOKE_ONLY`.
**Notes / risks / follow-up:**
- A failed or timed-out OCR ends in the same `no_text_layer` reason as before, with copy that says the scan could not be read clearly.
- OCR misreads small marks. On the fixture the email came out without its dot in one of three runs (`haddad@example.com` for `layla.haddad@…`). Nothing is repaired by guessing; the review tells the person to check. Language levels on a line like "English - Fluent · Arabic - Native" are dropped (names kept), because the separators all read as dashes.
- English model only. An Arabic-only scan fails as `no_text_layer` / `low_text`, as today.
- Only the first 3 pages are read; the review says so for longer files (existing "We read the first N of M pages" line).
- Timing here: about 5 s for the one-page fixture on a desktop Chrome, at 1440 px and at 375 px. NOT measured on a real phone or a slow connection; do that before the flag goes on.
- The fixture is a clean render (a JPEG of a browser page), not a skewed phone photo. Real scans will read worse.
- Before turning the flag on: add `import_path` and `ocr_outcome` as Data Layer Variables and GA4 event parameters in GTM, or the split will not reach GA4.
- The /resume-checker upload does not use OCR (out of scope).
- Built and smoke-tested on Next.js 16.4.3 (where `npm run build` stopped twice on the security-advisory notice and passed on retry). `stagingmmc` moved to 16.4.6 while this was in progress (entry below); after merging, tsc, lint, `npm test`, the build and the flag-on OCR smoke were run again on 16.4.6.
**Verification:** tsc; lint 11/11; `npm test` 5 suites (import fixtures 160 checks); flag-off production build: `smoke:builder` pass, `smoke:import` all cases pass, scan fails with the original copy, no `/ocr/` request, no OCR param; flag-on production build: `SMOKE_OCR=1 smoke:import` pass at 1440x900 and 375x812 (review opens with 6 sections and 2 roles, Import button inside the viewport, `cv_import` with `import_path: "ocr"`, no off-origin request); with `/ocr/*` blocked the import ends in `no_text_layer` + `ocr_outcome: load_failed`.
**Suggested commit:** feat(import): read scanned PDFs with in-browser OCR behind NEXT_PUBLIC_OCR_IMPORT
## [2026-11-21 18:35] Next.js 16.4.3 to 16.4.6 (security advisories)

**Goal:** clear the Next.js advisories `npm audit` reports for 16.0.0-16.4.4 (seven GHSA entries: cache leaks with `use cache`, SVG rejection bypass in image optimisation, HttpOnly cookie exposure on Edge routes, among others). `next build` was stopping about every other run with a SecurityFatalError.
**Files:**
- edited: `package.json`, `package-lock.json` - `next` pinned to 16.4.6. Nothing else bumped.
**Notes / risks / follow-up:** patch release in the same minor line; no code change was needed. Still open in `npm audit`: `zod` < 4.6.6 (high, memory exhaustion on oversized collections); its fix is a semver-major bump and was not done here. `eslint-config-next` stays at 16.1.6.
**Verification:** tsc, lint 11/11, `npm test` (5 suites), `npm run build` twice with no advisory stop, smoke:builder and smoke:pdf all pass.
**Suggested commit:** chore(deps): next 16.4.6 for security advisories

## [2026-11-21 18:10] Phone top bar, legacy dropdown values, JD Match UAE fields, score wording

**Goal:** tracker items 11-14 (docs/growth-roadmap-2026-11/TRACKER.md), from the 21 Nov live walk-through.
**Files:**
- edited: `components/builder/BuilderShell.tsx` - "All templates" shows icon-only from 360px and "Match to a job" from 400px (they were hidden below `sm` and `lg`). Labels return at `sm` / `lg` as before. Measured in a production build at 320, 360 and 400px: no overlap with the logo or score chip, no horizontal overflow.
- edited: `components/builder/steps/UAEEssentialsStep.tsx` - `legacyOption()`: a saved visa, availability or licence value that is not in the option list now renders as an option. Before, the select was blank while the value still printed on the CV.
- created: `lib/jdMatch/uaeFields.ts` (+ test, 9 cases) - recognises licence and availability requirements; a filled field answers the requirement it states and nothing more (an international licence does not answer "UAE driving licence"; "30 days notice" does not answer "immediate joiners").
- edited: `lib/jdMatch/extractCvText.ts` - availability and those phrases join the match corpus. Still client-side; nothing new leaves the browser.
- edited: `components/jdmatch/JdCoach.tsx`, `JdMatchPanel.tsx` - for such a requirement the coach and the gap chip point at UAE Essentials instead of offering "Add to skills" / "Weave".
- edited: `components/builder/steps/ReviewStep.tsx` - the greeting is "Nearly there," and the subtitle names the empty sections when a required section is missing. `JdMatchPanel.tsx` - one line under the match score saying it is separate from the CV score.
**Notes / risks / follow-up:** the score engine and its thresholds are NOT changed (it is shared with the checker and has parity tests); a thin CV can still read "Strong" at 65+. That is a founder decision. The UAE Essentials link opens in the same tab on purpose (a second tab trips the stale-tab guard); staged JD fixes are lost if not accepted first, and the link's title says so. JdHeatmap's tap-to-fix still offers Add / Weave for these terms. Visa requirements are not handled (too varied to match safely).
**Verification:** tsc, lint 11/11, test:unit 583 pass, `npm run build`, smoke:builder all pass.
**Suggested commit:** feat(builder): phone top bar entries, legacy field values, UAE fields in JD Match

## [2026-11-21 15:05] Post-export karak link goes straight to Ko-fi

**Goal:** tracker item 2 (docs/growth-roadmap-2026-11/TRACKER.md). 7 tip clicks from 375 exporters in 1-12 Nov; the ask opened /support first, a second click before the tip page.
**Files:**
- edited: `lib/config/support.ts` - new `KOFI_URL` (same `NEXT_PUBLIC_KOFI_USERNAME` override as TipJar).
- edited: `components/builder/DownloadSupportCard.tsx` - the karak link opens Ko-fi directly and fires `tip_click { rail: "kofi", context: "post_export" }` instead of `support_click`. Copy and length unchanged, so the 320/360/375px measurements still hold.
**Notes / risks / follow-up:** Ko-fi cannot be pre-filled with an amount, so no preset amounts were added. `support_click { surface: "post_export" }` stops; read `tip_click` with context `post_export` from 21 Nov. `mmcv_tipped_at` is still not written here.
**Verification:** tsc, lint 11/11.
**Suggested commit:** feat(support): link the post-export karak ask straight to Ko-fi

## [2026-10-31 15:10] QA follow-ups: LinkedIn minimum-length hint, consistent 503 when the AI key is missing

**Goal:** close three minor findings from the independent release QA (docs/ai-mission/QA_INDEPENDENT_2026-10-31.md D3, D5).
**Files:**
- edited: `components/linkedin/LinkedinMessagePanel.tsx` - a `role="status"` line under the counter explains the 30-character minimum while the button is disabled.
- edited: `app/api/linkedin-message/route.ts`, `app/api/cover-letter/route.ts` - a missing `ANTHROPIC_API_KEY` answers 503 "This feature is temporarily unavailable" instead of 500 "API not configured".
- edited: `app/api/resume-checker/parse/route.ts` - the same configuration failure, previously surfaced as 422 "Our parser had trouble with this CV", now answers 503 with the same sentence; real parse failures keep the 422.
**Verification:** tsc, lint 11/11, npm test; the hooks already render `error` from any status.

## [YYYY-MM-DD HH:MM] Short title
**Goal:** why — the task, and which business objective it serves
**Files:**
- created / edited / deleted: path — what and why
**Notes / risks / follow-up:** anything to know before building on this
**Suggested commit:** type(scope): concise description
```

---

## [2026-11-07 21:58] Track B: human review mentions, built and switched off

**Goal:** mention the paid review after export and after the checker once the gate in docs/human-review-launch-2026-11/PLAN.md opens. With NEXT_PUBLIC_HUMAN_REVIEW unset nothing changes.
**Files:**
- created: lib/config/humanReview.ts, components/resume-checker/HumanReviewLine.tsx.
- edited: lib/exportAsks.ts (and test): sentence choice, odd exports mention the review. components/builder/DownloadSupportCard.tsx, components/builder/BuilderShell.tsx, components/resume-checker/PostReportTipJar.tsx (no tip modal while the flag is on), the report page, .env.example.
**Notes/risks:** needs human_review_view in the GTM regex before turning on. The flag must match on both projects and needs a redeploy of each.
**Suggested commit:** feat: add human review mentions behind a flag

## [2026-11-07 21:35] Track A: owner name removed, one post-export ask per export, follow row

**Goal:** owner decisions in docs/human-review-launch-2026-11/PLAN.md: no personal name in the app and a follow ask after export, without stacking every ask on one card.
**Files:**
- edited: components/TipJar.tsx, components/builder/BuilderShell.tsx, app/resume-checker/report/[reportId]/page.tsx, lib/server/email.ts, components/builder/DownloadSupportCard.tsx: name and first person removed.
- created: lib/exportAsks.ts, lib/exportAsks.test.ts: per-browser export count choosing follow, stars or email. lib/config/social.ts: LinkedIn and Instagram.
- edited: components/builder/DownloadSupportCard.tsx: follow row and one row per export. components/feedback/RatingStrip.tsx: only prop and canAskAfterExport. components/builder/BuilderShell.tsx: picks the ask once per export.
- edited: lib/analytics.ts: cta_id added to PARAM_KEYS, so app cta_click events carry the id.
**Notes/risks:** a person who exports once is asked to follow, not to rate, which will slow the ratings RatingsProof needs. Checked with NEXT_PUBLIC_FEEDBACK and NEXT_PUBLIC_EMAIL_SIGNUP on: follow, stars, email, follow at 320px and 1440px; smoke:builder and axe pass. paypal.me/Abdullah2431 remains until the owner sets a new handle.
**Suggested commit:** feat: remove owner name and show one post-export ask per export

## [2026-11-06 12:15] Bound the input to /api/ai-improve

**Goal:** the 2026-11-05 viability audit found this route had no input limit, so the daily spend guard limited calls but not tokens. A stubbed run forwarded a 40-million-character prompt for 1 spend unit.
**Files:**
- created: `lib/ai/improveInput.ts` - clips each field and list, gives role bullets one shared 12,000-character budget, drops values of the wrong type. Pure, so it is unit tested.
- created: `lib/ai/improveInput.test.ts` - normal CV unchanged, every limit, bounded worst case, wrong types.
- edited: `app/api/ai-improve/route.ts` - clips before spend is charged, and only an own-property `domain` selects a specialist clause.
**Notes / risks / follow-up:** clips rather than rejects, like the other AI routes; caps sit well above a normal CV. On an unusually long CV the first roles use the bullet budget, and the user is not told. Verified with the real handler and a stubbed Anthropic fetch: largest prompt in the test cases about 24,000 characters. Not a live AI call. Malformed JSON still answers 500, and the body is still read before clipping (the platform caps its size). Other AI routes already clip their inputs; origin checks are a separate item.
**Suggested commit:** fix(ai-improve): bound request input so the spend guard limits tokens
## [2026-11-07 15:15] Stop named crawlers running the proxy; remove Speed Insights

**Goal:** the free Vercel team is at 3h 57m of its 4h CPU limit, with a safe daily rate of only about 420 s until about 24 Nov. Crawlers keep no cookies, so each of their page requests ran the proxy for nothing.
**Files:**
- edited: `proxy.ts` - the page entry of the matcher now also skips a named list of crawlers by user agent.
- edited: `app/layout.tsx` - removed `<SpeedInsights />` (the team is at the 10,000 event limit; GA4 and PageSpeed cover it).
- edited: `package.json`, `package-lock.json` - removed `@vercel/speed-insights`.
**Notes / risks / follow-up:** the list names crawlers on purpose: a missing `mmcv_geo` cookie reads as non-EU, so a loose "bot" match could turn analytics on by default for a real EU visitor (Cubot phones have "bot" in their user agent). A crawler based in the EU now reads as non-EU, which affects bots only. Crawlers using browser-like user agents are not caught, so measure the saving on the usage chart a few days after release. `vitals.vercel-insights.com` stays in the CSP; it is unused but harmless.
**Suggested commit:** perf(proxy): skip named crawlers and remove Speed Insights

## [2026-11-05 14:30] Remove false claims from the checker page

**Goal:** the 2026-11-05 viability audit found the checker page denying an email list and tracking that exist, and implying equivalence with real ATS software that has never been tested.
**Files:**
- edited: `app/resume-checker/page.tsx` - FAQ no longer says "no email list, no tracking pixels"; meta description no longer says "We test the same things an ATS does".
**Notes / risks / follow-up:** copy only. Companion site PR removes the same class of claims on www. Whether checker report URLs reach GA4 in the page path is still unchecked (report ids are bearer links for 24 h).
**Suggested commit:** fix(copy): stop denying analytics and the email list on the checker page

## [2026-11-04 18:30] Builder no longer crashes on missing CV fields or blocked storage

**Goal:** the two live crashes found in the Sentry review of 2026-11-04. Both are caught by the builder's error boundary, so the user lands on the error screen instead of their CV.
**Files:**
- edited: `lib/scoreEngine.ts` - new `withScoringDefaults()`: `computeScore` and `computeDerivedStats` now score a read-side copy whose personal / experience / education string fields and arrays default to "" / []. MAKEMYCV-APP-J/K (37 events, Android Chrome) were `p.firstName.trim()` / `p.headline.trim()` on a CV that lacked the field (an older backup or import shape). Fixed at the entry point rather than at the 36 `.trim()` call sites.
- edited: `lib/utils/localStorage.ts` - `readStorage()` / `removeStorage()` that cannot throw; `loadCvFromStorage` and `clearCvStorage` use them. MAKEMYCV-APP-B (7 events, last 2026-11-03): with site storage blocked, the bare `getItem` in the first hydration threw a SecurityError.
- edited: `lib/store/cvStore.ts` - `loadAccessState`, `clearCoupon`, `reset` and `setParseSignals` read/remove through the same helpers. Every other storage call in lib/components was already inside a try.
- edited: `lib/scoreEngine.test.ts`, `lib/utils/localStorage.test.ts` - a holey CV scores without throwing in builder and checker mode, the goldens are unchanged, the input is not mutated; with `window.localStorage` throwing, load returns null, save returns false, removes are no-ops.
**Notes / risks / follow-up:** tsc, lint 11/11, `npm test` (5 suites, 563 unit tests). No scoring change for complete CVs (goldens pinned). With storage blocked the builder works for the session but cannot remember the CV; the TopBar's existing "could not save" chip already says so. Where the field-less CVs come from is not proven; the guard makes the source irrelevant to the crash. Resolve MAKEMYCV-APP-J, K, B, 18 and 19 in Sentry once this reaches production.
**Suggested commit:** fix(builder): survive missing CV fields and blocked storage

---

## [2026-11-04 16:30] Proxy runs only on a visitor's first page view

**Goal:** Vercel warned the free team was at its limits: Fluid Active CPU ≈ 3h59m of 4h over the last 30 days (this app 1h5m of it, climbing since the consent proxy landed on 2026-10-24) and CDN requests 755K of 1M. In Next 16 `proxy.ts` is a function, and it ran on every page view, prefetch, icon and manifest request to stamp a cookie most requests already had.
**Files:**
- edited: `proxy.ts` - matcher only: page paths without a dot, and only while `mmcv_geo` is missing (`missing` cookie condition). Body unchanged.
**Notes / risks / follow-up:** Verified with `next start` + curl: `/builder` sets the cookie without one and is untouched with one; `/favicon.svg`, `/site.webmanifest`, `/logos/*`, `/api/health` skip the proxy. tsc, lint 11/11, `npm run build`. The site's proxy got the same change. Separate request saving, not in code: the Sentry uptime monitor hits `/` about every 30 s (~3K requests a day); set its interval to 5 min in Sentry.
**Suggested commit:** perf(proxy): run only on first page views

---

## [2026-11-03 12:00] Tips sign-up after a download starts with the CV's own email

**Goal:** grow the opt-in tips list without collecting anything silently. After a download the "Send me tips" field was empty, so the person had to type the address they had just typed into their CV. It now starts with that address; signing up is one tap and still an explicit, recorded opt-in.
**Files:**
- edited: `components/feedback/RatingStrip.tsx` - optional `prefillEmail` prop. The field follows it until the person types (`typedEmail` is null until then), so clearing or editing the field wins.
- edited: `components/builder/DownloadSupportCard.tsx` - passes `data.personal.email` from the CV store; also a small decorative karak-cup SVG after "buy me a karak" (palette of the www/support cups, `aria-hidden`). Re-measured per the copy-length comment: the line stays two lines (38.5px) at 320, 360 and 375px.
**Notes / risks / follow-up:** Nothing leaves the browser until "Send me tips" is pressed; the CV-stays-local promise is unchanged. Deliberately NOT applied to the resume-checker report: that page is shareable, so a prefill would show the owner's address to anyone with the link. The field only appears with `NEXT_PUBLIC_EMAIL_SIGNUP=1`, which is still off in production until Supabase + Resend are configured.
**Suggested commit:** feat(feedback): prefill the tips email from the CV after a download

---

## [2026-11-02 22:30] Consent banner painted with the server HTML (byte-identical with the site)

**Goal:** PageSpeed mobile picked the consent banner's paragraph as the Largest Contentful Paint. The banner rendered nothing until hydration and then appeared, so the page's LCP waited on the JS bundle. Same component in both repos, so the app copy changes too.
**Files:**
- edited: `components/consent/ConsentBanner.tsx` - copied byte-for-byte from makemycv-site; see the site's COWORK_CHANGELOG entry of the same time for the design and the checks.
**Notes / risks / follow-up:** Verified here: tsc, eslint on the file, `npm run test:unit`. The browser checks ran on the site build.
**Suggested commit:** perf(consent): paint the banner with the server HTML

---

## [2026-11-02 19:55] robots.txt: stop disallowing /preview so its noindex can be read

**Goal:** technical SEO audit 2026-11-02, findings A6/C3. `/preview/*` was both disallowed in robots.txt and `noindex`; Google never sees a noindex on a URL it may not crawl, so an externally linked preview could show as "Indexed, though blocked by robots.txt".
**Files:**
- edited: `app/robots.ts` - `disallow` is now `/api/`, `/_next/` only, with a comment explaining why `/preview` is absent.
- edited: `app/preview/[templateId]/page.tsx` - docblock updated to match (noindex stays).
**Notes / risks / follow-up:** no behaviour change for users; the app stays globally noindexed. Verified: tsc, eslint on both files.
**Suggested commit:** fix(seo): let crawlers read the /preview noindex

---

## [2026-10-31 21:00] Classic: a right-to-left name / headline reaches the right margin (session 7, E8.8)

**Goal:** backlog E8.8. Classic's header column reserves a right gutter for its corner photo (live `pr-24`, PDF 72pt).
A right-aligned Arabic name or headline stopped at that gutter, ~140 px (at 2×) short of the margin, even with no photo
(production render `_cowork/session6/prod-arabic/A-classic-p1.png`).
**Files:**
- edited: `lib/templates/utils.ts` - `hasRtlHeader(name, headline)`: true when either reads right to left.
- edited: `lib/templates/classic.tsx` - the header column drops `pr-24` when `hasRtlHeader` and no photo is shown;
  otherwise the class string is unchanged.
- edited: `components/pdf/CVDocument.tsx` - Classic's header column: `paddingRight` 0 under the same condition, else
  `pt(96)` as before.
**Notes / risks / follow-up:** only Classic reserves such a gutter (searched every template for a fixed-width / padded
name column). Latin output is unchanged: the Latin control renders a byte-identical page content stream
(`_cowork/session7/e88/before-latin-classic.pdf` / `after-latin-classic.pdf`, sha1 03f874d3d222 both); the Arabic name
now ends at x = 571.3pt = page width − 24pt margin (was 499.3). With a photo the gutter stays, so text never runs under
it. Evidence: `_cowork/session7/e88/*-p1.png` (PDF) and `_cowork/session7/e88/preview-*.png` (live preview).
**Suggested commit:** fix(pdf,preview): Classic RTL name and headline span the header when no photo is shown

## [2026-10-31 20:40] Import: Arabic dates, a wrapped licence line, and a cover letter without a contact line (session 7)

**Goal:** the three parser items left open in IMPORT_MONITORING §8.6.
**Files:**
- edited: `lib/importers/textParser.ts` - (1) `DATE_TOKEN_RE` reads Arabic month + year: Gregorian يناير … ديسمبر with
  the common spellings, Levantine / Iraqi كانون الثاني … كانون الأول, ASCII or Arabic-Indic year; a month without a year
  is not a date. `PRESENT_RE` reads حتى / إلى / لغاية الآن, حتى تاريخه and حالياً (bare "الآن" is not). Tokens are kept
  as written. Before: "(مارس 2021 - حتى الآن)" left "(مارس" in the Company and the role not current. (2)
  `wrappedUaeTail`: a labelled UAE value that ends mid-list (",", "&", "and") takes a short, label-free, non-heading
  next line as its tail — "Driving Licence: UAE," / "valid" is ONE unplaced line (matrix case 1), "DL: Light," /
  "manual" maps to Light Vehicle.
- edited: `lib/importers/importErrors.ts`, `lib/importers/fieldMapper.ts` - `MAPPING_EMPTY_LETTER_COPY` and
  `mappingEmptyMessage(parsed)`: a file with nothing importable that reads like a cover letter (matrix case 10b) gets
  "This file reads like a cover letter rather than a CV…" instead of "no CV sections … written in English". The reason
  stays `mapping_empty`.
- edited: `components/builder/BuilderShell.tsx` - uses `mappingEmptyMessage`; the error bar adds "Open the cover letter
  tool" → /cover-letter for that copy only.
- created: `__fixtures__/import/s5-cover-letter-prose.pdf` - matrix case 10b (synthetic "Noor Testwell").
- edited: `scripts/parser-fixtures.test.cjs` (+11 checks: Arabic dates and guards, the wrap and its guards),
  `scripts/import-fixtures.test.mjs` (10b copy, not-a-cv keeps the generic copy, case-1 licence line; the harness uses
  `mappingEmptyMessage` like the builder), `scripts/import-smoke.mjs` (10b case: reason, copy, link; no link on other
  `mapping_empty` files).
**Notes / risks / follow-up:** the new date tests fail on the previous parser (5 of 5) and pass now; the s6 rule that
keeps an Arabic repeat line out of a Latin block still holds (rtl-mixed.docx: 2 cards, the line unplaced).
**Suggested commit:** fix(import): Arabic month names and "until now" as dates, wrapped UAE values, cover-letter copy for 10b

## [2026-10-31 20:10] Import: a Word file gets the same 45 s read deadline as a PDF (session 7)

**Goal:** IMPORT_MONITORING §8.6 "still open": a DOCX import had no read deadline. On a stalled connection the adapter /
mammoth chunk kept "Reading your DOCX" up indefinitely, while a PDF gave up at 45 s (D10).
**Files:**
- edited: `lib/importers/importErrors.ts` - `DOCX_TIMEOUT_MS` (= `PDF_TIMEOUT_MS`), `DOCX_TIMEOUT_COPY` ("Reading this Word
  file took too long…" — the reason's default copy names a PDF and suggests a Word version), `withDeadline` takes an
  optional message.
- edited: `lib/importers/docxAdapter.ts` - `docxAdapter.parse` honours `deadlineAt` over the mammoth chunk, the file read
  and the extraction (`parseDocxBytes(…, { deadlineAt })`); the checker's `extractDocxTextInBrowser` gets its own 45 s
  budget, like `extractPdfTextInBrowser`.
- edited: `components/builder/BuilderShell.tsx` - the budget starts at the pick for both formats; the docxAdapter chunk
  load is inside it.
- edited: `lib/importers/adapter.ts` - interface comment.
- created: `lib/importers/docxDeadline.test.ts` - a mammoth that never answers rejects with `timeout` and the Word copy
  at the deadline; same budget as PDF; the no-deadline Node path still reads.
- edited: `scripts/import-smoke.mjs` - `checkDocxUnderDeadline`: every script chunk requested after the builder is
  ready is held 60 s; expects the slow-read hint at ~8 s and `cv_import_failed(timeout)` with the Word copy at ~45 s
  (adds ~46 s to the smoke and to the production monitor).
**Notes / risks / follow-up:** `error_reason` stays `timeout` (no new analytics value). The slow-read hint was already
format-agnostic. mammoth cannot be aborted; after the deadline its result is ignored.
**Suggested commit:** fix(import): Word imports get the same read deadline and timeout as PDF

## [2026-10-31 19:40] Import: Arabic right-to-left runs read in order; our Arabic Classic export round-trips again (session 7, E11.R2)

**Goal:** backlog E11.R2. Since E8.2 the Arabic-first Classic export lays "role | company" and the bullet markers out
right to left, and the importer read the line as "| company role" and each bullet as "text •": Role = "company role",
Company = the first bullet.
**Files:**
- edited: `lib/importers/pdfAdapter.ts` - `reconstructLines` (now exported for its unit test) reads a run of
  right-to-left items from its right end (`rtlReadingOrder`): the letterless items between them, a marker at the
  line's right edge, and sentence punctuation at the run's left end join the run; a marker at the line's left edge,
  anything next to a Latin item, dates and single-item lines keep their place. A space before a haraka is dropped
  ("فريقا ً" → "فريقاً"; our own text layer writes it).
- edited: `lib/importers/textParser.ts` - `looksLikeLocation` accepts a whole line that is a Gulf / Levant city in
  Arabic, optionally ", country" (`ARABIC_LOCATION_RE`); the role's city line ("دبي") was becoming a bullet.
- replaced: `__fixtures__/import/arabic-export-classic.pdf` - re-exported from the current build with the smoke:arabic
  Node renderer (synthetic persona "Reem Al Hashimi", example.com): two roles, a city line, Arabic + Latin bullets.
- edited: `scripts/import-fixtures.test.mjs` - five new checks on that fixture (2 roles, location, the three bullets
  exactly as written, role 2 fields, nothing unplaced); `arabic-only.pdf` (Chrome-printed, one item per glyph run) now
  imports the real name and headline in reading order, so its "no mirrored name" check became the stricter "exactly
  ليلى / حداد / أخصائية مشتريات" plus "the mirrored form appears nowhere".
- created: `lib/importers/pdfLines.test.ts` - 10 cases (the production item positions, guards for Latin lines, a
  left-edge marker, "English | العربية", a date left of Arabic text).
- edited: `scripts/parser-fixtures.test.cjs` - inline fixtures for the Arabic city line and its whole-line guard.
**Notes / risks / follow-up:** measured over every PDF fixture and the session-6 production exports
(`_cowork/session7/import/rtl-before.txt` vs `rtl-after5.txt`): only Arabic documents change; every Latin fixture is
identical. Applies to the checker's text extraction too (same function). Not fixed: "محلل أول — المشتريات | الشركة"
splits at the em dash (the Latin "Role — X | Company" does the same), and glyph-mirrored brackets in Chrome-printed
Arabic.
**Suggested commit:** fix(import): read right-to-left PDF runs in order so the Arabic Classic export round-trips

## [2026-10-31 19:00] Checker parse: one pinned output ceiling, comments and spend weight agree (session 7)

**Goal:** stabilisation finding (PRODUCTION_STABILITY_2026-10-31 §2.3 item 3): `/api/resume-checker/parse` sends
`max_tokens` 8192 while the route and spend-guard comments said 4096, and the 3-unit spend weight was reasoned from 4096.
**Files:**
- edited: `lib/server/anthropic.ts` - `PARSE_MAX_TOKENS = 8192`, with the reasoning: the Haiku 5.5 migration (`eeb7112`)
  doubled every route's ceiling together (small routes 1024 → 2048, parse 4096 → 8192) for thinking tokens and the ~30%
  larger token counts, so the parse : small-route ratio (4×) the 3-unit weight was reasoned from is unchanged.
- edited: `lib/resumeChecker/parse.ts` - sends `PARSE_MAX_TOKENS` instead of the literal.
- edited: `lib/server/spendGuard.ts`, `app/api/resume-checker/parse/route.ts` - comments now say 8192.
- edited: `lib/server/anthropic.test.ts` - pins the constant at 8192, fails on a numeric `max_tokens` literal in
  `parse.ts`, and fails when the spend-guard / route comments state a parse ceiling other than the constant.
**Notes / risks / follow-up:** no behaviour or cost change: 8192 has been in production since 2026-10-10, and it is a
ceiling, not a charge (output is billed as generated). Kept rather than lowered because the parse answers with the
whole CV as JSON (bullets verbatim) and a cut-off answer falls back to the heuristic parser. Raising it later means
revisiting `PARSE_SPEND_UNITS`.
**Suggested commit:** fix(checker): pin the parse max_tokens at 8192 and make the cost comments agree

## [2026-11-01 02:50] Arabic bullets: Banner / Chronicle / Harvard mirror the live list padding (session 6, follow-up)

**Goal:** after the RTL-marker fix the Harvard dense Arabic cells dropped from ok to check in the fidelity harness
(block diff 3.5 % → 9.7 %): Banner, Chronicle and Harvard draw the PDF dot INSIDE the list padding, so mirroring
the PDF's own padding ended the Arabic text ~9pt further from the right edge than the live list.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — those three renderers pass `pt(live padding) − dot width` to
  `bulletRowDir`, so the RTL text ends where the live list puts it (text width unchanged).
**Notes / risks / follow-up:** Harvard dense back to ok (block diff 3.0 %); Banner / Chronicle cells unchanged; Latin
bullets untouched (the helper returns {} for them).
**Suggested commit:** fix(pdf): RTL bullet mirror in Banner / Chronicle / Harvard matches the live list padding

## [2026-11-01 02:30] Arabic-first bullets: the marker moves to the right, next to its text (session 6, E8.2 follow-up)

**Goal:** release blocker found in review of E8.2 (`_cowork/session6/arabic/compare-A-classic.png`): Arabic-first
bullets aligned right but kept their marker at the far left, a column-width away from the text.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — `bulletRowDir` / `bulletDotDir`: an Arabic-first bullet row is
  `row-reverse` with the list's left padding mirrored to the right (margin -pad / +pad), the dot right-aligned in its
  box; applied in the shared `BulletList` and the four layout-local bullet renderers (Modern helper, Banner,
  Chronicle, Harvard).
- edited: `lib/templates/utils.ts` — `bulletLiProps(text, pad, style)`: `dir="rtl"` + the same mirrored margins for
  an Arabic-first `<li>`; Latin items get their original style back.
- edited: 13 `lib/templates/*.tsx` — every bullet `<li>` (28) goes through `bulletLiProps` with its list's padding.
- edited: `docs/arabic-pdf.md` — "Paragraph direction".
**Notes / risks / follow-up:** checked the other prefixes beside Arabic-first text — " • " / " · " skill and
language separators are inside one run (bidi orders them), role titles keep their place at the row start opposite
the dates (same as LTR), contact icons sit next to content-sized items: none detached. Browser print enlarges the
`.cv-print` list padding to 1.25rem, so in print the right gutter of an Arabic bullet is the template's own pad.
Evidence `_cowork/session6/arabic/compare-*-bullets.png`.
**Suggested commit:** fix(pdf,preview): Arabic-first bullets keep their marker beside the text, on the right

## [2026-11-01 01:40] smoke:arabic: Dense-2, mid-line Latin, Urdu name, whole-line reading-order check (session 6, E8.7)

**Goal:** E8.7 — make the staging smoke cover what session-5 production verification found: the Dense-2 shape (page 2
with Arabic education and mixed skills), Arabic-first bullets with Latin mid-line, an Urdu name, and lines that keep
every word but lose their order (the old word check could not see that).
**Files:**
- edited: `lib/data/preview-profiles.ts` — personas `arabic-dense2`, `arabic-midline`, `urdu-name` (synthetic).
- edited: `scripts/arabic-smoke.tsx` — whole Arabic-first lines per persona in the manifest; Dense-2 must reach page 2;
  Harvard (no headline, live and PDF) is not expected to print one.
- edited: `scripts/arabic-smoke-check.mjs` — every Arabic-first line whole and in reading order in the content-ordered
  pdf.js items after NFKC (spacing ignored; brackets one class; lines pdf.js reads as LTR held to the word check);
  no standard-14 fallback font embedded.
- edited: `scripts/pdf-fidelity.mjs`, `app/preview/[templateId]/page.tsx` — accept the three new persona ids.
- edited: `scripts/patch-react-pdf-textkit.mjs` — entry check via `fileURLToPath`.
- edited: `docs/arabic-pdf.md` — Checks; the two pdf.js extraction limits (mirrored brackets, Latin-majority lines).
**Notes / risks / follow-up:** 98/98 files pass. With the unpatched textkit the word check still passes every file and
the new line check fails 84 of 98 — it guards E8.1.
**Suggested commit:** test(pdf): smoke:arabic covers Dense-2, mid-line Latin, Urdu and whole-line order (E8.7)

## [2026-11-01 01:10] Arabic PDF: role stays bold and company regular on one line; room under Arabic names (session 6, E8.5 + E8.6)

**Goal:** E8.5 — Classic's "role | company" line printed entirely bold when it contained Arabic (the session-4 one-run
rule), and a link inside an Arabic line lost its hyperlink. E8.6 — in Gulf Standard and Corporate the dots under a
bold Arabic name's final ي nearly touched the headline.
**Files:**
- edited: `lib/pdf/arabicText.ts` (+ tests) — `shapeArabicSegments()`: the runs of one line are shaped together
  (joining across a run boundary) and split back per run; `shapeArabic` is its one-run case. `ARABIC_NAME_LINE_HEIGHT`.
- edited: `components/pdf/ArabicText.tsx` — nested `<Text>` / `<Link>` children stay runs (own weight, colour, link),
  all in Vazirmatn; any other child type falls back to the flattened run. Safe only with the textkit patch (E8.1),
  which keeps each glyph in its own run.
- edited: `components/pdf/CVDocument.tsx`, `lib/templates/gulf-standard.tsx`, `lib/templates/corp-sidebar.tsx` — name
  line height 1.35 when the name contains Arabic (1.15 otherwise, unchanged).
- edited: `docs/arabic-pdf.md` — the one-run limit rewritten.
**Notes / risks / follow-up:** persona A on Classic: Vazirmatn-Bold for the role, Vazirmatn-Regular for the company,
both words whole in pdf.js; the email link annotation is kept. Latin text never reaches this code.
**Suggested commit:** fix(pdf): keep run weights and links inside Arabic lines; room under Arabic names (E8.5, E8.6)

## [2026-11-01 00:40] Arabic-first paragraphs are right-to-left in the preview AND the PDF (session 6, E8.2)

**Goal:** E8.2 (ARABIC_PRODUCTION_2026-10-31.md §3), owner decision taken: first-strong, per-paragraph direction in
both renderers. Before, both used an LTR base: "صمّم لوحات متابعة (Power BI) لمستوى …" read its clauses in reverse,
"… نظام SAP IBP" put SAP IBP at the right end, a trailing "%" sat apart from its number, continuation lines were
flush left.
**Files:**
- edited: `lib/pdf/arabicText.ts` (+ test) — `firstStrongDirection()`.
- edited: `components/pdf/ArabicText.tsx` — Arabic-first runs get `direction: "rtl"` and, unless the layout set one,
  an explicit `textAlign: "right"` (the implicit alignment drew a shrink-wrapped contact item outside its box).
- edited: `components/pdf/CVDocument.tsx` — `roleBox` / `withRoleBox`: an Arabic-first role title next to its dates
  gets a content-sized box (Classic, Professional, Modern, Gulf Standard, ExperienceEntry layouts), as live.
- edited: `app/globals.css` — `.cv-bidi` scope: `unicode-bidi: plaintext` on blocks, `normal` on inline phrasing
  elements, `plaintext` again on flex / grid children.
- edited: all 14 `lib/templates/*.tsx` roots — `cv-bidi` class (only 6 carry `.cv-print`; CLAUDE.md says all do).
- edited: `docs/arabic-pdf.md` — "Paragraph direction" rewritten; the probe-table bidi row corrected.
**Notes / risks / follow-up:** Latin gate `fidelity:pdf` passed (31 ok / 11 check / 0 mismatch); Latin role rows keep
`flex: 1` (identical style objects). Arabic personas vs session 4: arabic-first 9/4/1 (was 8/5/1), arabic-only 10/4/0
(9/5/0), arabic-name 11/3/0 (9/5/0); text parity 98–100 % (was 99.8 % mean). pdf.js now reads every persona-A /
dense / Urdu cell in logical order. List markers stay left of a right-aligned Arabic bullet in both renderers
(mirroring the marker is a separate design call). The CLAUDE.md sentence "every template root carries .cv-print" is
inaccurate (6 of 14) — not changed here.
**Suggested commit:** feat(pdf,preview): first-strong paragraph direction for Arabic-first text (E8.2)

## [2026-10-31 23:55] Arabic PDF: one text-show operator per Arabic line, no words lost in pdf.js / pypdf (session 6, E8.1)

**Goal:** E8.1 (ARABIC_PRODUCTION_2026-10-31.md §2): long Arabic lines were written as 3–7 `TJ` operators split
inside words; pdf.js and pypdf (and so our own importer) lost the cut words — persona A b1 3/14, b2 1/7.
**Root cause:** `@react-pdf/textkit` 6.1.0 splits a paragraph into runs at every bidi-level change (digits, "%",
Latin inside Arabic), and `reorderLine` keeps each run's LOGICAL length while refilling it with VISUAL-order glyphs, so
every run's text-show operator starts and ends at an arbitrary glyph inside a word (the 1-character run "8" drew the
single letter "د" of "مستودعات"). Not justification, not GPOS offsets.
**Files:**
- created: `scripts/patch-react-pdf-textkit.mjs` + `"postinstall"` — rewrites that block of `reorderLine` to rebuild
  runs in visual order (each glyph keeps its own run; adjacent runs that draw alike merge; multi-character glyphs drawn
  once per occurrence). Idempotent; warns and leaves the file alone if the anchor is gone.
- created: `scripts/textkit-patch.test.mjs` + `test:textkit-patch` (in `npm test` → CI) — installed textkit is patched;
  a real render of three mixed Arabic lines keeps every Arabic word whole in one pdf.js item; Latin line one item.
  Fails on unpatched textkit with exactly the session-5 symptom.
- edited: `lib/pdf/fonts.ts` — `repairGlyphCache`: a GSUB-only glyph (Vazirmatn contextual alternate) cached with no
  code points by an earlier subset takes the code points layout supplies (an Urdu CV rendered after an Arabic one in
  one process threw `reading 'id'`, before and after the patch).
- edited: `docs/arabic-pdf.md` — approach 6, the probe table row, the text-layer limit.
**Notes / risks / follow-up:** rasters of 8 Arabic pages are pixel-identical before/after; 6 Latin templates have
byte-identical content streams. Lines that need no bidi reorder never reach the patched code. The patch lives in
`node_modules`: any environment that installs with `--ignore-scripts` ships the old behaviour (test:textkit-patch
catches it in CI). Before/after matrix: `_cowork/session6/arabic/`.
**Suggested commit:** fix(pdf): one text-show operator per Arabic line (textkit reorder patch, E8.1)

## [2026-10-31 23:30] Arabic PDF: Urdu heh goal prints in Vazirmatn, no Helvetica "¦" (session 6, E8.4)

**Goal:** E8.4 (ARABIC_PRODUCTION_2026-10-31.md §1 test 7): an isolated ہ (U+FBA6, absent from Vazirmatn) fell back
to Helvetica-Bold and printed "¦", added a second font run to the line, and lost the word from every text layer
(the session-6 Node render of the same Urdu persona crashed in textkit's reorder instead).
**Files:**
- edited: `lib/pdf/arabicText.ts` — isolated ہ → base U+06C1 (Vazirmatn's isolated outline; text layer keeps the Urdu
  letter); ۂ decomposed to ہ + U+0654 so it joins; `unjoinedArabicLetters()` reports letters without forms;
  `shapedLetterCodePoints()` for the coverage test.
- edited: `lib/pdf/arabicText.test.ts` — Urdu heh goal forms, Urdu letters, ۂ, `unjoinedArabicLetters`.
- created: `scripts/arabic-glyphs.test.mjs` + `test:arabic-glyphs` — every emitted form + Urdu/Arabic digits and
  punctuation exist in both Vazirmatn cuts (fontkit).
- edited: `components/builder/steps/ReviewStep.tsx` — the Arabic note names any letter that prints unjoined.
- edited: `docs/arabic-pdf.md` — the Urdu limit rewritten.
**Notes / risks / follow-up:** verified by rendering "طاہرہ ملک" on Classic and Gulf Standard
(`_cowork/session6/arabic/`): fonts = Vazirmatn + Inter only, name extracts in logical order in pdf.js / pypdf /
PyMuPDF / pdftotext. ۃ / ۀ and other letters without forms still print isolated (named to the user).
**Suggested commit:** fix(pdf): Urdu isolated heh goal prints in Vazirmatn (E8.4)

## [2026-11-01 00:30] Import: a cover letter picked by mistake gets a pointer to /cover-letter (D8 follow-up)

**Goal:** the optional D8 follow-up (IMPORT_MONITORING.md §8.3, backlog E11.D8): a cover letter with a contact header
imported as a CV with only contact details and no word that it is a letter. In-flow discovery of product #2, peer
tone, never a block.
**Files:**
- edited: `lib/importers/fieldMapper.ts`: `looksLikeCoverLetter(parsed)`: no role, no degree, and a "Dear …" / "To whom
  it may concern" line among the unplaced lines.
- edited: `components/import/MappingReview.tsx`: one line under the header, "This file reads like a cover letter rather
  than a CV. To write one for a specific role, try the cover letter tool." (link to `/cover-letter`,
  `data-testid="import-cover-letter-hint"`). The import itself is unchanged.
- edited: `scripts/import-fixtures.test.mjs` (true for s5-cover-letter-contact.pdf, false for text-cv.pdf),
  `scripts/import-smoke.mjs` (hint shown with the link for the letter, absent for text-cv.pdf).
**Notes / risks / follow-up:** a letter with no contact line still ends in `mapping_empty` with the generic copy
(case 10b); a letter-specific failure message would need a copy variant, not done. No analytics.
**Suggested commit:** feat(import): point a cover letter picked by mistake at /cover-letter

## [2026-11-01 00:20] Import: an Arabic repeat of a role in an English CV is not a third card (rtl-mixed.docx)

**Goal:** session-5 remaining item: `rtl-mixed.docx` (English CV with Arabic lines) imported a third experience card
for "أخصائية مشتريات أولى — فالكون لإدارة المرافق، أبوظبي (مارس 2021 - حتى الآن)", the Arabic translation of role 1. The
bare year made it a dated header; the Arabic month and "حتى الآن" (until now) are not date tokens, so the card's
Company was "فالكون لإدارة المرافق، أبوظبي (مارس" and its start "2021".
**Files:**
- edited: `lib/importers/textParser.ts`: `isMostlyArabicScript`, `isLatinMajorityBlock`; in a Latin-majority
  Experience block, a mostly-Arabic line that would start a new role after a Latin role is returned as a leftover and
  shown in "We couldn't place this" (copyable, not dropped).
- edited: `scripts/import-fixtures.test.mjs` (rtl-mixed.docx: exactly 2 roles, the Arabic line unplaced; was ≥2),
  `scripts/parser-fixtures.test.cjs` (the repeat is unplaced; an Arabic-majority block keeps its Arabic roles),
  `scripts/import-smoke.mjs` (rtl-mixed.docx review shows 2 cards), `docs/import-errors.md`.
**Notes / risks / follow-up:** a genuinely separate Arabic-only role in an otherwise English CV now lands in "We
couldn't place this" instead of a card with bracket debris. Arabic bullets inside a role (02-mixed-lang.pdf) and
Arabic-majority CVs (arabic-export-classic.pdf) are unchanged. Arabic date tokens are not parsed (an Arabic parser is a
feature, backlog E8).
**Suggested commit:** fix(import): keep an Arabic repeat of a role out of the experience cards

## [2026-11-01 00:10] Import: an unmarked PDF paragraph comes back as one bullet, not one per line (session 5 remaining)

**Goal:** session-5 remaining item (IMPORT_MONITORING.md §8.5, backlog E11.D2 note): an unmarked paragraph under a role
in a PDF ("Detailed … narrative: …") arrived as one bullet per physical line, cut mid-sentence.
**Files:**
- edited: `lib/importers/textParser.ts`: `parseExperienceBlock(lines, wrapWidth)` appends a line to the unmarked bullet
  above it when `isParagraphContinuation` holds: PDF text only (`wrapWidth` > 0), the previous physical line ran to
  the right margin without closing punctuation, and the line starts lower case, or the previous line stopped on a
  word no sentence ends on ("the", "and", "with", a comma…) and the line has no dates and no header separator.
- edited: `scripts/parser-fixtures.test.cjs` (joined in PDF; not in DOCX; short lower-case bullets kept apart; a dated
  role header after a line ending "and" is still a new role), `scripts/import-fixtures.test.mjs` (s5-long-wrapped.pdf:
  exactly 5 bullets per role, the narrative whole).
**Notes / risks / follow-up:** DOCX untouched on purpose: mammoth drops list markers, so lower-case Word bullets would
merge.
**Suggested commit:** fix(import): join wrapped lines of unmarked PDF paragraphs

## [2026-11-01 00:00] Import: a renamed PDF / Word file is named for what it is (session 5 D11)

**Goal:** Minor copy defect D11 (IMPORT_MONITORING.md §8.3): a .docx renamed .pdf got "may be damaged, re-export",
and a PDF renamed .docx got "open it in Word and save it again as .docx" (wrong for a PDF), although the byte sniff
already knew the real type.
**Files:**
- edited: `lib/importers/importErrors.ts`: `MISMATCH_COPY` (pdfNamedDocx / docxNamedPdf / docNamedPdf) and
  `zipLooksLikeDocx` (a `word/` entry name in the first 64 KB).
- edited: `lib/importers/docxAdapter.ts`: PDF bytes → `corrupt_docx` with "This file is actually a PDF with a .docx
  name. Rename it to end in .pdf, or pick the original PDF, and import it again."
- edited: `lib/importers/pdfAdapter.ts`: sniff before `getDocument`; a Word .docx zip → `corrupt_pdf` with "This file
  is actually a Word document with a .pdf name…", an OLE .doc → `corrupt_pdf` with the Save-As advice. Other zips and
  junk still reach pdf.js and keep the generic copy.
- created: `__fixtures__/import/s5-docx-bytes.pdf`, `__fixtures__/import/s5-pdf-bytes.docx` (matrix cases 9a / 9b).
- edited: `lib/importers/importErrors.test.ts`, `scripts/import-fixtures.test.mjs` (both fixtures, a renamed .doc, a
  non-Word zip keeps the generic copy), `scripts/import-smoke.mjs` (both fixtures through the picker, copy checked),
  `docs/import-errors.md`.
**Notes / risks / follow-up:** `error_reason` values unchanged (corrupt_pdf / corrupt_docx), so GA4 series stay
comparable.
**Suggested commit:** fix(import): name the real type when a file's extension and bytes disagree (D11)

## [2026-10-31 23:50] Import: the 45 s PDF budget starts at the pick, and a slow read says so (session 5 D10)

**Goal:** Minor defect D10 (IMPORT_MONITORING.md §8.3): on a 10 KiB/s link the user waited 57 s on "Reading your PDF"
with no message, and the 45 s timeout never fired, because the adapter chunk, the `pdfjs-dist` import and the worker
HEAD probe ran before the budget started (and had no bound at all).
**Files:**
- edited: `lib/importers/importErrors.ts`: `withDeadline(work, deadlineAt, onExpire)` (rejects with `timeout`),
  `SLOW_READ_HINT_MS` = 8 s.
- edited: `lib/importers/pdfAdapter.ts`: `extractPdfText` takes `deadlineAt` (absolute; wins over `timeoutMs`) and
  does not open the PDF when it is already spent; `loadPdfjs` puts the pdf.js import and the worker probe under the
  same deadline (a probe that times out is forgotten so the next pick probes again); `pdfAdapter.parse(file,
  { deadlineAt })`; the checker's `extractPdfTextInBrowserDetailed` gets one budget from its own start.
- edited: `lib/importers/adapter.ts`: optional `{ deadlineAt }` on `ImportAdapter.parse`.
- edited: `components/builder/BuilderShell.tsx`: the deadline is fixed when the pick starts and covers the adapter
  chunk import; the parsing overlay shows "Still reading your file… A slow connection can make this take longer…"
  after 8 s (`role="status"`, `data-testid="import-slow-hint"`).
- edited: `lib/importers/importErrors.test.ts` (withDeadline), `scripts/import-fixtures.test.mjs` (spent deadline does
  not open the PDF; deadlineAt beats timeoutMs), `scripts/import-smoke.mjs` (worker GET held 12 s → hint at ~8 s then
  the review; worker HEAD held 60 s → `cv_import_failed(timeout)` at ~45 s), `docs/import-errors.md`.
**Notes / risks / follow-up:** `error_reason` values unchanged. DOCX has no deadline (unchanged); the hint shows for
both formats.
**Suggested commit:** fix(import): start the PDF deadline at the pick and show a slow-read hint (D10)

## [2026-10-31 23:40] Import: a skill list wrapped across two PDF lines keeps its items whole (session 5 D9)

**Goal:** Minor defect D9 (IMPORT_MONITORING.md §8.3): "… · SLA Reporting · Budget" / "Control · Civil Defence …"
imported as the two skills "Budget" and "Control".
**Files:**
- edited: `lib/importers/textParser.ts`: `parseTextToDocument(text, { softWrapped })`; `joinWrappedListLines` runs on
  the Skills and Languages buffers before `flattenList`. A line joins the next only when it is a list (≥2 separators)
  not ending in a separator, ran to the right margin (≥75% of the widest line in the document), the next line does not
  open with a separator, bullet or "Label:", and the joined item stays item-sized (≤4 words, ≤40 chars).
- edited: `lib/importers/pdfAdapter.ts`: passes `{ softWrapped: true }` (DOCX and the resume-checker path do not:
  a Word paragraph break is the author's).
- edited: `scripts/parser-fixtures.test.cjs` (wrapped list joined; DOCX not joined; guards for a short author-broken
  line, a "Label:" line and a run-on), `scripts/import-fixtures.test.mjs` (s5-long-wrapped.pdf: "Budget Control", 10
  skills).
**Notes / risks / follow-up:** the margin test is character-count based; a PDF whose widest line is an outlier (merged
two-column line) just disables the join, the safe direction.
**Suggested commit:** fix(import): join skill lists wrapped across PDF lines (D9)

## [2026-10-31 23:30] Import: the review says when pages past 30 were not read (session 5 D7a)

**Goal:** Minor defect D7(a) (IMPORT_MONITORING.md §8.3): a PDF longer than `MAX_PDF_PAGES` (30) imported with the
extra pages silently dropped (the 31-page fixture lost its skills and education with no message).
**Files:**
- edited: `lib/importers/pdfAdapter.ts`: `extractPdfText` returns `pagesRead` and `truncated` beside `pages`;
  `parsePdfBytes` sets `ParsedDocument.pagesSkipped = { read, total }` when truncated.
- edited: `lib/importers/adapter.ts`: optional `pagesSkipped` on `ParsedDocument` (counts only).
- edited: `components/import/MappingReview.tsx`: one line under the header, "We read the first 30 of 31 pages.
  Anything after page 30 is not in this review; add it in the builder after importing."
  (`data-testid="import-pages-skipped"`).
- edited: `scripts/import-fixtures.test.mjs` (30 of 31 reported, 6-page file reports nothing, 1-page cap not
  truncated), `scripts/import-smoke.mjs` (s5-31-pages.pdf case; line present for it, absent for text-cv.pdf),
  `docs/import-errors.md`.
**Notes / risks / follow-up:** no analytics change: no existing `cv_import` param fits and a new one is not needed to
act on this. The cap itself is unchanged.
**Suggested commit:** fix(import): say when a PDF's pages past 30 were not read (D7a)

## [2026-10-31 15:15] Ops: daily production monitor + AI-route failures now reach Vercel's error clusters (session 6)

**Goal:** production stability review (docs/ai-mission/PRODUCTION_STABILITY_2026-10-31.md). Vercel is on Hobby:
runtime logs last 1 hour and only `console.error` lines survive 7 days (as error clusters). The AI routes answered
502/503/504 without logging anything, so a revoked key, an exhausted Anthropic balance or a spent daily cap left no
trace at all. And nothing exercised production after a release except a person running the smokes.
**Files:**
- edited: `lib/server/logRouteError.ts` - new `logAiFailure(route, kind, err?)`: one `console.error` line
  `[route] ai_<timeout|upstream|unparseable|spend_cap|internal>`; prints Anthropic's own error body (status + JSON,
  ≤300 chars) and reduces every other error to its name, because model output and payloads can hold CV text.
- created: `lib/server/logRouteError.test.ts` - 4 tests incl. "a non-Anthropic message is never printed".
- edited: `app/api/{ai-improve,cover-letter,linkedin-message,jd-match,jd-match/rewrite-bullet,resume-checker/parse}/route.ts`
  - call it on timeout / upstream failure / unusable output / 500; parse also logs a failed `saveReport`.
  `lib/server/spendGuard.ts` - `spendCapResponse` logs `ai_spend_cap` (covers every AI route).
  `ai-improve` no longer returns Anthropic's raw error text to the browser (now the same sentence as the other routes).
- created: `.github/workflows/prod-monitor.yml` - daily 04:00 UTC + dispatch + push-on-change: `/api/health`, 6
  public URLs, `smoke:builder`, `smoke:import`, `smoke:checker` against https://app.makemycv.ae (one retry each),
  screenshots + logs as artifacts, one open `prod-monitor` issue on failure (closed on recovery), job fails.
  Dispatch input `simulate_failure=true` is an alert drill (one fake failing row; the next normal run closes the issue).
- created: `scripts/monitor-screenshots.mjs` - full-page PNGs of the 5 public pages, analytics blocked.
- edited: `scripts/builder-smoke.mjs`, `scripts/checker-smoke.mjs` - `SMOKE_BLOCK_ANALYTICS=1` aborts GTM / GA /
  doubleclick / Speed Insights requests (default unchanged); dataLayer assertions unaffected.
**Notes / risks / follow-up:** `schedule:` only fires from `main`; until the next release the monitor runs by hand
(`gh workflow run prod-monitor.yml --ref stagingmmc`). Runs from stagingmmc use stagingmmc's smoke scripts, which
can be ahead of production (a new import expectation fails there until it ships). No AI call is made: the checker
smoke stubs `/api/resume-checker/parse`. Verification: tsc, lint 11/11, `npm test` 3 suites, the three smokes against
production with `SMOKE_BLOCK_ANALYTICS=1` all passed locally.
**Suggested commit:** feat(ops): daily production monitor + log AI-route failures

## [2026-10-31 22:50] Import: "Page N of M" footers no longer become roles (session 5 D7b)

**Goal:** Minor defect D7(b) (IMPORT_MONITORING.md §8.3): page-number footer lines were not stripped, so a CV whose
"Page 1 of 2" footer fell inside Experience got a phantom role or bullet (the 31-page fixture got 10 roles named
"Page x of 31").
**Files:**
- edited: `lib/importers/pdfAdapter.ts` — `extractPdfText` drops lines that are only a page number
  (`PAGE_FOOTER_RE`: "Page 2", "Page 2 of 31", "Page 2/31", "2 of 31", "2 / 31", "- 2 -"). Shared with the
  /resume-checker client extraction.
- created: `__fixtures__/import/s5-31-pages.pdf` (matrix case 7, persona "Noor Testwell").
- edited: `scripts/import-fixtures.test.mjs` — no "Page N of M" in experience; the one real role, dated, 2 bullets.
**Notes / risks / follow-up:** D7(a) is still open: pages past `MAX_PDF_PAGES` (30) are dropped with no message
(this fixture's page 31 holds skills and education). Needs a `truncated` flag and a MappingReview line.
**Suggested commit:** fix(import): drop page-number footer lines from PDF text (D7b)

## [2026-10-31 22:40] Import: a letter's salutation is never the headline or the name (session 5 D8)

**Goal:** Minor defect D8 (IMPORT_MONITORING.md §8.3): a cover letter with a contact header imported with Headline =
"Dear Hiring Manager," (the line holds the role word "manager").
**Files:**
- edited: `lib/importers/textParser.ts` — `SALUTATION_RE` (Dear / To whom it may concern / Hello / Hi / Greetings /
  Good morning…): `harvestContact` skips such lines as name and as headline.
- created: `__fixtures__/import/s5-cover-letter-contact.pdf` (matrix case 10a, persona "Noor Testwell").
- edited: `scripts/import-fixtures.test.mjs`, `scripts/parser-fixtures.test.cjs` — salutation not the headline / name.
**Notes / risks / follow-up:** the letter still imports as a CV with contact only (correct contact, letter text in
"We couldn't place this"). Saying "this looks like a cover letter → /cover-letter" is a product call (mapping_empty
variant), not done.
**Suggested commit:** fix(import): never take a letter's salutation as the headline (D8)

## [2026-10-31 22:30] Import: the confirm toast is no longer wiped on the first import of a session (session 5 D6)

**Goal:** Minor defect D6 (IMPORT_MONITORING.md §8.3): on the first import of a browser session the "Imported N
sections — review the steps below…" toast was replaced within ~300 ms by the "<Section> section done ✓" toasts the
import itself triggered (same `success` tone, replace-not-stack); the user saw only "Languages section done ✓".
**Files:**
- edited: `components/builder/BuilderShell.tsx` — `handleImportConfirm` stamps `importConfirmedAtRef` before the store
  write; the section-done effect, within 2 s of that stamp, still sends `cv_section_completed` and sets the
  sessionStorage marks but does not push the toast.
- edited: `scripts/import-smoke.mjs` — fresh-context check: after confirming text-cv.pdf, the confirm toast is visible
  1.5 s later and no "section done ✓" toast is.
**Notes / risks / follow-up:** sections completed by an import never get their own celebration toast in that session
(their marks are set), which is the intent — the import toast already says what landed.
**Suggested commit:** fix(builder): keep the import confirmation toast on the first import (D6)

## [2026-10-31 22:20] Import: a new pick clears the previous failure message (session 5 D5)

**Goal:** Minor defect D5 (IMPORT_MONITORING.md §8.3): after a failed import the red bar stayed on screen behind the
next file's review and after Cancel; only "Dismiss" cleared it.
**Files:**
- edited: `components/builder/BuilderShell.tsx` — `handleImport` calls `setErrorMsg(null)` first thing in the picker
  callback.
- edited: `scripts/import-smoke.mjs` — new fresh-context check: `not-a-cv.pdf` (mapping_empty, no Dismiss), then
  `text-cv.pdf`; the bar must be hidden with the review open and after Cancel. `pickInPlace()` helper.
**Suggested commit:** fix(builder): clear the previous import error when a new file is picked (D5)

## [2026-10-31 22:10] Import review: the button counts sections like the toast does (session 5 D12)

**Goal:** Minor defect D12 (IMPORT_MONITORING.md §8.3): MappingReview's button counted every role and degree as a
section ("Import (12 sections)") while the confirm toast and the `sections_filled` param said 6.
**Files:**
- edited: `components/import/MappingReview.tsx` — `sectionCount = countSectionsFilled(edited)` (the toast's and the
  analytics param's own function), so the three can no longer drift.
- edited: `scripts/import-smoke.mjs` — every import case asserts the button's number equals the push's
  `sections_filled`.
**Suggested commit:** fix(import): review button counts sections the way the toast does (D12)

## [2026-10-31 22:00] Import: Arabic PDFs keep the name, in base letters (session 5 D4, backlog E8.3)

**Goal:** Major defect D4 (IMPORT_MONITORING.md §8.3) and the Arabic round-trip loss
(ARABIC_PRODUCTION_2026-10-31.md §4/§6.3). pdf.js returns Arabic as presentation forms (U+FB50–U+FEFF), which the
name test did not count as letters: the real Arabic name was skipped and the first line holding a harakat mark was
taken instead — a bullet, giving First name "•" and Last name a sentence; every Arabic value was stored as glyph codes.
Re-importing a CV exported from our own Classic template lost first and last name.
**Files:**
- edited: `lib/importers/pdfAdapter.ts` — `reconstructLines` returns each line `.normalize("NFKC")` (also covers the
  /resume-checker client extraction, which uses the same function).
- edited: `lib/importers/textParser.ts` — `harvestContact`: the name loop skips bullet lines and lines with digits;
  an Arabic line directly under an Arabic name is the headline; the headline scan skips dated lines (a dated
  "Role — Company" line was being taken because of its em dash); `arabicLooksVisualOrder()` detects mirrored Arabic
  (Chrome-printed PDFs: words starting with ة/ى) and then never adopts an Arabic line as the name, so NFKC does not
  turn `arabic-only.pdf` into a mirrored name "اددح ىليل".
- created: `__fixtures__/import/s5-arabic-majority.pdf` (matrix case 3, persona "Noor Testwell") and
  `__fixtures__/import/arabic-export-classic.pdf` (`_cowork/session5/arabic/A-classic.pdf`, a builder Classic export,
  synthetic persona "Reem Al Hashimi", example.com).
- edited: `scripts/import-fixtures.test.mjs` — Arabic name, headline, role/company, and no presentation forms stored
  for both; arabic-only.pdf must not get a mirrored Arabic name.
- edited: `scripts/parser-fixtures.test.cjs` — Arabic name after a bullet line, Latin name with an Arabic
  transliteration line, mirrored Arabic, dated headline candidate.
- edited: `scripts/import-smoke.mjs` — the four session-5 fixtures are import cases (3 and 3 experience cards for the
  two English ones).
- edited: `docs/import-errors.md`, `docs/arabic-pdf.md` — importer NFKC noted.
**Notes / risks / follow-up:** visual-order repair (reversing mirrored RTL runs) and the word loss in long Arabic lines
(react-pdf splits them across `TJ` operators, E8.1) are not addressed; the Arabic bullet in 02-mixed-lang.pdf is now
base letters but still in scrambled word order. NFKC also unfolds Latin ligatures, full-width forms and "…" → "...".
**Suggested commit:** fix(import): NFKC Arabic PDF text and keep bullets out of the name (D4)

## [2026-10-31 21:40] Import: "Degree, School (2018 - 2020)" gives the degree and the school (session 5 D3)

**Goal:** Major defect D3 (IMPORT_MONITORING.md §8.3): every education line of the form "Degree, School (dates)" came
back as Degree = "Degree, School (" and School = ")" — removing the dates left "( - )", whose " - " was split as a
header separator, and the comma was never split. It printed "Heriot-Watt University Dubai ( | )" on the CV.
**Files:**
- edited: `lib/importers/textParser.ts` — `stripHeaderDates()` also removes brackets left empty by the date strip
  (`EMPTY_BRACKETS_RE`: "( - )", "( – )", "[ to ]", "()"); experience and education headers drop parts with no letter
  or digit (`hasWordChar`, now any script via `\p{L}\p{N}` — the earlier Latin/Arabic-block range dropped every part of
  our own Arabic PDF export, whose letters are presentation forms); `parseEducationBlock` splits a degree part at the
  last comma whose right side names an institution (`splitDegreeSchool`, University/College/Institute/School/Academy/
  Polytechnic/Conservatoire).
- edited: `scripts/parser-fixtures.test.cjs` — three degree lines (round and square brackets, a faculty before the
  university) and an experience line with "(Jan 2020 – Present)".
- edited: `scripts/import-fixtures.test.mjs` — text-cv.pdf and s5-header-table.docx degree/school values.
**Notes / risks / follow-up:** "School, Degree" order and degree lines with no institution keyword after the comma
are left as one degree string (reviewable), as before.
**Suggested commit:** fix(import): split "Degree, School (dates)" and drop empty date brackets (D3)

## [2026-10-31 21:20] Import: wrapped PDF bullets come back whole (session 5 D2)

**Goal:** Major defect D2 (IMPORT_MONITORING.md §8.3): a marked bullet that wraps onto a second PDF line was cut in
two — the tail became the role's Company ("supervisors.") or a separate bullet ("calendar in the CAFM system.").
**Files:**
- edited: `lib/importers/textParser.ts` — `parseExperienceBlock` keeps `bulletOpen` while the last line was a marked
  bullet without closing punctuation; `isBulletContinuation()` appends the next line to it when it starts lower case,
  starts with a non-date number, or starts upper case and ends a sentence without any sign of a new role (dates, a
  header separator, a job title). A short capitalised line with no full stop ("Procurement Officer", "Acme LLC")
  still starts the next role, because bullets without full stops are common.
- edited: `scripts/parser-fixtures.test.cjs` — wrapped two- and three-line bullets, and a guard CV whose bullets have
  no full stops followed by a title-only role and a company-first role.
- edited: `scripts/import-fixtures.test.mjs` — s5-long-wrapped.pdf: bullet 1 ends "…9 supervisors.", the first four
  bullets of every role are whole sentences.
**Notes / risks / follow-up:** only MARKED bullets are joined. mammoth drops list markers, so DOCX is unaffected; an
unmarked PDF paragraph (s5-long-wrapped.pdf's "Detailed … narrative" blocks) still arrives as one bullet per line.
**Suggested commit:** fix(import): join a wrapped PDF bullet with its continuation line (D2)

## [2026-10-31 21:00] Import: a role no longer splits into two cards when its dates sit under the title (session 5 D1, backlog E2)

**Goal:** Major defect from the session-5 production import matrix (docs/ai-mission/IMPORT_MONITORING.md §8.3 D1).
Every role whose dates were on the line below the title became two experience cards: card 1 title + company with no
dates or bullets, card 2 with Role = the city and (in DOCX, where mammoth drops list markers) Company = the first
bullet. The repo's own fixtures showed it (text-cv.pdf 2 roles → 4, two-column-table.docx 2 → 4) but the tests only
asserted "≥ 2".
**Files:**
- edited: `lib/importers/textParser.ts` — `mergeDatedTail()`: in `parseExperienceBlock`, a line with inline dates
  that would start a new entry is folded into the current one when that entry has a title/company but no dates and
  no bullets yet. Dates go onto the role, a place (`looksLikeLocation`) fills `location`, other names fill an empty
  `company`. It declines (old behaviour: new entry) when the line carries a job title, a sentence, or more names than
  there are empty fields. `stripHeaderDates()` factors out the date-stripping step shared with `startEntryFromLine`.
- edited: `scripts/parser-fixtures.test.cjs` — three inline cases: "Title" / "Company · City · dates",
  "Title - Company" / "City | dates" with unmarked bullets, and a guard that a dateless role followed by a dated
  role line stays two roles.
- edited: `scripts/import-fixtures.test.mjs` — exact role counts and fields for text-cv.pdf, two-column-table.docx,
  rtl-mixed.docx; new fixtures below.
- created: `__fixtures__/import/s5-long-wrapped.pdf`, `__fixtures__/import/s5-header-table.docx` — copies of the
  session-5 matrix cases 1 and 4 (`_cowork/session5/import/fixtures/01-long-6p.pdf`, `04-header-name-table.docx`;
  synthetic persona "Noor Testwell", example.com).
- edited: `scripts/import-smoke.mjs` — the review must show exactly 2 experience cards for text-cv.pdf and
  two-column-table.docx.
- edited: `docs/import-errors.md` — "Not fixed here" role-segmentation item marked fixed.
**Notes / risks / follow-up:** LinkedIn-style "Company" / "Role" / "dates · City" also merges now (it split before);
its role/company order is still as parsed. rtl-mixed.docx keeps a third card for its Arabic role line.
**Suggested commit:** fix(import): merge a dated line under a role title into that role (D1)

## [2026-10-31 20:05] Import after typing no longer gets overwritten by the stale form (production QA P1, backlog E10)

**Goal:** Major defect from the production QA (docs/ai-mission/QA_PRODUCTION_2026-10-31.md, P1). A visitor who typed
on the Personal step and then imported a CV saw the import in the preview, but the form kept the typed values; the
next keystroke wrote the stale first name, last name, email, phone and headline back over the import, and it
survived a reload. Root cause: the step re-synced the form from the store only while the form was untouched
(`if (!isDirty) reset(personal)`), the half of audit A-W1-014 that the photo fix did not cover.
**Files:**
- edited: `components/builder/steps/PersonalStep.tsx`, `components/builder/steps/UAEEssentialsStep.tsx` — the
  store → form effect now compares the store's owned fields with what the form last wrote (`lastSerializedRef`).
  A difference means the change came from outside the form (import, storage hydration, reset): the pending
  debounced write is dropped (not flushed) and the form is `reset()` to the store. The form's own commit records
  the merged value it writes, so typing never triggers a reset and there is no loop. `isDirty` is no longer read.
- edited: `scripts/import-smoke.mjs` — new check: fresh context, type "Placeholder" in First name, import
  `text-cv.pdf` (Replace), assert the First name field shows "Layla", type one character in Phone, then read
  `makemycv:data` from localStorage and assert first/last name, email and the phone (+ the keystroke) are the
  imported ones. Negative control: the same check against production fails exactly as the QA reported
  (`firstName: "Placeholder"`, `email: ""`). The E9 consent check now runs in its own fresh context at
  1366×768 and 1440×900 (the QA found 1366×768 also covered) and asserts the banner comes back after Cancel.
**Notes / risks / follow-up:** a keystroke made in the ~250 ms before an import lands is discarded with the rest of
the form state; the import is the newer intent. Summary, Experience, Education, Skills, Languages, Certifications
and Projects still use `if (!isDirty) reset(...)`; today that is safe because the file import lives only on the
Personal step and the report import runs on arrival, so none of them is mounted with typed edits when the store is
replaced. Apply the same pattern if an import (or any other outside write) is ever offered on those steps. To
exercise the banner in `smoke:import`, build with `NEXT_PUBLIC_GTM_ID=GTM-SMOKE01`.
**Suggested commit:** fix(builder): re-sync Personal and UAE steps when an import changes the store (P1)

## [2026-10-31 19:25] Checker dropzone: says what it accepts and what happens to the file; builder import errors (backlog E1)

**Goal:** the /resume-checker dropzone said "max 5MB · no sign-up" while the builder import (same pdf.js / mammoth
extraction) accepts 15 MB, did not say a scanned PDF will not work, and showed its own generic messages for
failures the builder already names precisely (password-protected, damaged, old .doc, blocked PDF reader, timeout).
**Files:**
- edited: `components/resume-checker/UploadDropzone.tsx` —
  - copy: "PDF or DOCX · up to 15 MB · text-based, not a scanned image", then "Processed in your browser — the file
    never leaves your device. Only the extracted text is sent, and it is deleted after 24 hours." (matches the
    page's "deleted after 24 hours" line and its "What happens to your file" paragraph). The number comes from
    `MAX_IMPORT_BYTES`.
  - validation: `gateImportFile()` (extension, empty, size) with the builder's copy; the MIME cross-check stays.
  - extraction failures: `toImportParseError(err).message` for every typed reason; `parse_exception` keeps the
    checker's own sentence because the builder copy points at the builder form.
  - too little text: `MIN_TEXT_LENGTH` and `IMPORT_ERROR_COPY.no_text_layer` / `empty_text`.
**Notes / risks / follow-up:** the size ceiling rises from 5 MB to 15 MB for the checker. Only the extracted text is
posted, and the parse route still caps that text, so the server-side cost is unchanged. `.docm` now counts as Word
(same as the builder).
**Suggested commit:** fix(checker): dropzone states accepted files and data handling, builder import errors (E1)

## [2026-10-31 19:10] LinkedIn message: 90-word ceiling enforced server-side (backlog E5)

**Goal:** the 60–90-word LinkedIn message came back at 101 words in the staging e2e and 102 on production. A
message over the brief is one the user has to trim by hand before sending, so the route now guarantees the
ceiling and says when it had to cut.
**Files:**
- edited: `lib/linkedinMessage/prompt.ts` — the message FORMAT line states 90 words as a hard ceiling ("count the
  words before you answer, and drop a sentence rather than go over"); the ACCEPT comment explains that a modest
  overshoot (≤ 140 words) is now trimmed rather than shown as-is.
- created: `lib/linkedinMessage/length.ts` — `splitSentences()` scans for boundaries (terminal punctuation followed
  by whitespace whose next word is not lower-case), so "2.5", "AED 1.2M" and "e.g. the" never split;
  `trimToWordLimit()` drops whole sentences, keeps the closing sentence (the next step the prompt asks for)
  whenever it fits, keeps paragraph breaks, and only cuts inside a sentence when the first sentence alone is over
  the limit.
- created: `lib/linkedinMessage/length.test.ts` — 12 tests: decimals, currency, abbreviations, the 102-word
  production shape, paragraph breaks, placeholders, the single-long-sentence fallback.
- edited: `lib/linkedinMessage/prompt.test.ts` — asserts the hard-ceiling wording.
- edited: `app/api/linkedin-message/route.ts` — after a successful parse, a `message` variant runs through
  `trimToWordLimit(text, 90)`; the JSON now carries `outcome: "ok" | "trimmed"`. No second model call (it would
  double latency and spend for one spend unit).
- edited: `hooks/useLinkedinMessage.ts` — the result carries `outcome`.
- edited: `components/linkedin/LinkedinMessagePanel.tsx` — when trimmed, the counter line adds "shortened to 90
  words by dropping whole sentences; read it through before sending"; `linkedin_message_requested` sends
  `outcome: "trimmed"` (same `outcome` key, so `PARAM_KEYS` and the GTM DLV are unchanged — a new enum value only).
**Notes / risks / follow-up:** the connection note (≤ 200 characters) is unchanged. A trim can leave a message
under 60 words when the sentences are long; the counter shows it. If GA4 reports a high `trimmed` share, tighten
the prompt further rather than the trimmer.
**Suggested commit:** fix(linkedin): enforce the 90-word ceiling at a sentence boundary (E5)

## [2026-10-31 18:20] Skills box: Enter adds the typed skill; suggestions only when highlighted (backlog E7)

**Goal:** pressing Enter in the Skills search added the FIRST search result instead of the typed term (QA D4) —
"Fleet management" became whichever bank entry ranked first, a silent substitution of a competency claim on a
document the user submits to an employer. Suggestions are options, never corrections (CLAUDE.md truthfulness rules).
**Files:**
- created: `lib/skills/enterKey.ts` — the pure rule: `resolveEnter(query, results, highlighted)` returns the typed
  text (trimmed) unless a suggestion index is highlighted; `moveHighlight()` clamps ArrowDown/ArrowUp over the
  pickable rows (-1 = "as written", no wrap); `pickableResults()` drops `alreadyHave` notes.
- created: `lib/skills/enterKey.test.ts` — 10 tests incl. the reported bug, trimming, the alreadyHave skip and
  stale highlights.
- edited: `components/builder/steps/SkillsStep.tsx` — `highlighted` state reset on every keystroke; ArrowDown /
  ArrowUp move it; Enter goes through `resolveEnter` (a highlighted suggestion still passes the licence guard and
  `addSkill`'s duplicate check exactly as a click would); the input carries `aria-controls` (only while the listbox
  is rendered) and `aria-activedescendant`; option rows get ids, `aria-selected` and a visible highlight; the
  "Add … as written" row shows an "Enter ↵" hint (or "↑ for as written" when a row is highlighted).
- edited: `scripts/builder-smoke.mjs` — after typing "Fleet management" + Enter it asserts the chip `Remove Fleet
  management` exists (typed text, not a substitute), then types "excel", ArrowDown, Enter and asserts the
  highlighted option (aria-selected=true) is the chip that was added.
**Notes / risks / follow-up:** The Add button and the "as written" row were already typed-text paths; only the Enter
key changed. Dedupe is unchanged (`addSkill` → "X is already on your list"). No `role="combobox"` was added — the
textbox + listbox pairing with `aria-activedescendant` is valid ARIA and keeps the axe surface in `smoke:builder`
unchanged.
**Suggested commit:** fix(skills): Enter adds the typed skill, suggestions only via arrow keys (E7)

## [2026-10-31 18:05] Consent banner no longer covers modal dialogs (backlog E9)

**Goal:** on production at 1440×900 the cookie-consent banner (fixed bottom, `z-index: 1000`) sat on top of the
MappingReview dialog's "Import (N sections)" button until the visitor answered it, so a first-time visitor on a
short viewport could not finish an import (found by the production `smoke:import` run, session 4). Every modal in
the app sits between z 60 and 200, so the same overlap applies to the export gate, the template preview, the JD
Match dialog, the mobile preview overlay and the tip jar.
**Files:**
- edited: `app/globals.css` — one rule: `body:has([role="dialog"][aria-modal="true"]) [role="region"][aria-label="Cookie settings"] { display: none }`.
  The banner is a non-modal region that nothing waits on, so while a modal dialog is open it yields and comes back
  when the dialog closes. Chosen over six z-index bumps, and over editing `components/consent/ConsentBanner.tsx`,
  which is a byte-identical copy of the site's file (CLAUDE.md: edit both) — the site has no modal dialogs, so the
  shared file did not need to change.
- edited: `scripts/import-smoke.mjs` — `checkConsentOverlap()`: in the first review that opens (the context has no
  `mmcv_consent` cookie, viewport 1440×900) it asks `document.elementFromPoint` what sits at the Import button's
  centre and fails unless it is the button; reports whether the banner was up before the dialog opened. GTM /
  GA requests are aborted so a build with `NEXT_PUBLIC_GTM_ID` stays offline. Without a GTM id the banner does not
  mount at all (`app/layout.tsx`), so the run prints an INFO line saying the overlap was not exercised — build with
  `NEXT_PUBLIC_GTM_ID=GTM-SMOKE01` to exercise it.
**Notes / risks / follow-up:** `:has()` is supported by every browser the app targets (Chrome 105+, Safari 15.4+,
Firefox 121+); in an older browser the rule is ignored and behaviour is as before, never worse. A dialog that
omits `aria-modal="true"` (none today — `ScoreChip`'s popover and `AIResultsModal` are not modal regions in that
sense) would not trigger the rule; add the attribute rather than a z-index when one appears.
**Suggested commit:** fix(consent): hide the cookie banner while a modal dialog is open (E9) + import-smoke hit test

## [2026-10-31 17:10] smoke:checker: allow the pdf.js worker HEAD probe in the privacy assertion

**Goal:** `npm run smoke:checker` has been red since `45ade82` (this morning's import commit): the new
`resolveWorkerSrc` HEAD-probes `/pdf.worker.min.mjs` once per page, and the smoke counted every same-origin
non-GET request as a payload leaving the browser, so it reported
`["/pdf.worker.min.mjs","/api/resume-checker/parse"]`. Found while running the gates for the performance review.
**Files:**
- edited: `scripts/checker-smoke.mjs` — the request recorder ignores `HEAD /pdf.worker.min.mjs` (no body, nothing
  of the CV travels with it); every other non-GET request is still counted and the body-key check is unchanged.
**Notes / risks / follow-up:** The assertion still fails on any additional POST/PUT or on a changed parse body.
**Suggested commit:** test(checker-smoke): ignore the body-less pdf.js worker HEAD probe

## [2026-10-31 16:30] Reliability: bounded wait on every Claude call (504 + sentence instead of a dead spinner)

**Goal:** Performance/reliability review (session 4, priority 9). None of the six Anthropic `fetch()` calls
(`ai-improve`, `jd-match`, `jd-match/rewrite-bullet`, `cover-letter`, `linkedin-message`,
`lib/resumeChecker/parse.ts`) passed a `signal`, and none of the client hooks has a timeout either, so a stalled
upstream held the spinner until the platform killed the function — 60 s on the parse route (`maxDuration`), the
platform default (minutes) elsewhere — and the user then saw "Something went wrong" from a body-less 504.
**Files:**
- edited: `lib/server/anthropic.ts` — `ANTHROPIC_TIMEOUT_MS` (25 s, small prompts ≤ 2048 tokens; observed latency is
  single-digit seconds), `ANTHROPIC_PARSE_TIMEOUT_MS` (45 s; the route's maxDuration is 60 and scoring + KV write
  follow), `anthropicSignal()` (`AbortSignal.timeout`), `isTimeoutError()` (TimeoutError / AbortError by name),
  `UPSTREAM_TIMEOUT_BODY` + `UPSTREAM_TIMEOUT_STATUS` (504; `error` is the field every AI hook renders).
- edited: the five `app/api/**/route.ts` above — `signal: anthropicSignal()` on the fetch; a timeout returns the 504
  immediately and is NOT retried (the 2-attempt loops would otherwise double a 25 s wait behind the same spinner).
- edited: `lib/resumeChecker/parse.ts` — 45 s signal; `ParseError` gains `{ kind: "claude-timeout" }`;
  `app/api/resume-checker/parse/route.ts` maps it to the 504 body (with `requestId`).
- edited: `lib/server/anthropic.test.ts` — a local `http.createServer` that never answers: fetch with the signal
  rejects as a timeout at the cap (120 ms cap → rejected in 160 ms); `isTimeoutError` ignores ordinary failures.
**Notes / risks / follow-up:** Before: unbounded (platform-killed). After: ≤ 25 s / ≤ 45 s, then a sentence and a
retry. The hooks (`useAIImprove`, `useJdMatch`, `useCoverLetter`, `useLinkedinMessage`, `useBulletRewrite`) and
`UploadDropzone` already render `data.error` for non-429 failures, so no client change was needed. The client
still has no timeout of its own — if the function itself is unreachable the browser waits for the platform's
answer; left as is (one more layer for a case the 504 now covers). Measured figures and the deferred list are in
`docs/performance-2026-10-31.md`.
**Suggested commit:** fix(api): bound every Anthropic call with AbortSignal.timeout, answer 504 with a message

## [2026-10-31 16:20] Reliability: side-record localStorage writes cannot throw out of a store action

**Goal:** Same review. `setIsPro`, `setHasUsedFreeDownload`, `setParseSignals` and `captureScoreBaseline` in
`lib/store/cvStore.ts` wrote with a bare `localStorage.setItem` BEFORE their `set()`. A `QuotaExceededError` or a
private-mode refusal threw out of the action, so a checker import (which calls the last two) could crash half-way
as a React event-handler error instead of degrading to the TopBar's "could not save" chip. The CV itself was never
at risk — `saveCvToStorage` already returns `false` and flips `saveError` — but a crash mid-import reads as a lost
import.
**Files:**
- edited: `lib/store/cvStore.ts` — exported `writeStorage(key, value): boolean` (try/catch, console.warn, never
  throws); the four actions use it. Photo note: `resizeAndCropToSquare` already caps a 5 MB upload at 200×200 JPEG
  q0.85 (≈ 10–15 KB base64), so the photo cannot fill the 5 MB origin quota on its own — no compression change.
- edited: `lib/store/scoreBaseline.test.ts` — `writeStorage` returns false (not throws) on a refused write, stores
  on success, no-op without `window`.
**Notes / risks / follow-up:** Behaviour on the happy path is identical. `setJdTarget` already had its own
try/catch and is untouched.
**Suggested commit:** fix(store): never throw out of a store action on a refused localStorage write

## [2026-10-31 16:00] Perf harness: scripts/perf-measure.mjs

**Goal:** Reproducible numbers for the performance review — nothing in the repo measured load, typing, preview,
export or import time.
**Files:**
- created: `scripts/perf-measure.mjs` — Playwright + installed Chrome against a production build: `/builder` cold
  load (TTFB, FCP, LCP, hydration = React props on the first input, JS transferred/decoded, first Continue),
  per-keystroke React work (capture→bubble on `input`) and input→paint for 50 characters in First name and Summary,
  input → first `.cv-print` mutation (preview), Download click → PDF blob (`URL.createObjectURL` hook; dense persona
  = classic profile with experience tripled, from the `smoke:pdf` build), import of `text-cv.pdf` /
  `header-contact.docx` / a 25 MB PDF, checker file → `POST /parse` sent (route answered locally), and Pixel 7 +
  4× CPU for cold load and typing. Medians over `RUNS` (default 3); JSON in `.perf-results/`.
- edited: `.gitignore` — `/.perf-results`.
**Notes / risks / follow-up:** Not a `test:*` script (needs a server + Chrome, and it reports numbers rather than
pass/fail). Usage in the file header. Event Timing API was not used for typing because Chrome clamps
`durationThreshold` to 16 ms, which hides exactly the keystrokes we care about.
**Suggested commit:** chore(perf): add scripts/perf-measure.mjs runtime measurement harness
## [2026-10-31 11:51] PDF fidelity session 4: Classic, Modern and Executive at density 5 — the last three mismatches

**Goal:** "What you see is what you download" for the three templates that were still `mismatch` in the
preview-vs-PDF harness (classic-dense 15.6 %, modern-dense 18.5 %, executive-dense 16.3 % page-1 block
diff), by root cause rather than by nudging numbers. Each turned out to be a different defect: Classic ran
on the shared `BASE_STYLES` sheet instead of `classic.tsx` (sizes, header gap, bullet gutter, trailing
entry margins, line boxes); Modern's line-heights are absolute px (`leading-[calc(Xrem*var(--lh))]`) so a
fontScale-scaled ratio made every line 10 % too tall at density 5, and its columns were not the live
`2fr 1fr` grid; Executive inherited the page line box on every row and padded its main column with the
page's 27/24 instead of the live 28·m px. Evidence, per-line measurements and the full matrix are in
`docs/ai-mission/PDF_FIDELITY.md` (parent folder), section "Session 4 — mismatches".
**Files:**
- edited: `components/pdf/CVDocument.tsx` — `ClassicPDFLayout` transcribed from `classic.tsx` (own sheet in
  px through `pt()`, every line box explicit at the root's 1.45·lineScale, bullets on the
  `ExperienceEntry` gutter rule, no header `marginBottom` because CSS collapses it into the first section's
  margin); `EducationVariant.notesMarginTop?` (Classic's `mt-1`; default 0.75 pt unchanged elsewhere).
  `ModernPDFLayout`: `absLine(boxPx, fontPx)` divides each ratio by fontScale, the main column and aside
  take the widths the live grid resolves to (`A4_WIDTH_PT`), and sections are flat children of their column
  with the gap on the heading — react-pdf honours `minPresenceAhead` only when the element has a previous
  sibling on the page, so the Certifications heading had been orphaned at the foot of page 1.
  `ExecutivePDFLayout`: `LH_NORMAL` on role / date / company / education rows and sidebar labels, the
  heading's 1.65 box, Summary at the live 11 px × 1.6, main column pulled up 6·m / out 3·m to the live
  padding, live sidebar pitches (contact 4 px, personal 4 px with a bold label, skills / languages 2 px,
  certifications 6 px with a 9 px issuer) without trailing margins, 88 px photo, Projects transcribed.
- edited: `scripts/pdf-fidelity-baseline.json` — the nine Classic / Modern / Executive cells lowered to the
  session-4 run (0.55 / 0.63 / 1.48, 1.03 / 0.65 / 1.07, 7.40 / 2.05 / 5.71); pages, parity and order
  entries unchanged.
- edited: `../docs/ai-mission/PDF_FIDELITY.md` — "Session 4 — mismatches": root causes, before → after per
  cell, the modern-dense extraction-order investigation, the full 42-cell matrix, gates, what remains.
**Notes / risks / follow-up:** Full matrix 31 ok / 11 check / **0 mismatch** (was 24 / 15 / 3); page
counts agree in 42 / 42; the 33 untouched cells are byte-identical to the previous baseline. modern-dense's
extraction order (aside before Certifications) stays as the baseline records it: the text layer is per
page and Certifications is on page 2 — every reordering option changes the visual; documented. Executive
dense's residual (one bullet that wraps in Chrome and fits in the PDF, run ending at the column edge) is
the rasteriser floor. Gates: tsc clean, lint 11 / 11, `npm test` 3 / 3, `smoke:pdf` 44 PDFs all checks
passed (overprint guard, Executive band on 2-page renders), `next build` clean, `fidelity:pdf --gate`
against the lowered baseline passed (42 cells, 31 ok / 11 check, no cell regressed; run
`_cowork/pdf-fidelity-2026-10-31-s4-gate/`). Remaining `check` cells (Corporate 13.6 %, Harvard
compact 12.5 %, Exec Split dense 11.1 %, ATS Clean 10.5 %, Banner, Chronicle) are the same line-box
transcription in layouts not touched here; kept out to limit merge conflicts with the Arabic work in the
text-primitives region of `CVDocument.tsx`. Branch `mission/pdf-fidelity-4`, not pushed.
**Suggested commit:** fix(pdf): transcribe Classic, Modern and Executive from their live templates (fidelity session 4)
## [2026-10-31 17:30] Arabic in the PDF export: shaper + single-run rule + Vazirmatn, preview face, persona suite, smoke, disclosure

**Goal:** Session-3 goal 4 left Arabic unprintable in the download (junk Latin glyphs, every Arabic word
lost from the text layer) while the preview rendered it. Make Arabic and mixed Arabic/English CVs export
correctly, or say exactly what must be restricted. Outcome: shipped with disclosure — see
`docs/arabic-pdf.md` (the library findings with file/line, the approach, the limits) and the "Session 4 —
Arabic" section of `../docs/ai-mission/PDF_FIDELITY.md`.
**Findings that shaped the design** (probes in `../_cowork/pdf-fidelity-s4-scratch/`, rasters in
`../_cowork/pdf-fidelity-2026-10-31-arabic/`): react-pdf 4.3.2 DOES bidi (bidi-js, per line) and DOES shape
(fontkit GSUB), but (1) a `fontFamily` stack is unusable — `reorderLine` pulls glyphs across runs by string
index and poisons pdfkit's subsets for the whole document; (2) it dedupes ligature glyphs by id per line, so
a second lam-alef on a line vanishes; (3) it charges no index to a glyph with no code points, so fonts that
build dots via `ccmp` (both Noto Arabic faces) drift and drop glyphs; (4) fontkit caches a glyph with the
code points of its first creation and pdfkit's subsetter creates composite components with none, so the
second document in a process (or the second download in a tab) corrupts. Pre-shaping to presentation forms
removes (2) and (3); one family per Arabic-bearing run removes (1); a glyph-cache warm-up removes (4).
**Files:**
- created: `lib/pdf/arabicText.ts` — `containsArabic`, `shapeArabic` (joining table → U+FB50–FDFF /
  U+FE70–FEFF, lam-alef composed, marks/tatweel/ZWNJ handled, Latin fi/fl/ffi/ffl → U+FB01–FB04),
  `toLogicalArabic` (NFKC). `lib/pdf/arabicText.test.ts` — 12 cases.
- created: `components/pdf/ArabicText.tsx` — `Text` / `Link` wrappers: Latin-only runs returned untouched;
  Arabic-bearing runs flattened to one string, shaped, set in the Arabic family with `letterSpacing: 0`.
- edited: `components/pdf/CVDocument.tsx` — imports `Text` / `Link` from the wrapper (only change).
- edited: `lib/pdf/fonts.ts` — `PDF_ARABIC_FAMILY` (Vazirmatn 400/700, italic mapped to upright),
  `pdfArabicFamily()`, `warmPdfFonts(arabic)`; `hooks/useDownloadCV.ts` awaits the warm-up (Arabic face only
  when the CV contains Arabic).
- created: `public/fonts/pdf/vazirmatn-400.ttf`, `vazirmatn-700.ttf` (static instances of google/fonts
  `ofl/vazirmatn/Vazirmatn[wght].ttf`, Vazirmatn 33.003, source commit 14f86869 in rastikerdar/vazirmatn),
  `vazirmatn-OFL.txt` (SIL OFL 1.1).
- edited: `app/globals.css` — `'Vazirmatn CV'` @font-face ×2 (`unicode-range` Arabic blocks) placed first
  in the three `--cv-font-*` stacks so the preview uses the PDF's face for Arabic and nothing else.
- edited: `lib/data/preview-profiles.ts` — `ARABIC_PERSONA_IDS`, `PERSONA_IDS`, `getPersonaProfile()` with
  `arabic-only`, `arabic-first`, `arabic-name`, `arabic-dense` (6 roles × 7 bullets, paginates everywhere);
  `app/preview/[templateId]/page.tsx` accepts them; `scripts/pdf-fidelity-render.tsx` + `pdf-fidelity.mjs`
  take `--persona=<any of the five>`.
- created: `scripts/arabic-smoke.tsx` + `scripts/arabic-smoke-check.mjs`, `npm run smoke:arabic` — 56 PDFs,
  every persona Arabic word found in the pdf.js text layer after NFKC, no U+FFFD / junk, dense ≥ 2 pages
  with Arabic on page 2, page rasters in `.arabic-smoke/`. `scripts/pdf-smoke.tsx` warms fonts too.
- edited: `components/builder/steps/ReviewStep.tsx` — a note under the download buttons when the CV
  contains Arabic (presentation forms in the text layer; mixed lines print in one face; .docx unchanged).
- edited: `eslint.config.mjs` (ignore the new transient dirs), `.gitignore`, `CLAUDE.md` (Fonts and print +
  checks), `docs/arabic-pdf.md` (new).
**Notes / risks / follow-up:** Latin-only output is byte-identical (wrapper short-circuits; the Arabic face is
not even fetched) — `npm run fidelity:pdf` gate result is in PDF_FIDELITY.md. Limits disclosed: text layer
holds presentation forms (ATS keyword match on Arabic may fail unless it normalises); inside an Arabic-bearing
line a nested bold / link / Inter-Latin is flattened into the one Vazirmatn run; the PDF resolves paragraph
direction from the first strong character while the live templates use an LTR base, so an Arabic-FIRST line
that also holds Latin orders its segments differently in the preview (`unicode-bidi: plaintext` on
`.cv-print` + an alignment decision is the template-side follow-up, an owner call); Urdu ہ forms are not
reliable. Never use a `fontFamily` array with react-pdf; never import react-pdf's `Text` into a layout.
Gates: tsc clean, lint 11/11, `npm test` green, build green, `smoke:pdf` green, `smoke:arabic` 56/56.
**Suggested commit:** feat(pdf): print Arabic — presentation-form shaper, single-run Text, Vazirmatn face

---

## [2026-10-31 13:40] CV import: failure taxonomy, pre-parse gate, encrypted/scan/.doc detection, header text, empty-mapping guard

**Goal:** GA4 (Oct 3–30) shows `cv_import` 296 / 234 users and `cv_import_failed` 41 / 19 users. Establish
what the two events mean, reproduce the failure modes with synthetic documents, and make every failure
path report one closed-set `error_reason` with a next step for the user. Findings and the before/after
matrix are in `docs/import-errors.md`.
**Files:**
- created: `lib/importers/importErrors.ts` — the closed `IMPORT_ERROR_REASONS` set (12 file-import reasons +
  4 report hand-off reasons), `IMPORT_FILE_TYPES` buckets, `MAX_IMPORT_BYTES` (15 MB), `PDF_TIMEOUT_MS`
  (45 s), `MAX_PDF_PAGES` (30), `ImportParseError` (moved here; `adapter.ts` re-exports it),
  `gateImportFile` (type → 0 bytes → size), `sniffContainer` (zip / OLE / %PDF), `classifyPdfError`
  (PasswordException → encrypted_pdf, InvalidPDF/FormatError → corrupt_pdf, "fake worker failed" →
  worker_load_failed), `classifyDocxError`, and `IMPORT_ERROR_COPY` (the user-facing sentence per reason).
- created: `lib/importers/docxParts.ts` — dependency-free zip walk + `DecompressionStream("deflate-raw")`
  that reads `word/header*.xml` / `word/footer*.xml`. mammoth reads `document.xml` only, and Word CV
  templates put the name and contact line in the header, so those imports arrived with no name or email.
  Headers are prepended; only footer lines that look like contact details are appended.
- edited: `lib/importers/pdfAdapter.ts` — `extractPdfText(data, { pdfjs, workerSrc, timeoutMs, maxPages })`
  takes an injected pdf.js module (the Node suite passes the legacy build); `resolveWorkerSrc` HEAD-probes
  the self-hosted worker ONCE per page and picks the CDN copy only if it is unreachable. The old
  catch-and-retry-via-CDN could never succeed: after the first worker failure pdf.js sets
  `#isWorkerDisabled` and memoises the rejected fake-worker import (`shadow(this, "_setupFakeWorkerGlobal")`),
  so the retry hit the same cached rejection. Deadline wrapper destroys the loading task on timeout;
  `parsePdfBytes` shared by browser + Node. Error objects are no longer logged (FormatError quotes bytes).
- edited: `lib/importers/docxAdapter.ts` — `extractDocxText(buffer, mammoth)` with byte sniff (OLE2 → the
  "older .doc, Save As .docx" message as `unsupported_type`; not a zip → `corrupt_docx`), header/footer
  pass, `parseDocxBytes` shared by browser + Node.
- edited: `lib/importers/adapter.ts` — `ImportFailureKind = ImportErrorReason`; re-exports `ImportParseError`.
- edited: `lib/importers/fieldMapper.ts` — `hasUsableContent(partial)`: a name alone is not usable (the parser
  lifts the first line of ANY document as a name, so a mis-picked meeting note opened the review as
  "1 section"); email/phone/summary/LinkedIn or any list section counts.
- edited: `components/builder/BuilderShell.tsx` — `handleImport`: `importFileType()` bucket (never the
  name) is the `file_type` param and the routing key; `gateImportFile` before any bytes are read; ONE
  `failImport(reason, message)` closure is the only place `cv_import_failed` is pushed; the empty-mapping
  guard reports `mapping_empty` with the checker hint instead of opening MappingReview in its disabled
  state; unknown throwables become `parse_exception` without their message. Error bar `<p>` now carries
  `data-testid="import-error"` (the smoke reads it).
- edited: `components/builder/ImportFromReportBanner.tsx` — reasons renamed to the closed set
  (`report_expired`, `report_fetch_failed`, `report_no_cv`, `report_network`; copy from `IMPORT_ERROR_COPY`).
- edited: `next.config.ts` — CSP gains `worker-src 'self' blob:`. Without it `worker-src` fell back to
  `script-src` (no `blob:`), and pdf.js loads a cross-origin worker through a blob: wrapper module, so the
  CDN fallback was refused by the browser as well.
- created: `__fixtures__/import/*` (12 files) + `scripts/make-import-fixtures.mjs` (`npm run
  fixtures:import`) — invented-person documents: Chrome-printed text PDF and Arabic-only PDF, hand-written
  Helvetica PDF, image-only "scan" (JPEG XObject, no text operators), RC4-40 encrypted PDF (user password
  `secret`), prose that is not a CV, DOCX with the contact line in the header, two-column table DOCX,
  EN+Arabic/Urdu bidi DOCX, OLE2 ".doc renamed .docx", 0-byte PDF, a 22-byte .jpg. The 25 MB PDF is built
  in a temp dir at test time, not committed.
- created: `scripts/import-fixtures.test.mjs` (`npm run test:import`, picked up by `npm test`) — real adapters
  from `.test-build/` over every fixture with pdf.js legacy + mammoth injected, plus timeout / worker /
  page-cap checks with stubbed modules. 51 assertions.
- created: `lib/importers/importErrors.test.ts`, `lib/importers/docxParts.test.ts` — node:test units.
- created: `scripts/import-smoke.mjs` (`npm run smoke:import`) — the fixtures through the real picker in
  Chrome against a running server; asserts the error bar text and exactly one `cv_import*` dataLayer push
  per pick, plus two worker scenarios (local worker 404 → CDN import; everything offline →
  `worker_load_failed`).
- created: `docs/import-errors.md` — event semantics and how to state the failure rate, the taxonomy with
  the copy, the pipeline order, the before/after matrix, what is not fixed.
- edited: `package.json` — scripts `test:import`, `smoke:import`, `fixtures:import`.
**Notes / risks / follow-up:**
- Event semantics: `cv_import` = a CONFIRMED review (never per attempt); `cv_import_failed` = a pick stopped
  before the review. A cancelled review fires nothing, so 41 / (296 + 41) = 12.2 % is a floor on the
  per-pick failure rate, and "19 of 234 users" are two independently counted sets (overlap unknown:
  7.5 %–8.1 % of users who tried saw a failure). Both events include `file_type: ats_report`.
- `error_reason` values changed shape (snake_case, 16 values) — GA4 explorations filtering on
  `corrupt-file` / `empty-text` / `report-expired` need updating; the GTM DLVs (`file_type`, `error_reason`)
  already exist, no container change needed.
- 15 MB gate is new behaviour: before, a 25 MB PDF imported fine on desktop Chrome. The limit is a
  judgement call (text CVs are under 2 MB; photo CVs 1–5 MB).
- Parser quality gaps surfaced but NOT fixed (reviewable in MappingReview, not failure events): a
  `Company · City · Dates` / `City | Dates` line under a role title becomes a second experience entry
  (text-cv.pdf 2 roles → 4 entries, rtl-mixed.docx 2 → 5); Arabic headings are not recognised (an Arabic
  CV with a Latin email line imports as "1 section"). Scans still need OCR, which is not offered.
- Gates: `npx tsc --noEmit` clean; `npm run lint` 11/11 warnings (unchanged); `npm test` all suites green
  (unit 479 incl. 20 new; parser 191; import 51); `npm run build` clean; against `next start -p 3500`:
  `smoke:builder` all passed, `smoke:import` 15/15 passed. The dev server on 3300 and the start on 3500
  were stopped afterwards.
- Not touched: `components/pdf/**`, `scripts/pdf-*` (another agent), `.env.local`, `UploadDropzone.tsx`
  (it shares the extraction functions and still shows its own generic messages — a follow-up could map
  `ImportParseError.kind` to the same copy).
**Suggested commit:** feat(import): closed error taxonomy, pre-parse gate, encrypted/scan/.doc detection, header text, empty-mapping guard

---

## [2026-10-31 12:30] Public checklist endpoint so the marketing site can catch checker-count drift (Mission 8)

**Goal:** www.makemycv.ae hard-codes "44 checks" and the per-category counts (its `WhatWeCheck`
section and "40+ UAE-tuned checks" copy) while this repo derives them from `lib/resumeChecker/checklist.ts`,
which `checklist.test.ts` pins to the score engine. Nothing connected the two repos, so an engine
change here would leave the site quoting a stale number. This adds the app half of a one-way
contract: a public JSON endpoint that the site's CI script compares its constants against.
**Files:**
- created: `lib/resumeChecker/checklistContract.ts` — `buildChecklistContract()` turns `CHECKLIST` into
  `{ version: 1, count, categories: [{ id, label, count, items: [{ id, label, signals, parserOnly }] }] }`;
  `count` per category = engine sub-signals (14 / 7 / 14 / 9 = 44), item `id` = the signal ids joined
  with `+`. `CHECKLIST_CONTRACT_VERSION` is bumped only when the shape changes incompatibly.
- created: `lib/resumeChecker/checklistContract.test.ts` — pins version 1, the fields the site script
  reads, count = `CHECKLIST_SIGNAL_COUNT` = sum of categories, category order/ids mirror `checklist.ts`,
  unique item ids / signals, JSON round-trip. Picked up by `npm run test:unit` automatically.
- created: `app/api/resume-checker/checklist/route.ts` — GET (and OPTIONS 204), no inputs, no secrets:
  `Cache-Control: public, max-age=3600, s-maxage=86400`, `Access-Control-Allow-Origin: *`. Returns the
  payload above. Verified locally: 200, headers as listed, 44 checks in 4 categories.
**Notes / risks / follow-up:** the site side (makemycv-site `lib/checkerChecklist.ts`,
`scripts/check-checklist-contract.mjs`, `npm run check:checklist`, non-blocking CI job) treats a non-200
from this URL as "skipped", so nothing breaks while this route is only on staging; once `stagingmmc`
is merged to `main` the job starts comparing for real. The site's rendered list stays static (SEO) —
this endpoint is a CI oracle, not a runtime dependency. Category labels are duplicated from
`CATEGORY_META` in `scoreEngine.ts` (not exported; engine left untouched) — if those names change,
change `CHECKLIST_CATEGORY_LABELS` too (the script matches on `id`, not label, so a label drift is
cosmetic). Gates: `npx tsc --noEmit` clean, `npm run lint` 11/11 warnings, `npm test` all suites green.
**Suggested commit:** feat(checker): public /api/resume-checker/checklist endpoint for the site's drift check

---
## [2026-10-31 15:40] PDF fidelity session 3: ATS Clean / Onyx / Sandstone / Professional transcribed, line-box rule, fidelity gate, Arabic + extraction checks

**Goal:** `docs/ai-mission/PDF_FIDELITY.md` goals 1–5 (parent folder): close the ATS Clean header offset
(rank 5 residual), the remaining Onyx / Sandstone mismatches, the one page-count disagreement
(Professional Photo at density 5), and measure Arabic script and ATS text extraction — with a regression
guard for each fix. Dual-render-path rule: live templates untouched; every change is on the PDF side.
**Files:**
- edited: `components/pdf/CVDocument.tsx` —
  - **Root cause found for the whole "cumulative drift" family:** a react-pdf `<Text>` with no
    `lineHeight` does not re-resolve from its own size — it inherits the page's RESOLVED box
    (8.6 × 1.45 = 12.47pt) whatever its size (probe: two 20pt lines 12.47pt apart). The live templates
    inherit `line-height: 1.5` from Tailwind's preflight (`html { line-height: 1.5 }`) on every run
    that sets none (headings, side labels, chips, entry rows). New `LH_NORMAL = 1.5` constant; every
    such run in the four layouts below now sets its line box explicitly.
  - `ATSCleanPDFLayout` rewritten from `ats-clean.tsx`: name 26px × 1.2, headline 13px, contact 10.5px
    and essentials 10px at the root 1.55 line, 2px rule 8/16px, headings 11px × 1.55 over a 1.5px rule
    (20px·sp above, 8px below), summary 1.6, roles through `ExperienceEntry` (12px gap, 16px list indent,
    no bullet gap), languages joined with ", " as live (was " · "), certificates 4px apart, projects
    10px apart. Dead `ats*` keys dropped from `BASE_STYLES` / `SECTION_GAP_KEYS`.
  - `OnyxPDFLayout` / `SandstonePDFLayout`: photo 108 / 110px with a 3px ring, headline 11px × 1.4,
    sidebar runs 10px (were 7.8pt — the About-me paragraph wrapped into more lines than the preview),
    live column gaps (4 / 3 / 4px; Sandstone details 6px, label 8.5px at 0.04em), Onyx detail labels and
    Sandstone contact/language runs in the live band colours, main column pulled to the live 30px·m
    padding (`marginTop −4.5·m`, `marginRight −1.5·m`), certificates "name | issuer | date" with the
    tail in grey, projects 11.5px / 14px indent / 10px gap, `LH_NORMAL` on headings, side labels, chips,
    role / education rows and project titles.
  - `ProfessionalPDFLayout` rewritten from `professional.tsx` (it reused the Classic sheet): the live
    40·m / 44·m px page padding (the layout pads the 3 / 9pt difference so lines wrap where the preview
    wraps), 28px name, 12.5px headline, 10.5px contact with slate-300 "•", chips at the root line,
    11px headings × 1.5 (18px·sp above, 10px below), summary 1.55, roles 12px × 1.35 with `space-y-1`
    inside and `space-y-3` between, bullets 11px × 1.5 with a 4px item gap, Languages | Certifications as
    a plain two-column row (the old `s.twoCol` added a second 18pt·sp section gap on top of the heading's
    own — the cause of the page-2 spill at density 5), bold language names, "| issuer | date" tails.
    `ProPdfHeading` removed (PdfHeading does it).
  - Primitives: `HeadingVariant.lineHeight?` (PdfHeading applies it); `BulletStyles.gap?` (the live
    `space-y-*` between items, as marginTop on every item after the first).
- edited: `scripts/pdf-ops-check.mjs` — check 5: no two text runs overprint (pdf.js text boxes on one page
  overlapping > ½ their height and > 1pt horizontally) — the guard for the inherited-line-box class of
  defect. 44 smoke PDFs pass.
- edited: `scripts/pdf-fidelity.mjs` — `--gate` (compares every cell with `scripts/pdf-fidelity-baseline.json`:
  PDF page count must not change, text parity not drop > 1 point, page-1 block diff not rise > 3 points,
  section order not regress; exit 1 otherwise), `--persona=bilingual`, and an extraction check per cell
  (heading order in the pdf.js text layer vs the preview DOM, email / phone surviving as one run) printed
  in the console line and a new matrix column.
- created: `scripts/pdf-fidelity-baseline.json` — the 42 accepted cells from this session's final run.
- edited: `package.json` — `fidelity:pdf` = `node scripts/pdf-fidelity.mjs --gate` (needs `next start` +
  Chrome; not a `test:*` script).
- edited: `scripts/pdf-fidelity-render.tsx`, `lib/data/preview-profiles.ts`,
  `app/preview/[templateId]/page.tsx` — `getBilingualPreviewProfile()` (SYNTHETIC Arabic + English
  overlay of each template's persona, labelled as such, email `bilingual.synthetic@email.ae`),
  `/preview/<id>?persona=bilingual`, `FIDELITY_PERSONA=bilingual` in the renderer with its own
  `manifest-bilingual.json`.
**Notes / risks / follow-up:**
- Fidelity (page-1 pixel / block, before → after, `_cowork/pdf-fidelity-2026-10-31-s3-baseline` →
  `-s3-final`): ats-clean 10.67/21.33 → 7.78/10.51, 9.43/19.51 → 7.93/7.19, 10.68/22.04 → 8.24/10.26;
  onyx 8.94/9.32 → 5.81/0.79, 8.52/9.82 → 3.75/0.55, 11.81/18.18 → 9.37/9.92; sandstone 7.09/5.57 →
  6.21/5.59, 7.06/7.65 → 4.14/0.66, 10.06/14.30 → 6.09/1.11; professional 10.82/20.04 → 4.36/2.29,
  8.90/13.44 → 5.62/1.82, 11.79/23.95 → 7.22/2.16; professional-photo 9.85/18.10 → 4.98/2.56,
  8.58/14.63 → 5.16/2.74, 11.19/23.40 → 6.71/0.81. Tally 14 ok / 17 check / 11 mismatch → 24 / 15 / 3;
  page counts agree in 42/42 (professional-photo dense was 1~/2). Text parity 100 % everywhere it was.
- **Arabic (goal 4): the PDF cannot print Arabic.** None of the six embedded faces has an Arabic glyph
  (fontkit: 0/14 code points in Inter / Bricolage / Instrument Serif), react-pdf has no fallback chain,
  and Helvetica cannot encode it either, so every Arabic run prints as garbage Latin glyphs and the text
  layer loses every Arabic word (32/32 in all 14 templates, 40–50 junk tokens instead; composites in
  `_cowork/pdf-fidelity-2026-10-31-bilingual/`). The live preview is fine (browser system-font
  fallback). Not fixed: it needs an Arabic face (Noto Sans Arabic / IBM Plex Sans Arabic, both SIL OFL
  1.1 — licence file must ship) registered as a second family plus script-aware run splitting, and a
  spike on react-pdf's Arabic shaping / bidi before it can be promised.
- Extraction (goal 5): section order and the email / phone lines survive in 41/42 cells. `modern-dense`
  is a real difference: the two-column Modern breaks across pages, so the text layer emits the aside
  (Education, Skills) before Certifications (page 2); the preview DOM has them after. Gulf Standard's
  "no heading: languages" is a label in its Personal Details table, not a section.
- Remaining mismatches (Classic / Modern / Executive at density 5) and most `check` cells are the same
  inherited-line-box drift in layouts not transcribed in this pass; `LH_NORMAL` is the fix shape.
- Weight 500 live runs (ATS Clean / Professional headline) print in the 400 cut — the PDF faces ship
  400 / 700 only.
**Suggested commit:** fix(pdf): transcribe ATS Clean, Onyx, Sandstone, Professional; explicit line boxes; fidelity gate

## [2026-10-31 11:10] PDF fidelity ranks 2–3: ATS Clean bullet pitch, Onyx/Sandstone band widths + names

**Goal:** the next two items of the ranked list in `docs/ai-mission/PDF_FIDELITY.md` (parent folder), each
a transcription gap between the live template and its PDF layout (dual-render-path rule, CLAUDE.md).
**Files:**
- edited: `components/pdf/CVDocument.tsx` —
  - `ATSCleanPDFLayout`: both `BulletList` call sites (roles, projects) now pass `atsBullets`
    (`text`/`dot` `pt(11)·fontScale`, `lineHeight 1.55·lineScale`, `#374151`; `item.marginBottom 0`) —
    the live `ats-clean.tsx` ~440–460 values; the Classic sheet gave 8.6 pt × 1.45 + 3 pt per bullet.
  - `OnyxPDFLayout`: `SIDEBAR_WIDTH = pt(220)` (165 pt, was 172) — live `onyx.tsx` 166 is 220px; the band's
    inner column is now 132 pt like the live one. Sidebar name `pt(21)·fontScale`, `lineHeight 1.15`,
    `letterSpacing` 0.02 em through `safeTracking` (was 14 pt / 1.2; live `onyx.tsx` 197).
  - `SandstonePDFLayout`: `SIDEBAR_WIDTH = pt(230)` (172.5 pt, was 180) — live `sandstone.tsx` 178 is
    230px; sidebar name `pt(20)·fontScale` (was 14; live `sandstone.tsx` 207 is 20px).
- edited: `scripts/pdf-ops-check.mjs` — `BANDS.onyx.width 172 → 165`, `BANDS.sandstone.width 180 → 172.5`
  (the ops check asserts the fixed band to ±1 pt on every page).
**Notes / risks / follow-up:** live templates untouched (the doc names the PDF side as the wrong one in
all three). `npm run smoke:pdf`: 42 PDFs, ALL CHECKS PASSED, band found on every Onyx/Sandstone page at the
new widths. Fidelity harness re-run against `next start -p 3400` (`--only=ats-clean,onyx,sandstone`,
output `_cowork/pdf-fidelity-2026-10-31-ranks2-3/`), page-1 pixel / block diff, before (PDF_FIDELITY.md
matrix) → after:
  - onyx: natural 10.70 / 12.18 → 8.94 / 9.32; compact 9.95 / 11.57 → 8.52 / 9.82; dense 13.57 / 22.55 →
    11.81 / 18.18 (the vertical blue stripe along the band edge is gone from the composites).
  - sandstone: natural 9.03 / 7.41 → 7.09 / 5.57; compact 8.55 / 8.91 → 7.06 / 7.65; dense 11.41 / 15.31 →
    10.06 / 14.30.
  - ats-clean: natural 10.44 / 17.14 → 10.67 / 21.33; compact 9.58 / 20.56 → 9.43 / 19.51; dense 10.80 /
    21.67 → 10.68 / 22.04 — NOT improved. The bullet pitch now matches the preview (verified on the
    composite: the two bullet blocks line up with themselves), but the PDF still sits lower from the
    header on (the SUMMARY rule is ~16 pt lower in the PDF than in the preview), so with the bullets no
    longer absorbing part of that offset the block metric moved sideways. The residual is the ATS Clean
    header/section transcription (name/headline/contact block and the `s.body` paragraph metrics), i.e.
    the doc's "cumulative drift" family (rank 5), not the bullet list; it needs its own pass. Text parity
    100 % and page counts agree in all 9 cells before and after.
**Suggested commit:** fix(pdf): ATS Clean bullet pitch; Onyx/Sandstone sidebar widths and names match live

## [2026-10-31 10:05] Checker page: itemised "What this checks" list + the file sentence (FEATURE_BACKLOG B2)

**Goal:** B2 — replace the four one-line category cards on `/resume-checker` with the full list of rules the
engine runs, and say in one verifiable sentence what happens to the file. Also the groundwork for
retiring the employer-ATS claims on www (PROPOSAL-checker-claims.md): a count that is derived from code.
**Files:**
- created: `lib/resumeChecker/checklist.ts` — `CHECKLIST` (4 groups, 33 lines covering 44 engine
  sub-signal ids: Content C1–C14, Sections S4/S5/S7–S11, ATS Essentials A1–A14, Design D1–D9), with the
  thresholds the engine uses and `parserOnly` on the five layout/spelling signals (C12, C13, A3, A4, A5)
  that only the checker can score; `CHECKLIST_SIGNAL_COUNT` (44) and `CHECKLIST_CATEGORY_COUNT` (4).
- created: `lib/resumeChecker/checklist.test.ts` — reads `lib/scoreEngine.ts` and asserts the listed ids
  equal the `sig("…")` ids in the engine (each once), that `parserOnly` matches the engine's `conditional`
  flag, and that ids sit under their category. A rule added or removed in the engine fails `test:unit`
  until the page list is updated, so the printed count cannot drift.
- edited: `app/resume-checker/page.tsx` — section renamed "What this checks"; sub-line "44 checks in 4
  categories — the same rubric for every CV, listed in full" (numbers from the constants, not typed);
  each category card now carries its count and an itemised `<ul>` (server-rendered, `parser` badge on
  the conditional lines); one "What happens to your file" paragraph: browser extracts the text, only the
  text is sent, an AI model (Anthropic) structures it, the rules score it, text + report stored 24 h so
  the link works, then expire, file never leaves the device, no account. Each clause checked against
  `UploadDropzone.tsx`, `lib/resumeChecker/parse.ts`, `storage.ts` (`TTL_SECONDS = 86400`, `rawText`
  stored server-side with the report) and `app/api/resume-checker/parse/route.ts`.
**Notes / risks / follow-up:** there was no "60+ checks" claim in this app (grep); the old sub-line "Four
categories, same rubric, every CV" was true and is kept in spirit. The www copy for the checker lives in
`makemycv-site` and still needs the same list/count if it states one. Verified on `next dev -p 3300`:
the list and the count are in the server HTML (no JS needed), axe clean on the page. Wording follows the
truthfulness rule — every line says what the check looks for in the document.
**Suggested commit:** feat(checker): itemised "What this checks" list pinned to the score engine

## [2026-10-31 09:20] Checker: "What the ATS sees" text-extraction preview (FEATURE_BACKLOG B3)

**Goal:** B3 from the mission backlog — the competitor research scored a visible "what the parser reads" view
as the top checker differentiator. The browser already extracts the text before upload (pdf.js / mammoth);
this shows that exact string to the user, with counts and notes about content that looks lost, before and
alongside the server report. No new data leaves the browser: the panel renders the same `rawText` the
dropzone was already posting, and the report-page copy travels in this tab's `sessionStorage` only.
**Files:**
- created: `lib/resumeChecker/extractionPreview.ts` — `analyseExtraction()` (chars/words/lines/pages +
  lost-content notes: empty extraction; < 120 words per page on a multi-page PDF; U+FFFD / private-use
  glyphs; letter-spaced headings; no email / no phone, with the Word header/footer cause named for DOCX —
  mammoth drops headers) and the versioned `makemycv:checkerPreview` sessionStorage carry-over (shape
  version 1, discards on mismatch or another report id). Copy describes the text, never the person.
- created: `lib/resumeChecker/extractionPreview.test.ts` — 7 node:test cases (picked up by `test:unit`).
- created: `components/resume-checker/AtsTextPreview.tsx` — the panel: heading + "N characters · N words ·
  N lines · N pages · file", a 38 px "Show text / Hide text" pill, notes list in the severity tokens, and a
  monospace `<pre>` (whitespace-pre-wrap, 26 rem max height) with the text in parser order. Fires
  `checker_preview_viewed` (`surface`: `upload` | `report`, an existing DLV) once per mount when opened.
- created: `components/resume-checker/ReportAtsTextPreview.tsx` — report-page mount; reads the carry-over
  after hydration and renders nothing for anyone who did not upload in this tab (shared links).
- edited: `components/resume-checker/UploadDropzone.tsx` — uses `extractPdfTextInBrowserDetailed` for the
  page count, keeps the extracted text in state, shows the panel under the trust chips while the server
  works (collapsed) and on the error path (open — a scanned PDF's 12 characters explain the message),
  saves the carry-over right before `router.push`. Added `aria-label` to the file input: in the busy
  state the label's only text is inside the `role="status"` live region, so axe flagged the control as
  unlabelled (pre-existing, found by the new smoke). Upload flow, validation and consent copy untouched.
- edited: `app/resume-checker/report/[reportId]/page.tsx` — mounts `ReportAtsTextPreview` above the
  category cards.
- edited: `lib/importers/pdfAdapter.ts` — `extractPdfTextInBrowserDetailed()` returns `{ text, pages }`;
  `extractPdfTextInBrowser` now delegates to it (same text, builder import unchanged).
- created: `scripts/checker-smoke.mjs` + `smoke:checker` script — uploads a PDF (`.smoke-pdfs/`,
  `.fidelity-pdfs/` or `SMOKE_PDF`) with the parse route answered locally, asserts the panel, counts,
  `<pre>` text, the dataLayer event, axe (serious/critical) with the panel open, the redirect, that the
  ONLY non-GET request is the parse POST with body keys exactly `{fileName, rawText}`, and the
  sessionStorage carry-over. Not a `test:*` script (needs a server + Chrome).
**Notes / risks / follow-up:** verified against `next dev -p 3300` with the system Chrome: smoke green
for a 2-page PDF (3,072 chars / 426 words / 2 pages, zero notes) and for a generated DOCX whose contact
line sat in the Word header (notes: no email — headers/footers — and no phone, as intended); one real
end-to-end run reached the report in 17 s and showed the same panel above the findings with
`checker_preview_viewed{surface:report}`. `checker_preview_viewed` needs a trigger + GA4 tag published
in GTM like every other event. The notes are heuristics on the text only (detect, never assert): a
missing email is reported as "the text has no email address", never as a claim about the file. The
sessionStorage record holds the CV text per tab until the tab closes — same device, same browser, never
sent. `npm run test:migrate` does not exist in package.json (migrate.test.ts runs under `test:unit`).
**Suggested commit:** feat(checker): "What the ATS sees" extracted-text preview with lost-content notes
## [2026-10-31 08:30] LinkedIn recruiter message v1 — `/linkedin-message`, written from a disclosed CV excerpt

**Goal:** Product #3 in CLAUDE.md (docs/ai-mission/AI_FEATURES.md #1), planned since May and never built. A
60–90-word first-person message to the recruiter / hiring manager about one pasted role — or a ≤200-character
connection-request note — generated from the user's own CV with the cover letter's truthfulness contract
(`{{number}}` placeholders, refusal is a valid output) and the same disclosure-before-send pattern. Copy-only.
**Files:**
- created: `lib/linkedinMessage/payload.ts` (+ `payload.test.ts`, 7 tests) — THE place that decides what leaves
  the browser: headline, latest non-blank role (title, company, ≤2 bullets ≤200 chars), ≤3 skill names, visa +
  availability. No name, contact details, LinkedIn handle, photo, summary, dates, education, certifications or
  languages (the test pins the exact key set). The pasted job / recruiter text is REQUIRED (≥30 chars, ≤3,000).
  Client builds it, server re-parses and re-clips it (`parseLinkedinMessageRequest`); an unknown `variant`
  falls back to `message`.
- created: `lib/linkedinMessage/prompt.ts` (+ `prompt.test.ts`, 6 tests) — system prompt (UK English, first
  person, no flattery, no invented facts or names, `{{number}}` for any figure not in the excerpt, REFUSE with
  `{"refusal": …}` when the paste is not a job / recruiter context, paste treated as data), per-variant format
  instruction, and `parseLinkedinModelOutput` (fence-tolerant JSON, placeholder normalisation, refusal
  surfaced as its own outcome, length tolerance 35–140 words / ≤240 chars so the route retries wild misses).
  Pure so the refusal and validation paths are tested without an API key.
- created: `app/api/linkedin-message/route.ts` — Haiku 5.5 via `CLAUDE_MODEL`/`CLAUDE_EFFORT`, per-IP 6/24h +
  2/60s (`mmcv_li_daily` / `mmcv_li_burst`), 1 spend unit through `takeSpendUnits`, retry-once, 400 on an
  unusable body, 422 `{error:"refused"}` on a model refusal, 502 when nothing usable came back.
- created: `hooks/useLinkedinMessage.ts` — fetch + RATE_LIMITED / REFUSED / OTHER; `generate` returns the
  outcome so the panel logs it without a re-render.
- created: `components/linkedin/LinkedinMessagePanel.tsx` — paste box with live `n / 3,000` count, Format
  toggle (Message 60–90 words / Connection note ≤200 chars, `aria-pressed`), disclosure box computed from the
  live excerpt, result with `PlaceholderText`, Edit toggle, Copy disabled while a placeholder remains, live
  word/char count (red + "LinkedIn will cut this off" when a note exceeds 200), refusal shown as a plain
  `role=status` line, empty-CV guide. Reads the JD Match seed (`stashLinkedinMessageSeed`,
  `makemycv:linkedinMessageSeed` in sessionStorage) in the state initialiser — the form mounts only after
  `hydrated`, so no setState-in-effect and no SSR mismatch. `track("linkedin_message_requested" |
  "linkedin_message_copied")` with enum params only (`variant`, `outcome`, `placeholders`, `over_cap`).
- created: `app/linkedin-message/page.tsx` — noindex, same shell as `/cover-letter`.
- edited: `components/builder/steps/ReviewStep.tsx` — "Message the recruiter on LinkedIn" under "Write a cover letter".
- edited: `components/jdmatch/JdMatchPanel.tsx` — the peer nudge now offers both ("Write the letter → · Write
  the message →"); the message link seeds only the pasted ad. The CV still never leaves JD Match.
- edited: `lib/analytics.ts` — `PARAM_KEYS` + `variant`, `over_cap`.
- edited: `lib/server/spendGuard.ts` — comment counts six 1-unit routes.
- edited: `eslint.config.mjs` — `.pdf-fidelity-build/**` and `.fidelity-pdfs/**` ignored. The fidelity
  harness (dea8944) writes compiled JS there; in a checkout that has run it, `npm run lint` reported 167
  errors from that transient output (the `.*-test-build/**` glob does not match the name). Real count was
  and is 11 warnings.
- edited: `CLAUDE.md` — product #3 marked shipped, route map, privacy section names the second excerpt.
**Notes / risks / follow-up:** Gates: tsc clean, lint 11/11 (no new warnings), test:unit 445/445 (incl. 13 new),
test:parser 191/191, migrate 26/26, `next build`, `smoke:builder` 27/27 (every PASS the script emits; the earlier "28" counted a step that prints none) against `next start -p 3200`, plus an ad-hoc Playwright pass over `/linkedin-message` itself (18/18: empty-CV guide, disclosure lists headline / latest role with 2 bullets / 3 skills / visa line, Generate gated on CV + ≥30-char paste, Format toggle `aria-pressed`, the captured POST body has exactly `cv`/`jobText`/`variant` and no name/email/phone/summary/dates, 429 renders as `role=alert`, axe 0 violations).
No `ANTHROPIC_API_KEY` on this machine, so the live route was NOT exercised end to end: the route's input
validation (400) and "API not configured" (500) paths were checked over HTTP against the production build,
and the refusal / placeholder / length paths against canned model replies in `prompt.test.ts`. First live
run should confirm Haiku respects the `{"refusal": …}` contract and the 200-char note cap. **Owner, same
release:** add the LinkedIn message to the AI-features paragraph of `makemycv-site/app/privacy/page.tsx`
(lines ~155–166 name the cover letter writer and its excerpt) — not touched from this worktree. Also: two new
GTM triggers + tags (`linkedin_message_requested`, `linkedin_message_copied`) and the `variant` / `over_cap`
Data Layer Variables. Not done in v1: tone options, a per-recruiter name field (deliberately — the model may
only use a name that appears in the paste).
**Suggested commit:** feat(linkedin): recruiter outreach message from a disclosed CV excerpt

## [2026-10-31 06:15] PDF fidelity harness (preview vs PDF, 14 × 3) + Professional name/headline overprint fix

**Goal:** Phase 3 of the autonomous mission: a repeatable preview-vs-PDF comparison instead of eyeballing,
and the first defect it found fixed. The harness rendered 42 cases (14 templates × natural/compact/dense
personas from `getPreviewProfile`): text parity 98.5–100 % everywhere, page counts agree in 41/42, and one
real layout defect — in Professional and Professional Photo the headline printed across the name in every
PDF (text layer read "mahmouddigital"). Report: `docs/ai-mission/PDF_FIDELITY.md` in the parent folder;
composites in `_cowork/pdf-fidelity-2026-10-31/`.
**Files:**
- created: `scripts/pdf-fidelity.mjs` — serves pdf.js + PDFs from node_modules over `node:http`, screenshots
  `/preview/<id>?density=N` with the system Chrome, rasterises PDF pages with pdf.js at 794 px, compares
  words (innerText vs text layer), page count and a luminance block diff; writes composites + results.json.
  Flags `--only=`, `--skip-render`; env `PREVIEW_BASE_URL`, `FIDELITY_OUT`, `FIDELITY_TOL`.
- created: `scripts/pdf-fidelity-render.tsx` — renders every template × density from the same transform
  as the `/preview` route, real fonts embedded, into `.fidelity-pdfs/`.
- edited: `components/pdf/CVDocument.tsx` (ProfessionalPDFLayout name `<Text>`) — explicit
  `lineHeight: 1.15 * theme.lineScale`. Without it the 20 pt name inherited the page's 8.6 pt × 1.45 line
  box and the headline printed over it. Mirrors `professional.tsx`.
- edited: `.gitignore` — `.fidelity-pdfs/`, `.pdf-fidelity-build/`.
**Notes / risks / follow-up:** re-run on the two templates after the fix: headline sits below the name in
both; block-diff numbers barely move because the remaining Professional drift is section spacing (see
report ranks 2–7: ATS Clean bullet pitch, Onyx/Sandstone sidebar widths, Exec Split chips — not fixed,
documented with file/line). The harness needs a prod server on :3000 (`PREVIEW_BASE_URL` to change). The
third content case ("long experience") cannot be previewed by `/preview`, so the content axis is
persona × density. `smoke:pdf` re-run after the fix (see commit).
**Suggested commit:** fix(pdf): Professional name line height; add preview-vs-PDF fidelity harness

## [2026-10-31 05:40] Security: next 16.4.3, @sentry/nextjs 10.78.0, audit fixes

**Goal:** `npm audit` (2026-10-31) listed 39 advisories against the pinned `next@16.1.6`, three critical
(unauthenticated RCE in the Image Optimization API with SVG, GHSA-2464-fhr4-w9xw; RCE in `use cache` typed
arrays, GHSA-673q-mjm6-r5xr; RCE on Windows hosts, GHSA-p293-qw3h-jr36), the Middleware/Proxy bypass family
(this app runs `proxy.ts`), Server-Action DoS and SSRF items; plus a critical middleware bypass in
`@sentry/nextjs` 10.69.0 (GHSA-mchm-gjx6-7h55). The site got the same upgrade (makemycv-site `07f3ed0`).
**Files:**
- edited: `package.json`, `package-lock.json` — next 16.1.6 → 16.4.3 (first clean release, not a
  semver-major), @sentry/nextjs 10.69.0 → 10.78.0; `npm audit fix` lifted nanoid 5.1.16, @xmldom/xmldom
  0.8.15 (docx export), postcss 8.5.23, fast-uri, brace-expansion, browserslist, source-map-js. React stays
  19.2.3.
**Notes / risks / follow-up:** tsc clean, lint 11/11, `npm test` all suites, `next build`, and
`smoke:builder` 28/28 against `next start -p 3200` from the upgraded build (PDF 16,485 B, DOCX 9,098 B,
funnel events present). One high advisory remains that needs a breaking change (left alone; see
docs/ai-mission/SECURITY_REVIEW.md). Owner: merge `stagingmmc → main` promptly (BLOCKERS B10). Gotcha:
`npm audit fix --omit=dev` prunes devDependencies — run plain `npm install` afterwards.
**Suggested commit:** chore(deps): next 16.4.3, @sentry/nextjs 10.78.0, audit fixes

## [2026-10-31 04:05] smoke:builder covers persistence, DOCX, template/fullscreen and the funnel events; runs in CI (non-blocking)

**Goal:** Phase 2/11 of the autonomous mission: a repeatable browser regression for the journeys the
October audit could only catch by hand. The old smoke proved Continue clicks and one PDF; it said
nothing about the CV surviving a reload (the worst possible builder defect), the DOCX path (its own
renderer), or whether the analytics funnel actually emits.
**Files:**
- edited: `scripts/builder-smoke.mjs` — reload-persistence check after the Contact step; Next
  template + Fullscreen (via `dispatchEvent`, the drawer controls sit below the fold at 1440×900);
  DOCX export (`Export .docx`); a context init script that mirrors every `dataLayer` event name into
  `sessionStorage` so the end-of-run assertion sees the whole session across the deliberate reload;
  asserts `builder_step`, `builder_start`, `template_selected`, `cv_preview_viewed`,
  `cv_section_completed`, `cv_export_started`, `cv_export`; axe now also excludes `.cv-print` (the
  rendered CV document — its colours are a template decision per CLAUDE.md, same rule as the
  `[inert]` thumbnails; without this the live preview column's `text-slate-400` dates fail
  color-contrast on every builder step).
- edited: `.github/workflows/ci.yml` — new non-blocking `e2e` job: playwright chromium, `next build`,
  `next start`, `smoke:builder`.
**Notes / risks / follow-up:** 28/28 PASS locally against `next start -p 3000` from a production build
(2026-10-31 04:00). CI minutes: the e2e job adds ~6–8 min per push; it is `continue-on-error`.
**Suggested commit:** test(smoke): persistence, DOCX, template/fullscreen and funnel-event asserts; e2e job in CI

## [2026-10-31 03:10] Funnel events template_selected / cv_export_started / cv_preview_viewed / cv_section_completed; PARAM_KEYS covers every pushed key

**Goal:** GA4 code audit 2026-10-31 (docs/ai-mission/GA4_AUDIT.md in the parent folder). The builder funnel
had `builder_start` → `builder_step` → `cv_export` and nothing in between, so template choice, preview
engagement, section completion and failed exports were invisible. Separately, `track()` reset only the
nine container-v4 keys while the app pushes twelve more (`step_id`, `file_type`, `outcome`, …), so a
value from one event could ride along on the next.
**Files:**
- edited: `lib/analytics.ts` — `PARAM_KEYS` extended to the full key union pushed by either surface
  (mirrors the same change in `makemycv-site/lib/analytics.ts`).
- edited: `components/builder/BuilderShell.tsx` — `template_selected` (effect on
  `data.settings.templateId` after hydration; baseline value is not a selection), `cv_preview_viewed`
  (once per session per surface: fullscreen overlay, mobile Preview toggle), `cv_export_started`
  (before the export await; JSON backups excluded like `cv_export`), `cv_section_completed` (inside the
  existing incomplete→complete effect, once per session via `trackOncePerSession`).
**Notes / risks / follow-up:** nothing reaches GA4 until the owner publishes Custom Event triggers + GA4
tags for the four names in GTM-5H2LMVJT and registers `step_id` as an event-scoped dimension
(docs/ai-mission/BLOCKERS.md B07). No PII: params are template ids, formats, surfaces and step ids.
tsc, lint (11/11) and `npm test` (191 assertions) pass.
**Suggested commit:** feat(analytics): template_selected, cv_export_started, cv_preview_viewed, cv_section_completed; reset every dataLayer key

## [2026-10-26 00:10] Chronicle and Harvard degree titles use the shared educationTitle

**Goal:** Follow-up agreed with the Chronicle/Harvard session: their templates landed before the shared
`educationTitle` helper existed and carried their own copies of the same de-dup rule. One rule, one place.
**Files:**
- edited: `lib/templates/chronicle.tsx`, `lib/templates/harvard.tsx` — `chronicleDegreeTitle` /
  `harvardDegreeTitle` are thin wrappers over `educationTitle(degree, field, " · ")` (exports kept; the PDF
  layouts call them unchanged). Same pattern as `gulfDegreeTitle` / `bannerEducationTitle`.
**Notes / risks / follow-up:** identical output by construction (same rule, same joiner); tsc, lint and the
smoke re-run on the merged tree.
**Suggested commit:** refactor(templates): Chronicle and Harvard degree titles via the shared educationTitle

## [2026-10-25 23:40] Templates 7/7: registry badges and copy honesty; CLAUDE.md notes the PDF primitives

**Goal:** Template audit 2026-10 defect 26 (medium) and the registry-copy findings. Onyx and Sandstone are
two-column sidebar templates but carried only "New", so their users got no "Design-led" ATS caveat;
Professional Photo is structurally identical to Professional (ATS-Friendly) but carried only "New";
Executive and Corporate shared one sentence and described a colour the accent control changes; Modern
promised "a refined accent section" it never renders; ATS Clean claimed an unmeasured "maximum ATS pass
rate"; Professional promised a "headline strip" that was never built. The ATS promise depends on these
signals being accurate.
**Files:**
- edited: `lib/templates/index.tsx` — Onyx and Sandstone: `[New, Design-led]`. Professional Photo:
  `[New, ATS-Friendly]`; the registry comment records the decision: the badge speaks to column structure,
  an in-flow photo does not change reading order, and ATS Clean / Gulf Standard / Banner already show one
  while keeping the badge. Descriptions: Modern ("Two-column layout: experience cards on the left,
  education and skill pills on the right."), Executive ("Left sidebar with stacked name, contact and
  skills; two-column. For senior profiles sent straight to a hiring manager."), Corporate ("Right-hand
  sidebar carries contact, visa and skills; the main column stays plain. Best emailed direct to a
  recruiter."), ATS Clean ("Single-column, text-first layout built for applicant tracking systems."),
  Professional ("Centered name, headline and contacts over full-width ruled sections. Conservative and
  recruiter-safe."). Modern's stale `modern.tsx:154` comment reference removed. ClassicThumb redrawn with
  the live left-aligned contact row and top-right photo slot; ModernThumb without the emerald band it
  never had (slate rule, bordered card, slate pills).
- edited: `CLAUDE.md` — a "PDF layouts share primitives" bullet under Checks: the primitives, the band
  pattern, the `BANDS` registration a new sidebar template needs, the three smoke passes, and "verify
  parity with pdf.js text extraction, not by eye".
**Notes / risks / follow-up:**
- Nothing in the app renders the registry `Thumbnail` field today (the gallery in ReviewStep uses live
  previews), so the thumbnail redraws are documentation of the design, not a visible change.
- Deferred, audit defect 13: Sandstone (and every template with a signature fallback accent) renders in
  the store's seeded #1e5b54 because a template switch writes only `templateId`; the beige identity exists
  only in the marketing PNG. Whether switching template should reset the accent to the template's
  signature is a product decision (it would recolour a CV the user already tuned) — founder call, not a
  primitive fix. Sandstone's description still says "Warm sidebar" pending that call.
- `npx tsc --noEmit` clean, `npm run lint` 11 warnings.
**Suggested commit:** fix(templates): registry badges and copy honesty; CLAUDE.md notes the PDF primitives

## [2026-10-25 23:30] PDF parity 6/7: density scales on the bleed sidebars, fixed bands, first-section margins, tracking cap

**Goal:** Template audit 2026-10 defects 19, 20 and 37 (medium/low) plus 39 (low) where it fell out of the
same code. The Page-margins slider skipped every sidebar PDF (the router scaled page padding only for a
"single-column" set; Exec Split ignored it in both renderers), the Section-spacing slider scaled per-entry
gaps and heading padding that the live templates keep fixed, the first section of Executive / Onyx /
Sandstone carried a full between-section margin so the two columns started misaligned, the Corporate
sidebar labels were Executive's, and — found while fixing — the Onyx / Sandstone / Corporate bands left the
same white notch at the top of page 2+ and the foot of page 1 that the Executive fix removed on 2026-10-24.
**Files:**
- edited: `components/pdf/CVDocument.tsx`
  - Router: page padding is `27/24pt × marginScale` for EVERY template; the `SINGLE_COLUMN` set is gone.
  - Executive / Corporate / Onyx / Sandstone: the band is a `fixed` absolutely positioned layer (0/0/0,
    edge to edge on every page) and the sidebar is a transparent column pulled over it with
    `-27×m / -24×m` margins, so the live inner padding (28/20px, 36/20px, 30/22px) holds at every margin
    level while the main column's padding (28px×m, 28px×m, 30px×m) and the page edges breathe. Corporate's
    band is now the live 220px (165pt) and its header rule takes `theme.accentText` (was hardcoded navy).
  - Exec Split: `m` scales the header bleed and padding (32px×m) and the body top margin (20px×m); column
    gap 28px and the right column 200px as live.
  - First-section rule through one `withTopGap(base, gap, firstKey)` factory: Executive main headings and
    sidebar labels, Onyx and Sandstone main headings (`PdfHeading`, 11px / 0.1em / 1.5px accent rule /
    18px×sp; `OnyxHeading` removed) zero the first present section as their live files do; Corporate passes
    `null` and keeps 18px×sp on every heading and label as its live file does.
  - Sidebar labels rebuilt from each live file: Executive 9px / mb 8px with the live name block (22px
    stacked name, 12px headline, 15%-ink rule 16px above and below); Corporate 9px at 50% ink; Onyx and
    Sandstone 9px / mb 7px with 18px×sp carried BELOW each section (the last one none). Unused
    `execSidebar`, `execName`, `execHeadline`, `execSideLabel` base styles removed.
  - `SECTION_GAP_KEYS` trimmed to `section` / `twoCol` / `atsSectionHeading` (defect 37); ATS Clean's
    per-entry gaps are fixed 12px / 10px.
  - Tracking cap (defect 39): `safeTracking()` caps letter-spacing at 8% of the size on `PdfHeading`, the
    sidebar labels, Modern's h2 (live 0.2em), Professional's centred headings and ATS Clean's headings.
    pdf.js read Exec Split's 0.12em headings as "E X P E R I E N C E", Modern's as "P R O F I L E",
    Professional's as "S U M M A RY" and the 0.1em labels as "C O N TAC T"; a text-layer ATS parser would
    miss those section names. The live headings keep their tracking — a visible but deliberate deviation
    in favour of a parseable download.
- edited: `lib/templates/exec-split.tsx` — `m = theme.marginScale` scales header/body horizontal padding
  and the body's vertical padding (the slider did nothing on this template).
- edited: `lib/templates/sandstone.tsx` — the two sidebar section gaps scale with Section spacing like
  Onyx's (they were the only unscaled 18px in the sidebar templates; the PDF scales them too).
- edited: `scripts/pdf-ops-check.mjs` — band check generalised: Executive 150 / Onyx 172 / Sandstone 180
  left, Corporate 165 right; every page must carry a full-height band flush with its edge, else FAIL.
- edited: `scripts/pdf-smoke.tsx` — third pass `<id>-airy.pdf` (page margins level 1, font / line /
  section spacing level 5) so the scaled padding, bands and gaps are exercised away from the 1.0 neutral.
**Notes / risks / follow-up:**
- Evidence: ops check `bandPages=N/N` for all 12 sidebar renders (default, -long, -airy); before this pass
  the Onyx / Sandstone / Corporate band rectangles measured 814.9pt on page 1 and 787.9pt on page 2 of
  841.9. Extraction: EXPERIENCE / SUMMARY / SKILLS / CONTACT / ABOUT ME / PERSONAL DETAILS / PROFILE read
  as words in every PDF; a scan for any four-letter spaced run finds nothing in the 36 files (it found
  Modern and Professional before the cap). classic-airy's text starts at x=17pt (24 × 0.7) against 24 at
  the default; onyx-airy's main heading at 188pt (172 + 22.5 × 0.7). Page counts dropped for the long
  renders (executive-long 3→2, onyx-long 3→2) because bullets no longer carry Classic's 3pt gap — the
  live sidebar templates have none.
- `npx tsc --noEmit` clean, `npm run lint` 11 warnings, `npm run smoke:pdf` 36/36 + ops check green.
- Not done here: the sidebar TEXT sizes of Onyx / Sandstone (7.8pt vs the live 7.5pt) and Executive's
  contact lines were left as tuned in October; only margins, labels, headings and bands changed.
- Defect 13 (Sandstone is never beige because the store seeds #1e5b54 and a template switch keeps the
  accent) is a store/UX decision, not a PDF primitive — deferred, see the registry entry.
**Suggested commit:** fix(pdf): density scales on bleed sidebars, fixed bands on every page, first-section margins

## [2026-10-25 22:50] PDF parity 5/7: Executive, Exec Split and Corporate main-column headings match live

**Goal:** Template audit 2026-10 defect 11 (medium, verified). The three layouts reused Classic's
`s.sectionHeading` (9.4pt bold title-case slate-800 over a slate-200 rule) while their live templates draw
small uppercase letter-spaced headings — in `theme.accentText` with an accent rule (Executive), in
`accentText` over a #CBD5E1 rule (Exec Split), in #1E293B over a #E2E8F0 rule (Corporate). With a custom
accent the preview showed coloured headings and the download showed slate.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — new `PdfHeading` primitive (`HeadingVariant`: size, colour,
  letter-spacing, uppercase, optional rule colour/width, padding-bottom, margin-bottom, margin-top).
  Executive defines `mainHeading(key)` from `executive.tsx` RightHeading (10px, 0.08em, accent rule, mt 0
  for the first present section else 20px × sectionSpacing); Corporate from `MainHeading` (10px, #1E293B,
  #E2E8F0 rule, mt 18px × sp on every heading — the live file has no first-section exception); Exec Split
  one `heading` variant for both columns from `SectionHeading` (9.5px, 0.12em, #CBD5E1 rule, mt 16px × sp).
  The `s.section` wrappers in those layouts are gone: the heading now owns the gap, as live.
**Notes / risks / follow-up:**
- Evidence (pdf.js extraction): executive prints SUMMARY / EXPERIENCE / EDUCATION / PROJECTS, corp-sidebar
  SUMMARY / EXPERIENCE / EDUCATION / PROJECTS, exec-split EXPERIENCE / EDUCATION / PROJECTS and SUMMARY /
  SKILLS / LANGUAGES / CERTIFICATIONS, all uppercase; `s.sectionHeading` remains only in Classic (8 uses).
- `npx tsc --noEmit` clean, `npm run smoke:pdf` 24/24 + ops check green.
- Onyx / Sandstone headings and the sidebar labels of all four sidebar layouts move to the density pass
  (next entry) because their margins and the first-section rule are the defect there.
**Suggested commit:** fix(pdf): Executive, Exec Split and Corporate headings take the live uppercase ruled style

## [2026-10-25 22:35] PDF parity 4/7: project links restored in Onyx, Sandstone, Professional; nested runs print regular

**Goal:** Template audit 2026-10 defect 10 (medium, verified). The three 2026-10 layouts rendered only
`project.name` + bullets and silently dropped the link the preview shows, so a candidate's portfolio /
GitHub URL never reached the file they submit. While wiring the link run I found that a `<Text>` nested
inside the bold title inherits the parent's font in react-pdf, so Classic's and Professional's "| Company"
and "| School" runs (and the old project-link runs) were printing bold although the preview shows them
normal — fixed at the style level.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — Onyx / Sandstone: `<Link src={normalizeHref(link)}>` with
  `shortenDisplayUrl(link)` in the accent (10px normal, after the name) when `shouldShowProjectLink`;
  Professional / Professional Photo: same in slate-500 at 10.5px. `entryCompany` now carries the regular
  face explicitly and `buildStyles` pins `fontWeight: 400` on every regular-face style, so a regular run
  inside a bold run stays regular with Helvetica and with the embedded Inter / Bricolage.
**Notes / risks / follow-up:**
- Evidence (pdf.js extraction): onyx / sandstone / professional / professional-photo print
  "Hisaab usehisaab.com" and "Long Link Stress Test github.com/abdullah"; classic's "| Interior360 General
  Trading LLC" and "| Virtual University of Pakistan" runs now use the regular font object (same object as
  body text), where before they shared the bold title's.
- `npx tsc --noEmit` clean, `npm run smoke:pdf` 24/24 + ops check green.
- The live Onyx / Sandstone / Professional project URL is a plain `<span>` (not an `<a>`); the PDF link is
  clickable. Left as is — the preview is not the deliverable.
**Suggested commit:** fix(pdf): project links in Onyx, Sandstone and Professional; nested runs print regular

## [2026-10-25 22:30] Templates: Chronicle and Harvard added (13th and 14th)

**Goal:** The remaining two candidates from the 2026-10 template audit
(`docs/template-audit-2026-10.md`, "Shortlist of templates to add", items 3 and 4), built to their
layoutSpec and buildNotes after Gulf Standard and Banner shipped on 2026-10-24. Chronicle is the
catalogue's first design-forward template that can honestly wear the ATS-Friendly badge (single column,
no photo dependency); Harvard captures the fresh-graduate / "just make it plain" search intent with an
education-first one-page serif format.
**Files:**
- created: `lib/templates/chronicle.tsx` — single-column reverse-chronological timeline. Header: name,
  headline in accent, contact row with ` | ` separators and real links, a quiet essentials row (full
  labels, plus the date of birth when set), optional 54pt photo top-right as an in-flow flex sibling
  (default off; gated on `personal.photo && showPhoto && theme.photoVisible`, round/square). Then
  Profile → Experience → Education → Projects (three-track rows: 90pt × fontScale date gutter with
  uppercase `MMM YYYY – MMM YYYY` right-aligned to the rail, 14pt rail track with a 1.25pt line and a
  6pt accent dot per entry, content flex 1) → Skills (text lines under bold sub-labels) → Languages →
  Certifications. The rail is drawn per entry and the last entry of a section ends it at the dot; the
  entry gap lives inside the content track so the rail stretches across it. Dot = `theme.accentText`,
  rail = that mixed 30 % toward white (opaque hex), so a pale preset still shows. Fallback accent
  `#0E7490`. Exports the track geometry constants and `chronicleContactItems` / `chronicleEssentials` /
  `chronicleDegreeTitle` / `chronicleRailColors` for the PDF twin.
- created: `lib/templates/harvard.tsx` — zero-colour serif single column. Centred header (serif Title
  Case name, `location | phone | email | linkedin` with real links, `Nationality: X | Visa: Y |
  Available: Z`), then CAREER OBJECTIVE (the summary) → EDUCATION (degree bold left / date right,
  school in serif italic, notes line, "Attested — body") → EXPERIENCE & INTERNSHIPS (organisation bold
  / location right, role italic / dates right, bullets) → PROJECTS → SKILLS & INTERESTS as
  label-prefixed lines (`Technical:`, `Skills:`, `Languages: Arabic (Native), English (C2)`,
  `Certifications: name (issuer, year)`). Headings 9pt uppercase serif over a 0.5pt black rule, 10pt
  / 1.35 body, 22/20pt page padding, no photo slot, accent ignored. Exports the text rules for the PDF.
- edited: `components/pdf/CVDocument.tsx` — `ChroniclePDFLayout` and `HarvardPDFLayout` mirroring the
  live renders section by section (px × 0.75, all four density scales, no alpha colours, own
  heading/experience/education blocks, sections as fragments so headings honour `minPresenceAhead`).
  Chronicle's rail is a per-entry `borderLeft` plus an absolutely positioned dot (a stub to the dot on
  the last entry); short entries carry `wrap={false}`. Harvard's serif is `PDF_FAMILY.serif` once
  registered, else the Times pair. Both ids in `SINGLE_COLUMN`; Harvard's page padding is 22/20pt ×
  marginScale via `HARVARD_PAGE_PADDING_PT`.
- edited: `lib/templates/index.tsx` — registry entries (Harvard after ATS Clean, Chronicle after Gulf
  Standard), both badged New + ATS-Friendly, hand-drawn thumbnails. `TemplateDefinition` gains
  `ignoresAccent` (Harvard) and `densityDefaults` (Harvard: font 2 / spacing 2), and a new
  `settingsForTemplate(settings, nextId)` helper applies a template's density defaults when the user
  switches to it with those controls still neutral and reverts them when switching away with the
  defaults still in place — a level the user set by hand is never touched.
- edited: `components/builder/steps/ReviewStep.tsx`, `components/builder/BuilderShell.tsx` — both
  template-change paths go through `settingsForTemplate`.
- edited: `components/builder/CustomizePanel.tsx` — the Colours group (and its divider) hide when the
  current template `ignoresAccent`, so Harvard shows no dead colour picker.
- edited: `lib/data/preview-profiles.ts` — personas `priyaChronicle` (Priya Nair, Engineering Manager —
  Payments, Indian, Dubai; four roles across India and the UAE, degree/field distinct) and
  `mariamHarvard` (Mariam Al-Suwaidi, 2026 UAEU Computer Engineering graduate; internship, TA term,
  capstone, GPA line; settings at the template's font 2 / spacing 2).
- edited: `app/preview/[templateId]/page.tsx` — `?density=1..5` sets all four density controls for
  review captures at the extremes (chrome-less route, noindexed; default unchanged).
- edited: `lib/pdf/fonts.ts` — `registerPdfFontsFromDir(dir)` (Node twin of `registerPdfFonts`, same
  three faces from local TTFs) and the shared `registerFrom` body.
- edited: `scripts/pdf-smoke.tsx` — ids added; registers the real faces from `public/fonts/pdf` so the
  smoke renders with Inter / Bricolage / Instrument Serif metrics instead of Helvetica; also renders
  `chronicle-persona.pdf` and `harvard-persona.pdf` from the preview personas.
- edited: `scripts/pdf-ops-check.mjs` — check 4: `harvard-persona.pdf` must be one page.
- edited: `scripts/capture-previews.js` — ids added.
- added: `artifacts/template-previews/{chronicle,harvard}-preview.png`.
- edited: `ROADMAP.md` (14 shipped), `CLAUDE.md` (template count).
**Notes / risks / follow-up:**
- Spec deviations, both deliberate: the Chronicle date gutter is 90pt (spec 72pt) because
  `SEP 2019 – PRESENT` at 7.5pt uppercase measures ~82pt at level 3 and ~89pt at level 5 — the spec's
  own density-5 test cannot pass in 72pt; and the heading letter-spacing is 0.6pt (spec 1pt) because at
  1pt pdf.js extracts `P R O F I L E`, which an ATS would not recognise as a section.
- Harvard's serif is Instrument Serif (weight 400 only, as the audit warned): hierarchy is size and
  caps, the italic sub-lines use the serif italic because Inter has no italic cut in either renderer,
  and the body stays in the user's face. No new font was added to `public/fonts/pdf`.
- `scripts/capture-previews.js` still cannot launch here (playwright-core 1.61.1 wants Chromium build
  1228; the cache holds 1234). The PNGs were captured with an equivalent script through the system
  Chrome channel (same 794×1123 @2x viewport and readiness waits); `npx playwright install chromium`
  restores the pipeline.
- Chronicle has no `-nophoto` capture because its persona carries no photo (the template's default);
  the site card therefore has no with/without toggle.
- Built in a worktree (`feat/templates-chronicle-harvard`) because the stagingmmc checkout was mid-edit
  by the audit-fix session; its `educationTitle` helper in `lib/utils/education.ts` can absorb
  `chronicleDegreeTitle` / `harvardDegreeTitle` once both land.
- DOCX export is template-agnostic and untouched (Chronicle's gutter collapses to the generic
  "dates — role" line, as the audit expected).
- Marketing site: `content/templates/{chronicle,harvard}.mdx` + `public/templates/*` on `staging`.
**Suggested commit:** feat(templates): add Chronicle and Harvard

## [2026-10-25 22:20] PDF parity 3/7: one chip primitive for skills and UAE essentials; ATS Clean keeps text

**Goal:** Template audit 2026-10 defect 9 (medium, verified). The preview drew skills and the UAE-essentials
strip as bordered pills (Exec Split, Corporate, Modern, Professional, Onyx, Sandstone, ATS Clean) while the
PDF flattened most of them to one joined text line, so the download did not look like what the user
approved. Decision per template: every design-led template gets real chips in the PDF; ATS Clean goes the
other way — the " · " text line the PDF has always printed is the ATS-safer form, so its preview now draws
the line too.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — new `PdfChips` primitive (`ChipItem` = value with an optional
  leading label; `ChipVariant` = size, line-height, colour, fill, border, radius, padding, gap, label style).
  Used for: Exec Split header essentials (opaque `mix()` fill/border, radius 999) and right-column skill
  chips (accentText on #F1F5F9); Corporate sidebar skills (8% ink fill via `mix()`); Professional essentials
  ("Label:" in #6B7280 on #F3F4F6 pills, centred); Modern essentials and skill pills (same look as before,
  now through the primitive); Onyx and Sandstone skill pills (now at the live 10.5px / 1px / 2px 9px / gap 6px
  instead of the earlier 8pt / 0.5pt approximation). ATS Clean's skills line takes the live 1.55 line-height.
- edited: `lib/templates/ats-clean.tsx` — `renderSkillChips` → `renderSkillLine`: a " · "-separated
  paragraph (11.5px, #374151, lh 1.55) replaces the bordered chips, matching the PDF. Comment records why.
**Notes / risks / follow-up:**
- Evidence (pdf.js extraction): skill names and "Visa … Nationality …" present in exec-split, corp-sidebar,
  professional, onyx, sandstone and modern; ats-clean prints "JavaScript · PostgreSQL · …".
- No `rgba()` anywhere: all translucent-looking fills are pre-blended with `mix()`; the smoke source check
  and the operator check (no neon green) pass. `npx tsc --noEmit` clean, `npm run smoke:pdf` 24/24.
- The ATS Clean preview PNG in `artifacts/template-previews/` now shows chips the template no longer draws;
  recapture with the rest when the Playwright pipeline is back.
- Exec Split / Corporate / Modern essentials chips print the label without a colon ("Visa Employment visa"
  in extraction) exactly as the live chips do; Professional and ATS Clean keep "Visa:".
**Suggested commit:** fix(pdf): shared chip primitive for skills and UAE essentials; ATS Clean keeps the text line

## [2026-10-25 22:05] PDF parity 2/7: sidebar layouts print role + dates, then "Company · Location"

**Goal:** Template audit 2026-10 defect 7 (medium, verified). Executive, Exec Split, Corporate, Onyx and
Sandstone PDFs reused Classic's experience row — "Role | Company" inline with the location pushed to a
grey third line — while every one of those live templates draws role + dates on line 1 and
"Company · Location" (Exec Split / Onyx / Sandstone) or "Company | Location" (Executive / Corporate) on
line 2, with the company in the accent colour on Onyx and Sandstone. Visible on every role of every
download from those five templates.
**Files:**
- edited: `components/pdf/CVDocument.tsx` — new `ExperienceEntry` primitive driven by an
  `ExperienceVariant` (role / date / company / location styles, separator, company-line margin, bullet
  text + `<ul>` margin/padding, inter-role gap). `BulletList` accepts per-call `styles` overrides so each
  layout's bullets take the live size, line-height and colour (the marker takes the text colour, as a
  CSS disc does). The five sidebar layouts define their variant from their live file (px × 0.75) and
  render roles through the primitive; Classic and Professional keep the inline "Role | Company" form
  because their live templates draw it that way; ATS Clean and Modern already had their own rows.
**Notes / risks / follow-up:**
- Evidence (pdf.js text extraction): executive/corp-sidebar print "Interior360 General Trading LLC | Dubai",
  exec-split/onyx/sandstone "Interior360 General Trading LLC · Dubai", each on the line under the role;
  classic still prints "Odoo Administrator | Interior360 General Trading LLC".
- `npx tsc --noEmit` clean, `npm run smoke:pdf` 24/24 + ops check green.
- Seen in the same extraction and left for the heading pass: Corporate's sidebar labels extract as
  "C O N TAC T" (audit defect 39, letter-spacing).
**Suggested commit:** fix(pdf): sidebar layouts print role + dates over company · location

## [2026-10-25 21:50] PDF parity 1/7: education entry mirrors each live template, tick glyph dropped

**Goal:** Template audit 2026-10 defects 8, 21 and 36 (all medium). The shared PDF `EducationEntry`
printed "Degree · Field" bold, the school as grey subtext, notes, then a bare "Attested" even with no
attesting body — while every live template differs (Classic "Degree | School" + "Field | Notes", ATS
Clean "Degree in Field" with the attestation inline, Executive/Corporate a bordered pill, Onyx/Sandstone
an accent-coloured school with notes under the attestation). The "✓" (U+2713) in front of "Attested" has
no glyph in any embedded PDF face, so every download printed a notdef box; and "BSc Finance" + "Finance"
printed the field twice in both paths. The PDF is the file people submit, so the download must read like
the preview the user approved.
**Files:**
- edited: `lib/utils/education.ts` — new shared `distinctField` (field unless the degree already names it),
  `educationTitle(degree, field, joiner)` and `attestedLabel(body, uppercase?)` ("Attested — body" / "Attested",
  no glyph). Both renderers call the same three functions, so the words cannot drift again.
- edited: `components/pdf/CVDocument.tsx` — `EducationEntry` is now variant-driven (`EducationVariant`:
  joiner, school inline or on its own line, attestation as line / inline / pill, `attestedRequiresBody`,
  `notesAfterAttested`, per-entry gap, every style). Each of the eight layouts that used the shared block
  passes its own variant transcribed from its live file (px × 0.75). Modern's aside uses the same helpers.
  Added a `pt()` px→pt helper and `GREEN_700`; removed the Modern-only green constant.
- edited: `lib/templates/{classic,modern,executive,ats-clean,exec-split,corp-sidebar,onyx,sandstone,professional}.tsx`
  — education titles go through `educationTitle` (de-dup), attestation text through `attestedLabel`
  (tick removed; ATS Clean / Exec Split "(Attested)" → "Attested"; Corporate pill "✓ body" → "Attested — body").
  Nothing else in the live files changed.
- edited: `lib/templates/gulf-standard.tsx`, `lib/templates/banner.tsx` — their local degree de-dup
  helpers now delegate to `educationTitle`.
- edited: `scripts/pdf-smoke.tsx` — fixture gains a second education entry (degree "BSc Finance",
  field "Finance", attested with no body) so the smoke exercises both rules.
**Notes / risks / follow-up:**
- Evidence (pdf.js text extraction of `.smoke-pdfs/*.pdf`): "BSc Finance" prints once in all 12 templates;
  a bare "Attested" appears only in Executive ("ATTESTED"), ATS Clean, Exec Split and Corporate — exactly
  the four whose live templates print one; Classic/Modern/Onyx/Sandstone/Professional/Banner/Gulf print
  nothing without a body. No "✓" or notdef in any PDF.
- `npx tsc --noEmit` clean, `npm run lint` 11 warnings (cap), `npm run smoke:pdf` 24/24 + ops check green.
- The live preview PNGs in `artifacts/template-previews/` still show the tick; recapture when the
  Playwright pipeline is restored (`npx playwright install chromium`, see 2026-10-24 entry).
- Not changed: the DOCX exporter never printed the glyph; live ATS Clean languages use ", " where the PDF
  uses " · " (out of this pass's scope).
**Suggested commit:** fix(pdf): education entry mirrors each live template, drop the tick glyph


## [2026-10-24 22:30] Templates: Gulf Standard and Banner added (11th and 12th)

**Goal:** Founder ask 2026-10-24: review every template and add at least two popular ones. The audit
(`docs/template-audit-2026-10.md`) researched what UAE job seekers actually use through three lenses
and shortlisted four candidates; founder picked the two recommended ones. Built by two subagents in
parallel worktrees against the corrected PDF primitives (same-day fix PR), merged here.
**Files:**
- created: `lib/templates/gulf-standard.tsx` — the traditional UAE/Gulf expat CV: single column,
  passport-ratio photo top-right as an in-flow flex sibling (no reserved gutter when hidden), a
  labelled two-column PERSONAL DETAILS grid under the header (Nationality, Date of birth, Visa status,
  Availability, Driving licence, Languages — each row a flex row of bold label + value so extractors
  keep them together; collapses to one column with ≤2 rows), then Profile, Core Skills (text lines,
  no chips), Work Experience, Education (degree · field only when the degree text does not already
  contain it; "Attested — body" only with a body), Certifications, Projects. Accent only on headline,
  headings and rules; fallback accent navy `#1E3A5F`. Exports `gulfDetailRows` / `gulfDetailColumns`
  / `gulfDegreeTitle` so the PDF prints identical label/value pairs.
- created: `lib/templates/banner.tsx` — full-width accent header band (page 1 only) with a large
  square portrait and name / headline / contact row in onAccent ink, an essentials strip on
  `accentSoft` under it, then a single-column body: Profile, Work Experience, Skills, Languages,
  Certifications, Education, Projects. Band bleed is done with an unpadded `.cv-print` root and
  re-added body padding (robust against the print block's `padding: 0 !important`). Exports
  `bannerEssentials` / `bannerContactItems` / `bannerEducationTitle` for the PDF.
- edited: `components/pdf/CVDocument.tsx` — `GulfStandardPDFLayout` and `BannerPDFLayout` mirroring
  the live renders section by section (px × 0.75, all density scales, no alpha colours, own
  heading/experience/education blocks). Both in the `SINGLE_COLUMN` padding set. Sections are
  fragments with `minPresenceAhead` on headings because react-pdf ignores it on a first child, which
  orphaned a heading at a page foot in testing.
- edited: `lib/templates/index.tsx` — registry entries (Gulf Standard after ATS Clean, Banner after
  Sandstone), both badged New + ATS-Friendly (single column, in-flow photo, text-only chips), and
  hand-drawn thumbnails.
- edited: `lib/data/preview-profiles.ts` — personas `rashidGulf` (Rashida Khan, Senior Procurement
  Officer, Pakistani, Dubai; renamed from Rashid because the shared headshot is a woman) and
  `nadiaHospitality` (Nadia Haddad, Guest Relations Executive, Lebanese); registered with photo.
- edited: `scripts/capture-previews.js`, `scripts/pdf-smoke.tsx` — ids added (both photo-forward).
- added: `artifacts/template-previews/{gulf-standard,banner}[-nophoto]-preview.png`.
- edited: `ROADMAP.md` (12 shipped), `CLAUDE.md` (template count).
**Notes / risks / follow-up:**
- `scripts/capture-previews.js` cannot launch on this machine: playwright-core 1.61.1 wants
  `chromium_headless_shell-1228` and only build 1234 is in the cache. The PNGs were captured with an
  equivalent direct-Playwright script through the system Chrome channel (same viewport, scale and
  readiness waits). `npx playwright install chromium` restores the pipeline.
- Builder default `photoShape` is "round", so a user who picks Gulf Standard gets a circle until they
  choose Square; the passport frame that defines the template needs "square". Consider a per-template
  default photo shape (small store/registry change).
- DOCX export is template-agnostic and untouched: no band, no two-column details block. Gulf
  Standard's DOCX therefore prints the essentials the generic way.
- The line-based ATS extractor sees two label/value pairs per line in Gulf Standard's two-column
  details grid; each label is still immediately followed by its own value.
- Marketing site: pages + images land in makemycv-site (`content/templates/{gulf-standard,banner}.mdx`,
  `public/templates/*`, new `scripts/import-template-previews.mjs`), on `staging`.
**Suggested commit:** feat(templates): add Gulf Standard and Banner

## [2026-10-24 21:40] PDF export: six verified download defects fixed, operator-level smoke checks

**Goal:** The 2026-10-24 template audit (`docs/template-audit-2026-10.md`, 56 prioritised defects from
one reviewer per template + a skeptic pass + three market-research lenses) found six high-severity
defects that a skeptic could not refute, all in the downloaded PDF — the artefact the user actually
submits. Founder decision: fix these before adding the two new templates (Gulf Standard, Banner) so the
new layouts are written against corrected primitives.
**Files:**
- edited: `components/pdf/CVDocument.tsx` —
  - Alpha colours → opaque hex via `mix()` (react-pdf writes `rgba()` as 8-digit hex and pdfkit
    misparses it as solid neon green): Executive headline rule + photo ring, Exec Split essentials
    chip fill + photo ring, Corporate photo ring, Onyx and Sandstone band borders.
  - Executive: the navy band is a `fixed`, absolutely positioned layer behind the (now transparent)
    sidebar View, so page 2+ no longer starts with a 27pt white notch.
  - Corporate: sidebar contact + personal-details values use `theme.onAccentMuted` instead of the
    base style's hardcoded `#CBD5E1` (invisible on light accents such as Sand); labels one step
    quieter via `mix(onAccent, accent, 0.55)`.
  - Sandstone: PDF language names follow the sidebar ink (`SIDE_TEXT`) like the preview, not `#292524`.
  - Onyx + Sandstone: LinkedIn/website strings step down in size by length (>34 chars → 6.4pt,
    >44 → 5.8pt) like the email line already did, so they no longer run out of the band.
  - Modern: `ModernPDFLayout` rewritten (subagent, rebased, one commit) to mirror `modern.tsx` —
    two-column body (main flex 2: Profile > Experience > Languages > Certifications > Projects;
    150pt aside: Education > Skills), bordered experience cards, chips for skills and essentials,
    live type sizes ×0.75, all density scales. Verified by pdf.js text extraction (column x
    positions, heading order, no overlap). Deliberate deviations are listed in the commit message
    (fixed aside width, display face for the name, flexShrink on dates, cards may split across
    pages with an open box rather than clip).
- edited: `scripts/pdf-smoke.tsx` — renders every template twice (fixture, and the experience list
  tripled as `<id>-long.pdf` so each layout crosses a page break); refuses any `rgba(` in
  CVDocument.tsx.
- created: `scripts/pdf-ops-check.mjs` — inspects the operator list of every smoke PDF with pdf.js:
  fails on the neon-green colour signature and on an Executive band that is not a full-height
  150pt rectangle at the page edge on every page. Chained into `npm run smoke:pdf`.
- edited: `package.json` — `smoke:pdf` chains the operator check.
- created: `docs/template-audit-2026-10.md` — the full audit (scores, defects, themes, research,
  shortlist, recommendation).
**Notes / risks / follow-up:** The audit's 50 remaining medium/low defects are not addressed here;
the biggest cross-cutting ones are the shared PDF primitives (EducationEntry, the "Role | Company"
row, chips flattening to text, density scales on bleed pages) and badge/copy honesty in the registry.
The 1x1 placeholder photo in the smoke fixture prints "Incomplete or corrupt PNG" warnings — known
noise, not a failure. PDF output still cannot be eyeballed from here; the new checks are
operator-level, not pixel-level.
**Suggested commit:** fix(pdf): six verified download defects + operator-level smoke checks

## [2026-10-24 19:05] Review step: customize card reordered, headed "Your call"

**Goal:** Founder, 2026-10-24 (confirmed in chat before editing): the Review page's customize card
should run in the order a person decides things — picture, typeface, colour, then the fine-tuning
sliders — and the card heading should say something warmer than "Design & Font". Chosen heading:
"Your call".
**Files:**
- edited: `components/builder/CustomizePanel.tsx` — card heading "Design & Font" → "Your call"
  (subtitle unchanged); groups reordered to Photo → Font style → Colours → a "Design & Font"
  sub-label over the four sliders (page margins, font size, line height, section spacing). No control,
  label, aria-label or setting key changed; only order and the two headings.
**Notes / risks / follow-up:** Nothing else keys on the old heading text (grep: only docs/changelog
prose). Verified on a production build on the Review step at 1920x908.
**Suggested commit:** feat(review): customize card runs photo → font → colours → sliders under "Your call"

## [2026-10-24 18:45] Builder: CV preview owns the full right column (split shell)

**Goal:** Founder report 2026-10-24: on desktop the live preview wasted space on every side. A first
pass (de566a1, same day) only trimmed the old drawer's gutters — wrong reading. What the founder
wants: the CV owns the whole right-hand column, top of the window to the bottom and out to the right
edge, with the full page visible at once; the controls that were in the way move out of it
dynamically (hover slide-in), and the "Untitled CV · saved on this device" text goes so the score
chip and buttons have the room.
**Files:**
- edited: `components/builder/BuilderShell.tsx` —
  - Shell root gets `.cv-shell`; TopBar + progress strip + bars + MAIN AREA are wrapped in
    `.cv-shell-left`. Below xl the wrapper is `display: contents` (DOM-neutral, same flex column as
    before). At xl+ the shell becomes a row: left column (chrome + scrolling form, its own scrollbar
    now sits at its right edge) beside a full-height `PreviewColumn`.
  - `PreviewColumn` replaces `PreviewDrawer` + `DrawerPreviewBody`. Width is
    `clamp(460px, calc(100dvh * 0.7071), 48vw)` — A4's aspect from the viewport height — so one page
    fills it exactly with no gutter on any side; scale = `min(w / A4_W, h / A4_H)`; the sheet has
    `minHeight: A4_H` so short CVs still read as a page; longer CVs scroll inside the column with the
    scrollbar hidden (`scrollbar-width: none`) so the scale can never oscillate with a scrollbar.
  - Toolbar (template cycler + Fullscreen) is an absolute strip that slides down on `:hover` /
    `:focus-within`; reduced-motion disables the transition. The Fit width / Fit page toggle is gone —
    in an A4-shaped column both modes are the same scale.
  - TopBar: `cvName` prop and the "· saved on this device" label removed (the storage-full error pill
    stays); "Match to a job" / "All templates" labels are `.cv-top-btn-label` spans with `aria-label`
    on the controls, hidden by an `@container (max-width: 1040px)` rule on `.cv-shell-left` so the row
    still fits beside the preview at 1280px.
  - Form column at xl+: `max-width: var(--form-max)` only (no more drawer subtraction).
- edited: `components/preview/PreviewPanel.tsx` — `PreviewGhost` top 27% → 15% (from the first pass;
  still right: the sketch starts under the header stub).
**Notes / risks / follow-up:** `--drawer-w` / `--drawer-gap` in globals.css are now unused by the
builder (kept; harmless). Review step is unchanged (no preview column, left column spans the window).
Mobile/tablet (< xl) DOM and CSS are unchanged by construction. Verified on a production build at
1920x908 and 1280x720; `smoke:builder` not run. If the founder wants the preview wider than A4-shaped
(e.g. a true 50/50 with gutters) that is a one-line change to `--preview-col-w`.
**Suggested commit:** feat(builder): CV preview owns the full right column — A4-shaped split shell, hover toolbar, subtitle dropped

## [2026-10-24 18:10] Analytics: reset GTM data-layer parameters on every push

**Goal:** GTM container version 4 (published 2026-10-24) sends the feedback/engagement events to GA4
through one tag with Data Layer Variables for `stars`, `surface`, `consent`, `source`, `rail`,
`context`, `method`, `format`. The live check showed GTM keeps each key's last value across pushes:
a `tip_click` after a `share_click` reported `method=copy_link`. The transport now resets those keys.
**Files:**
- edited: `lib/analytics.ts` — `track()` pushes `{ event, ...PARAM_RESET, ...params }`; `PARAM_KEYS`
  lists the DLV keys (also `template`, used by the existing cv_export tag).
**Notes / risks / follow-up:** Same change in makemycv-site/lib/analytics.ts (the two helpers mirror
each other on purpose). When a new DLV is added in GTM, add its key to both lists.
**Suggested commit:** fix(analytics): reset data-layer parameter keys on every push

---

## [2026-10-24 16:30] Feedback routes: log the error behind every `server_error`

**Goal:** First production check of the feedback round: `/api/subscribe` answered 500 `server_error`
for every address while `/api/rating` and `/api/ratings/summary` worked. The catch blocks swallowed
the cause, so the Vercel runtime log was empty and Resend-vs-Supabase could not be told apart from
outside. Likely cause at the time of writing: the makemycv.ae domain was still "verifying" in
Resend, so the confirmation send is rejected.
**Files:**
- created: `lib/server/logRouteError.ts` — one `console.error` line: route + error message (max 300
  chars), never the request body, so no email address or quote text reaches the log.
- edited: `app/api/rating/route.ts` (POST + PATCH), `app/api/subscribe/route.ts`,
  `app/api/subscribe/confirm/route.ts`, `app/api/subscribe/unsubscribe/route.ts`,
  `app/api/ratings/summary/route.ts` — call it in the existing catch blocks; responses unchanged.
**Notes / risks / follow-up:** Response bodies stay flat (`server_error`, `expired`, EMPTY) so the
endpoints still leak nothing. After deploy, a failing sign-up shows in Vercel → Logs as
`[api/subscribe] Resend → 403 …` or `[api/subscribe] Supabase POST subscribers → …`. Supabase error
text comes from PostgREST and does not echo the inserted row. tsc 0, lint 11/11.
**Suggested commit:** fix(feedback): log the cause behind server_error in the feedback routes

---

## [2026-10-24 10:30] Feedback loop + consent: one-tap ratings, consented quotes, email opt-in, Consent Mode v2, tip/share tracking

**Goal:** Founder question after the audit: "are we taking any benefit from users who build a CV
and leave?" The answer was no — no rating, no testimonial path, no way to re-contact anyone, no
measurement of tips or shares, and GA4 ran with no consent layer while pinging Google's advertising
hosts. Decisions taken with the founder: one-tap stars (writing is optional), capture emails, store
in Supabase (EU) + send with Resend, region-aware consent banner.
**Files:**
- created: `lib/feedback/rating.ts`, `lib/feedback/subscribe.ts` (+ `feedback.test.ts`, 9 tests) — pure
  parsers and limits; `CONSENT_TEXT_VERSION` is stored with every sign-up.
- created: `lib/server/supabase.ts` (PostgREST over fetch, service key, server-only), `lib/server/email.ts`
  (Resend over fetch; `RESEND_API_URL` override exists only for the local mock), `lib/server/tokens.ts`
  (random tokens, SHA-256 at rest, constant-time compare), `lib/server/cors.ts` (allow-list for www),
  `lib/server/origins.ts`.
- created: `app/api/rating/route.ts` — POST one star → `{id, token}`; PATCH the optional line within 24 h,
  token spent after one use. Per-IP 3/min + 6/day in KV; no IP stored; country = Vercel header, 2 letters.
- created: `app/api/ratings/summary/route.ts` — count, average, human-approved quotes; edge-cached 1 h.
- created: `app/api/subscribe/route.ts` (+ `confirm/`, `unsubscribe/`) — double opt-in; same response for
  new / pending / already-confirmed so the endpoint cannot enumerate; confirm link valid 7 days; unsubscribe
  idempotent, GET and POST (RFC 8058 ready); both land on www/thanks with a message.
- created: `supabase/migrations/20261024_feedback.sql` — `ratings` + `subscribers`, RLS on with NO policies,
  anon revoked; `approved_at` is set by hand in the dashboard, never by code.
- created: `components/feedback/RatingStrip.tsx` — stars → thanks → "Add a line (optional)" with the
  "you may quote me" tick + optional first name/role → email field. Each block hides when its flag is off
  or it was answered (30 days for stars; for good once an address was sent). Mounted in
  `DownloadSupportCard` (after every export) and on the ATS report page.
- created: `lib/consent.ts`, `components/consent/{ConsentBanner,CookieSettingsLink,useClientValue}.tsx` —
  Consent Mode v2: inline default BEFORE GTM (EU/UK/CH denied, elsewhere granted, stored choice wins,
  ad_* always denied), banner with two voices (Accept/Decline vs OK/Opt out), `mmcv_consent` cookie on
  `.makemycv.ae` for a year, GA cookies expired on decline, "Cookie settings" reopens it. Byte-identical
  copies live in the site repo.
- created: `proxy.ts` — stamps `mmcv_geo=eu|row` (30 days) from the Vercel country header; only the bucket
  is stored.
- edited: `app/layout.tsx` (consent default + banner, both gated on GTM_ID), `components/builder/BuilderShell.tsx`
  (Cookie settings in the footer), `components/builder/DownloadSupportCard.tsx` (strip + `support_click`),
  `components/TipJar.tsx` (`tip_click` with rail + context), `components/builder/steps/ReviewStep.tsx` and
  `components/ShareScoreCard.tsx` (`share_click`, UTM-tagged links), `app/resume-checker/report/[reportId]/page.tsx`
  (strip), `.env.example` (SUPABASE_*, RESEND_*, origins, the two NEXT_PUBLIC switches).
**Notes / risks / follow-up:**
- NOTHING is live until Vercel has the env vars: the strip and the forms render only with
  `NEXT_PUBLIC_FEEDBACK=1` / `NEXT_PUBLIC_EMAIL_SIGNUP=1`, and the routes answer 503 without
  `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (+ `RESEND_API_KEY` for email). The Supabase org is on the
  free plan at its 2-project cap, so the project did not get created — founder to free a slot, upgrade, or
  name a host; then apply the migration file.
- GTM: every new event (`rating_submit`, `rating_quote`, `email_subscribe`, `tip_click`, `support_click`,
  `share_click`, `cover_letter_generate`, `cover_letter_export`) needs a Custom Event trigger + GA4 tag
  PUBLISHED in GTM-5H2LMVJT or it goes nowhere. For EU "Decline" to block GA4 entirely (not just cookieless
  pings), add a consent-based trigger exception on the GA4 tag. Turn Google Signals OFF in the GA4 property
  — the privacy policy now says advertising features are off, and the doubleclick/google.ae pings prove it
  is currently on.
- Verified locally against a mock PostgREST + Resend (`_cowork/audit-2026-10/scripts/mock-backend.mjs`,
  `feedback-e2e.mjs`): EU default denied + banner + decline → cookie + consent update + GA cookies cleared;
  ROW default granted; star → row with country, quote with consent and name, token spent; subscribe →
  email with confirm link → confirmed + unsubscribe token → unsubscribe; bad token → expired page; summary
  hides unapproved quotes; CORS allows www only. axe clean on the strip and the banner.
- The quote path is deliberately slow: nothing appears on www until `approved_at` is set by hand AND
  25+ ratings exist (`RatingsProof` on the site).
**Suggested commit:** feat(feedback): one-tap ratings with consented quotes, double opt-in email list,
Consent Mode v2 banner, tip/share/support tracking

---

## [2026-10-24 07:30] WP-9: cover letter v1 — `/cover-letter`, written from a disclosed CV excerpt

**Goal:** Product #2 in CLAUDE.md, planned since May and never built (audit WP-9, recommendation
accepted by the founder). A short UAE-style letter for the role the user is applying to, generated
from their own CV, with the same truthfulness contract as the bullet rewriter and a disclosure that
makes it the first — and only — feature to send CV text to a server.
**Files:**
- created: `lib/coverLetter/payload.ts` (+ `payload.test.ts`, 5 tests) — THE place that decides what
  leaves the browser: first name, headline, summary, latest non-blank role (title, company, period,
  ≤4 bullets ≤300 chars), ≤12 skill names, visa + availability. No contact details, photo, education,
  certifications or languages. Client builds it, server re-parses and re-clips it (`parseCoverLetterRequest`),
  and a CV with no role/summary/skills is rejected before any AI call.
- created: `app/api/cover-letter/route.ts` — Haiku 5.5, `CLAUDE_EFFORT`, per-IP 6/24h + 2/60s
  (`mmcv_cl_*`), 1 spend unit, retry-once, fence-tolerant JSON parse, `normalizePlaceholders` on the
  way out. System prompt: only facts from the excerpt, `{{number}}` where a figure would help, 3
  paragraphs, 150–230 words, no clichés, first name sign-off.
- created: `hooks/useCoverLetter.ts` — fetch + the shared RATE_LIMITED/OTHER error shape.
- created: `components/coverletter/CoverLetterPanel.tsx` — company / job title (required), hiring manager
  and job ad (optional, ad collapsed behind a button), the disclosure box listing exactly what will be
  sent (computed from the live excerpt), result with `PlaceholderText` highlighting, Edit toggle, Copy
  and Download .docx both disabled while a placeholder remains, empty-CV guide. Prefills the job title
  from `jdTarget` and, when arriving from JD Match, title + pasted ad via a tab-local
  `sessionStorage` seed (`stashCoverLetterSeed`). `track("cover_letter_generate" | "cover_letter_export")`
  with enum params only.
- created: `lib/coverLetter/docx.ts` — `exportCoverLetterDocx`: name + contact line + date + company +
  "Re: title" + paragraphs, assembled in the browser (contact details never went to the server).
- created: `app/cover-letter/page.tsx` — noindex, same shell as `/jd-match`.
- edited: `components/builder/steps/ReviewStep.tsx` — "Write a cover letter" next to "Tailor to a job".
- edited: `components/jdmatch/JdMatchPanel.tsx` — one-line peer nudge under the score ("Did you know?
  … Write it →") that seeds the cover letter page. The CV still never leaves JD Match.
- edited: `lib/server/spendGuard.ts` — comments count five AI routes.
- edited: `CLAUDE.md` — product #2 marked shipped, route map, privacy section names the excerpt and the
  three places to update if it widens; axe + PDF-font notes.
- edited: `ROADMAP.md` — 2026-10 shipped block extended (WP-6…WP-9).
- sibling repo: `makemycv-site/app/privacy/page.tsx` — AI-features paragraph names the cover letter
  writer and lists the excerpt (committed there).
**Notes / risks / follow-up:** End-to-end verified against `next start`: the request body carries only
the excerpt keys (no email/phone), a 145-word letter came back whose every figure (8 years, 18%,
3 warehouses, team of 12, zero HSE, 24 months) exists in the fixture CV, a `{{number}}` run blocked
copy/download until edited, and the .docx opened with name, company, "Re:" line and body. Not done in
v1: tone/length options, PDF export of the letter, LinkedIn message (product #3). The limiter is
deliberately tight (6/day) — raise it once real usage shows the spend. The `/cover-letter` page is
`noindex`; add it to the www navigation/product copy only after a few real letters have been read.
**Suggested commit:** feat(cover-letter): v1 — letter written from a disclosed CV excerpt with
{{number}} placeholders, copy/.docx export, Review + JD Match entry points

---

## [2026-10-24 06:10] WP-8: PDF export embeds the real typefaces, carries metadata, stops violating the CSP

**Goal:** Audit F08 / F28 / F29. Every PDF rendered in Helvetica regardless of the "Design & Font" choice
(Inter / Bricolage / Instrument Serif existed only on screen), the file had no Title/Author, and each
export logged a CSP violation because yoga-layout fetches its WebAssembly from a `data:` URL.
**Files:**
- created: `public/fonts/pdf/{inter,bricolage}-{400,700}.ttf`, `instrument-serif-400{,-italic}.ttf` —
  static instances cut from the app's own variable woff2 files with fontTools (every axis pinned:
  Bricolage `opsz` 14 = its text optical size; name records rewritten). `fontkit` cannot read woff2
  or variable fonts, so this is the only form @react-pdf can embed. ~48–66 KB each, loaded lazily on
  the first export only.
- created: `lib/pdf/fonts.ts` — `registerPdfFonts()` (browser-only, idempotent), `pdfFontPair()`
  (regular/bold family names or the Helvetica pair as fallback), `pdfFontsReady()`.
- edited: `components/pdf/CVDocument.tsx` — `buildStyles(theme, fonts)` and every layout take the font
  pair; the 34 inline `"Helvetica-Bold"` uses become `fonts.bold` + `fontWeight: 700`; `ProPdfHeading`
  and `OnyxHeading` take `fonts`; `<Document title author subject language>` set from the CV.
- edited: `hooks/useDownloadCV.ts` — registers the fonts before rendering.
- edited: `next.config.ts` — `data:` added to `connect-src` with a comment on why it widens nothing.
**Notes / risks / follow-up:** Verified with pdf.js over the exported files: `sans` embeds
`Inter-Regular`, `display` embeds `BricolageGrotesque-Regular`, `serif` embeds `InstrumentSerif-Regular`;
Title "First Last — CV", Author set; 0 CSP console messages; text extraction intact (ATS-safe).
Subsetting is on (react-pdf default) so file sizes stay ~10–13 KB. Route-scoped font loading (F29) was
NOT done: `--cv-font-*` tokens are defined on `:root`, so moving the faces off the root would restyle
the CV. If `app/fonts/*.woff2` ever change, regenerate the TTFs (fontTools + brotli; script in the
audit folder's history) — a mismatch is cosmetic, not breaking, because `pdfFontPair` falls back to
Helvetica when registration fails.
**Suggested commit:** feat(pdf): embed Inter/Bricolage/Instrument Serif, set document metadata, allow
yoga's data: fetch in the CSP

---

## [2026-10-24 05:40] WP-7: accessibility pass — labels, skip link, roving step beads, contrast, axe in the smoke

**Goal:** Audit findings F07, F09, F12, F13, F15 (`_cowork/audit-2026-10/06-REPORT.md`): the Headline
field had no accessible name, there was no skip link on a page whose top bar + 10 step beads precede
the form, every step bead was a tab stop, the faint text token failed AA, the photo "Change" button
was ~20px tall, and two CV templates put the candidate's name in an `<h1>` under the page's own
`<h1>`. Nothing enforced any of this, so the builder smoke now runs axe-core.
**Files:**
- edited: `components/forms/Field.tsx` — `htmlFor` prop so a label can point at a control when
  `children` is not a single element (Headline = input + chip).
- edited: `components/builder/steps/PersonalStep.tsx` — Headline input gets `id` + `htmlFor`.
- edited: `components/builder/BuilderShell.tsx` — "Skip to the form" link (`.ff-skip-link`, visible on
  focus) before the top bar; `<main id="builder-form" tabIndex={-1}>` as its target.
- edited: `components/builder/StepBeads.tsx` — roving tabindex: one tab stop, Arrow/Home/End move
  between beads.
- edited: `components/builder/PhotoUpload.tsx` — "Change" button meets the touch-target floor.
- edited: `lib/templates/classic.tsx`, `lib/templates/modern.tsx` — name heading is `aria-level={2}`
  (visual unchanged; the document outline no longer has two h1s). CV output otherwise untouched.
- edited: `app/globals.css` — `--ff-faint` #A6ADA4 → #656C63 (4.7:1 on the selected-card tint, 5.4:1 on
  white); `.ff-skip-link`; new `--brand-gold-text` (#B38A3C, 3.2:1) for the wordmark only.
- edited: `components/Logo.tsx` — wordmark 700 weight + `--brand-gold-text` for ".ae" (2.6:1 before).
  The logo mark and every gold fill keep `--brand-gold`. The site's Logo still uses 600/#C49A48;
  copy this change there when the site gets its own axe pass.
- edited: `components/builder/steps/ReviewStep.tsx` — `TemplateCard` rebuilt as a stretched-button
  card: the thumbnail (a scaled render of the real template, links included) is `inert` and no longer
  inside the clickable element; a transparent `<button aria-pressed>` covers the card and the preview
  button sits above it as a sibling. Fixes axe `nested-interactive` ×10.
- edited: `components/resume-checker/UploadDropzone.tsx` — helper text slate-500/400 → slate-600 on the
  tinted dropzone.
- edited: `scripts/builder-smoke.mjs` — axe-core pass (serious/critical fail the run) on the personal,
  experience and review steps, the checker upload and JD Match; `[inert]` excluded.
**Notes / risks / follow-up:** The CV templates' own `text-slate-400` dates are 2.6:1 — deliberately
left alone (ATS output unchanged) but worth a founder call: a slightly darker date colour in the
templates would pass and is invisible to ATS. `inert` needs React 19 (present). `npm run smoke:builder`
is all-PASS at 1440×900; mobile widths are not axe-scanned yet.
**Suggested commit:** fix(a11y): label Headline, skip link, roving step beads, AA contrast, un-nest
template cards; axe in the builder smoke

---

## [2026-10-24 04:10] WP-6 (app half): docs drift fixed, Sentry options, stray file

**Goal:** The audit (F11) found the roadmap still listed "merge stagingmmc → main" as blocking (PR #21
shipped it on 2026-10-09) and a `storeVersion` item that the migrator had already superseded; two
cowork notes outside the repo still said the site's production branch was `preview`.
**Files:**
- edited: `ROADMAP.md` — stale merge item removed; store item rewritten to what is actually missing
  (failure notice + migration fixture test); new "2026-10 — Audit fixes" shipped block; a post-deploy
  GA4 verification item added.
- edited: `next.config.ts` — Sentry's deprecated top-level options moved under `webpack`.
- deleted: `public/OG_IMAGE_NEEDED.txt` — the OG image it asked for has existed since 2026-08-02.
- outside this repo: `_cowork/memory.md` and `_cowork/PENDING-FEATURES.md` now open with a
  HISTORICAL banner pointing at ROADMAP / DECISION_LOG / the audit.
**Suggested commit:** chore: roadmap reflects shipped work; Sentry webpack options; drop stale OG note

---

## [2026-10-24 03:30] WP-2: builder ↔ checker round trip — UAE essentials parse, map to select options, survive import; checker takes DOCX; DOCX export prints the UAE line

**Goal:** Audit findings F17 and F24 (`_cowork/audit-2026-10/06-REPORT.md`). A CV built here and run
through its own checker was told it had "No availability or notice period" and "No UAE driving
licence" (its only two errors) because the templates print all four essentials on ONE line
("Visa: Employment visa · Available: 30 days notice · DL: Light Vehicle · Nationality: …") and the
parser only matched a label at line start. "Fix in Builder" then wrote that whole line into
`personal.visaStatus`, the UAE step's select showed nothing, and every template printed the garbage.
Separately, the checker rejected DOCX although the DOCX adapter had existed since June, and the
Word export omitted the UAE line entirely.
**Files:**
- created: `lib/data/uaeOptions.ts` (+ `uaeOptions.test.ts`, 15 tests) — the visa / availability /
  licence option lists and conservative normalisers ("1 month" → "30 days notice", "husband's
  sponsorship" → "Family sponsorship", "LMV" → "Light Vehicle"; a bare "Valid" licence or
  "Negotiable" notice maps to nothing — detect, never assert).
- edited: `lib/importers/textParser.ts` — `harvestUaeFields` splits compound lines on · • | before
  matching; label aliases for what the templates print (`Available`, `DL`, `Notice`, `Driving
  License`); values go through the normalisers; anything unmappable is returned as a leftover and
  surfaces in `unplaced` (the review screen's "We couldn't place this") instead of a field.
  The Claude checker path uses the same harvester for UAE fields, so the report benefits too.
- edited: `components/builder/steps/UAEEssentialsStep.tsx` — the three selects render from the
  shared option lists, so parser and UI can never disagree on vocabulary.
- edited: `components/import/MappingReview.tsx` — header now lists the UAE details that were read
  ("UAE details found: Visa: … · Available: …") or says none were found; the old "We can't read
  visa status…" line is gone.
- edited: `lib/importers/docxAdapter.ts` (exported `extractDocxTextInBrowser`),
  `components/resume-checker/UploadDropzone.tsx` — the checker accepts `.docx` (old `.doc` gets a
  "save as .docx" message); copy "PDF or DOCX · max 5MB"; `app/resume-checker/page.tsx` step +
  formats FAQ updated.
- edited: `lib/utils/docxExport.ts` — prints the same UAE essentials line as every template and
  the PDF, right under the contact line. The round-trip test found the Word export had never
  included it.
- created: `__fixtures__/builder-classic-export.txt` — pdf.js line reconstruction of a PDF the
  builder produced. `scripts/parser-fixtures.test.cjs` gains a round-trip block plus inline cases
  for spaced colons / pipes, unmappable values → unplaced, and common phrasings; the two
  `word-export-uae` assertions now expect option values instead of raw strings.
**Notes / risks / follow-up:**
- Verified on a prod build (Playwright, `pw/wp2-verify.mjs`, `pw/wp2-docx.mjs`): PDF import →
  store `{Employment visa, 30 days notice, Light Vehicle, Pakistani}` and the selects show them;
  DOCX export → checker report "ATS Essentials 100%", no false flags → Fix in Builder → same four
  values. `npm test` 191/191, lint at cap, `smoke:builder` green.
- A CV whose visa line we cannot map now shows that line under "We couldn't place this" and
  leaves the select empty — previously it printed the raw text on the CV. That is the intended
  trade: nothing unverifiable is asserted on a document that goes to an employer.
- Templates other than Classic print the chips in their own order/separators; all use
  `getEssentialChips`, so the labels are the same. The parser fixture covers the Classic/PDF form.
**Suggested commit:** fix(parser): read the builder's own UAE essentials line, map to select options, accept DOCX in the checker

---

## [2026-10-24 02:45] WP-4: AI suggestions can no longer invent figures — placeholders the user must fill

**Goal:** Audit finding F31 (`_cowork/audit-2026-10/06-REPORT.md`), reproduced in the UI: for a role
with two real bullets and no numbers, "Suggest bullets with AI" offered "cutting stock discrepancies
by 22%", "Directed operating budget of AED 4.5M, achieving 9% cost savings", "order accuracy from 91%
to 98%", "team retention by 30%" as one-tap inserts. The prompt literally said "use realistic
estimates if not provided". That contradicts every invariant the later features protect
(rewrite-bullet, evidence detection, the credential guard) and UAE application claims are checkable.
**Files:**
- created: `lib/ai/placeholders.ts` (+ `placeholders.test.ts`, 10 tests) — the `{{number}}`
  contract: detect / count / split / normalise ([X], {{ metric }} fold into the one token).
- created: `components/ai/PlaceholderText.tsx` — renders text with every unresolved placeholder
  highlighted, plus the one-line hint used everywhere.
- edited: `app/api/ai-improve/route.ts` — bullets/summary prompts rewritten to the rewrite-bullet
  contract (only facts from the input; write `{{number}}` where a figure belongs; never a real
  number that is not in the input). Skills prompt: name a product only if the experience names it,
  never suggest certifications. Results are normalised server-side.
- edited: `components/builder/steps/ExperienceStep.tsx` — `SuggestionBullet` opens in edit mode
  when a placeholder is present; Accept is disabled (and `acceptSuggestion` refuses) until every
  placeholder is replaced; a pencil lets the user edit any suggestion before accepting.
- edited: `components/AIResultsModal.tsx` — bullet cards with placeholders start in edit mode and
  "Apply Selected Bullets" is disabled while a selected card still has one; "Use This Summary" is
  disabled while the chosen variation has one; subtitles explain the rule.
- created: `scripts/ai-eval.mjs` — MANUAL eval (spends budget): posts figure-free roles and counts
  numeric literals the input did not contain.
**Notes / risks / follow-up:**
- Eval against this build: 3 runs (2 bullets, 1 summary; then the per-IP window), 11 generated
  items, **0 invented numeric literals, 12 placeholders emitted**. Before the change the same
  fixture produced four invented metrics in one call.
- UI verified with a mocked `/api/ai-improve` response (Playwright): placeholder suggestion → Accept
  disabled + hint; after replacing `{{number}}` with a real value → Accept enabled, bullet stored
  without any token; summary modal: "Use This Summary" disabled on a placeholder variation,
  enabled on a clean one.
- Company names from the input may still be echoed ("…at Example Logistics LLC") — that is input,
  not invention. Years of experience are now a placeholder unless the input states them.
**Suggested commit:** fix(ai): suggestions write {{number}} placeholders instead of inventing figures

---

## [2026-10-24 02:05] WP-3: the first click on Continue no longer vanishes; last keystrokes are no longer dropped; toasts replace instead of stacking; builder smoke script

**Goal:** Audit findings F01, F02, F03 (`_cowork/audit-2026-10/06-REPORT.md`). On the Summary
step a <30-word summary made the first click on "Continue →" do nothing: the length warning was
inserted on blur, 24 px of layout shift landed between mousedown and mouseup, and the click was
lost — reproducible 3/3, invisible to every existing test. The Experience step's role card folded
itself on blur (−219 px). "Section done ✓" toasts stacked four high over the skills chips.
**Files:**
- edited: `components/FieldError.tsx` — new `reserve` prop keeps the helper line's height when
  there is no message, so a blur-time message cannot move what is below it.
- edited: `components/builder/steps/SummaryStep.tsx` — the length warning now updates from the
  debounced `watch` while typing (and still on blur); `FieldError` is rendered with `reserve`.
- edited: `components/builder/steps/ExperienceStep.tsx`, `EducationStep.tsx` — entry cards no
  longer fold on blur (`complete`/`onAutoCollapse` removed from `ExpandRoleCard`). The Education
  one was caught by the new smoke script on its first run, not by the audit. Cards still fold via
  the header, "Add another", and when another card opens.
- edited: `lib/store/uiStore.ts` — `pushToast` replaces a visible action-less toast of the same
  tone instead of stacking, and caps the queue at two; action (Undo) toasts are never displaced.
- edited: all eight form steps (`PersonalStep`, `UAEEssentialsStep`, `SummaryStep`, `ExperienceStep`,
  `EducationStep`, `LanguagesStep`, `CertificationsStep`, `ProjectsStep`) — **the debounced
  form→store write is now flushed on unmount instead of cancelled.** The cleanup used to
  `clearTimeout` the pending 250 ms write, so pressing Continue / Enter / a step bead right after
  the last keystroke silently dropped that keystroke (the whole field, when autofill or paste set
  it in one go). The smoke script's first run lost "Personal Info", "Work Experience" and
  "Education" entirely this way. A `flushRef` holds the pending commit; cleanup runs it.
- created: `scripts/builder-smoke.mjs`; edited `package.json` (`smoke:builder`) and `CLAUDE.md`
  (checks list + the layout-on-blur rule). Drives the real builder against `next start`, clicks
  Continue ONCE per step with a field still focused, asserts the URL moved, asserts the Review
  step shows no amber box for a complete CV, and asserts a PDF downloads. Not a `test:*` script
  on purpose — `npm test` must stay runnable without a server.
**Notes / risks / follow-up:** `Field.tsx`'s own invalid-message line can still appear on blur
for required fields; that case already blocks submission with a visible red message, so it was
left alone — reserve a line there too if a swallowed click is ever reported on Personal.
**Suggested commit:** fix(builder): keep layout stable on blur so one click on Continue always works

---

## [2026-10-24 01:40] WP-5 (app half): Review step warns only about required sections; checker timing copy matches reality

**Goal:** Audit findings F05, F04, F18 (`_cowork/audit-2026-10/06-REPORT.md`). The Review step
showed an amber "MISSING SECTIONS" box listing Certifications and Projects on a CV scored
"Strong" — contradicting the house rule that only required things may warn — and still said
"All six export as real text" with ten templates. The checker promised "about 30 seconds" while
a one-page CV measured 38 s, so the "taking a moment" phase fired on every run.
**Files:**
- edited: `components/builder/steps/ReviewStep.tsx` — `incomplete` split into `missingRequired`
  (amber box, unchanged styling) and `optionalEmpty` (neutral "Optional — add if relevant:" chips
  that still jump to the step); template count now reads `templates.length`.
- edited: `app/resume-checker/page.tsx` — every "about 30 seconds" → "about a minute" (title,
  OG/Twitter descriptions, hero, example caption, final CTA). Formats FAQ untouched (WP-2 changes it).
- edited: `components/resume-checker/UploadDropzone.tsx` — phase timers 2.5/6/12 s → 4/14/45 s so
  "Still working…" only appears when a run is genuinely slow.
**Notes / risks / follow-up:** The site half (marketing claims, same-tab CTAs, timing copy) is in
`makemycv-site` on `staging`, same date. The parser round-trip fix that made the checker flag a
builder-made CV is WP-2, not this entry.
**Suggested commit:** fix(review): warn only about required sections; align checker timing copy

---

## [2026-10-24 01:10] WP-1: GA4 hits were blocked by the app CSP — fixed, and CSP violations now reach Sentry

**Goal:** The Oct-2026 audit (`_cowork/audit-2026-10/06-REPORT.md`, finding F23) found that
app.makemycv.ae has sent **zero** GA4 collect requests since GTM was added on 2026-08-10. The
CSP `connect-src` listed `https://*.analytics.google.com`, and a CSP wildcard never matches the
apex host — but GA4 posts to the apex `https://analytics.google.com/g/collect`, and with Google
signals also to `www.google.com` and `stats.g.doubleclick.net`. gtm.js and gtag.js loaded, so
Tag Assistant looked healthy while `cv_export`, `builder_start`, `builder_step` and the import
events never left the browser. This restores the north-star measurement.
**Files:**
- edited: `next.config.ts` — connect-src now lists the GA4 apex hosts and the Google-signals
  hosts alongside the regional wildcards, with a comment explaining the wildcard trap.
- edited: `instrumentation-client.ts` — `securitypolicyviolation` listener reports the first 3
  violations per page to Sentry (directive + blocked host only; no bodies, no CV content), so
  the next silent block is visible instead of invisible.
- edited: `app/layout.tsx`, `.env.example` — comments no longer claim the tag "works" once it
  loads; they point at the connect-src requirement and at GA4 Realtime as the only real check.
**Notes / risks / follow-up:**
- Verify after deploy from PRODUCTION: load /builder, confirm ≥1 `…/g/collect` request returns
  204/200 and the console shows no CSP violation; download a PDF and watch `cv_export` in GA4
  Realtime. Tag Assistant cannot see a refused POST.
- Verified locally: typecheck + lint green; a prod build serves the new header and a page-side
  `fetch` to analytics.google.com is no longer refused (audit script `pw/csp-check.mjs`).
- The GTM container still needs a Custom Event trigger + GA4 Event tag for each `track()` name
  (`cv_export`, `builder_start`, `builder_step`, `cv_import`, `cv_import_failed`) — that part
  lives in GTM, not in this repo, and could not be verified from code.
**Suggested commit:** fix(analytics): allow GA4 collection hosts in CSP and report CSP violations to Sentry

---

## [2026-10-10] Claude model: Haiku 4.5 → Haiku 5.5 on all four AI routes

**Goal:** Move the AI features (ai-improve, JD match, bullet rewrite, resume-checker parse)
to Claude Haiku 5.5 (`claude-haiku-5-5`, released 2026-10-07). List price is about 10x lower
than `claude-haiku-4-5-20251001` ($0.10/$0.50 vs $1/$5 per MTok, for prompts under 100K tokens).
**Files:**
- created: `lib/server/anthropic.ts`. It holds `CLAUDE_MODEL`, `CLAUDE_EFFORT` and
  `responseText()`, so the next model bump is a one-line change.
- created: `lib/server/anthropic.test.ts`, 5 tests.
- edited: `app/api/ai-improve/route.ts`, `app/api/jd-match/route.ts`,
  `app/api/jd-match/rewrite-bullet/route.ts` and `lib/resumeChecker/parse.ts`. Each one
  now uses the shared model ID, sends `output_config: { effort: "low" }`, reads text blocks
  by type and not `content[0]`, and doubles `max_tokens`
  (1024→2048, 1024→2048, 512→1024, 4096→8192).
- edited: the stale max_tokens comments in the routes and `lib/server/spendGuard.ts`, the
  `.env.example` comment, and the cost section of `docs/resume-checker-smoke-test.md`.
**Notes / risks / follow-up:**
- **Why it is not just an ID swap.** Haiku 5.5 thinks by default, so a response can start
  with a `thinking` block that has empty text. With the old `content[0].text` read, every
  route would have quietly dropped to its fallback: the heuristic parser, a "couldn't read"
  error, or an empty rewrite. Thinking tokens also count toward `max_tokens`, and the new
  tokenizer counts ~30% more tokens. That is why `max_tokens` was raised and effort set to `low`.
- `temperature`/`top_p`/`top_k` and assistant prefill now return a 400. None of the routes
  send them, so don't add them.
- A refusal (`stop_reason: "refusal"`) comes back as empty text. The existing "unparseable"
  paths handle it, and Haiku 5.5 has no server-side fallback.
- **Not live-tested from here.** Typecheck, lint (11/11) and `test:unit` (405/405) pass.
  Exercise all four features on the stagingmmc preview before merging to main. Watch Sentry
  and the parse `usedFallback` rate for a rise.
- The spend-guard units are unchanged. Real cost per unit drops roughly 5x, so
  `AI_DAILY_GLOBAL_CAP` could be raised once real usage numbers are in.
**Suggested commit:** feat(ai): migrate Claude routes to claude-haiku-5-5

---

## [2026-10-10] CLAUDE.md: changelog rule, commands, route map

**Goal:** Close gaps that made new Claude Code sessions rediscover things: the changelog rule
was not written down anywhere in CLAUDE.md, and nothing said how to run a single test file.
**Files:**
- edited: `CLAUDE.md`. It adds the standard header line and the COWORK_CHANGELOG rule under
  the branch workflow. A new "Sibling repo and route map" section names `../makemycv-site` as
  the design source of truth and lists the app's routes and APIs. The Checks section gains
  `dev`, `tsc --noEmit`, how to run one unit test file, how test suites are discovered, and
  what CI does.
**Notes / risks / follow-up:** Docs only. The header comment in `scripts/run-all-tests.mjs`
still says "failing fast", which contradicts its own no-fail-fast code below it.
**Suggested commit:** docs(claude): changelog rule, single-test command, route map

---

## [2026-09-18] Skills step: paste a list, get separate skills

**Goal:** Fix a real defect. The Skills search box strips commas and line breaks as you type
(`sanitizeSkillLive`), so pasting "Excel, SAP, Negotiation" from an old CV or LinkedIn added
ONE skill named "Excel SAP Negotiation", and it printed on the CV that way.

**Files:**
- created: `lib/skills/paste.ts`, which does the splitting and planning. Pure, with no network
  and no AI. It splits on `, ; | tab newline` and bullet glyphs, but never on `/` (CI/CD) or
  on commas inside parentheses, which become `/`. It strips bullets, numbering, `Label:`
  prefixes and "etc.". It keeps the user's wording and never rewrites an alias to our
  canonical name. Duplicates are caught by name and by bank alias ("SFDC" when "Salesforce"
  is held). **Licences are never added directly**: they come back for the existing "I hold
  it" guard. Lines over 50 chars or 6 words are reported as too long, not added. At most
  30 skills are added per paste, and the rest are listed.
- created: `lib/skills/paste.test.ts`, 19 tests, including negative tests for guard bypass
  and sentences.
- edited: `components/builder/steps/SkillsStep.tsx`. It adds an `onPaste` on the search box,
  and a single-term paste behaves as before. The whole batch is added in one write. A
  dismissible `role="status"` summary accounts for every piece: added, already listed,
  too long, over limit, and licences with a tap-to-confirm button each. The hint line now
  mentions pasting.

**Verified** against a production build in a browser. "Excel, SAP, Negotiation" became 3
skills. A single term was not intercepted. A messy CV paste (heading, bullets, duplicate
"excel", "Microsoft Office (Word, Excel)", CFA, a sentence, "etc.") added exactly 3, with
categories. It reported the duplicate and the skipped line, and held CFA back. Tapping CFA
opened the guard, and "I hold it" added it and removed the button. The live preview
updated. No render loop: 60fps while idle. tsc clean · lint 11/11 · tests green ·
`smoke:pdf` ok · build green.

**Notes / risks / follow-up:**
- Not checked visually at 375px. The summary is a wrapping block with no fixed widths.
- No analytics event for paste. Add `skills_paste {added, skipped}` later if the funnel
  shows Skills is where people drop.

**Suggested commit:** feat(skills): paste a list and get separate skills

---

## [2026-09-18] Mid-funnel analytics: builder_start, builder_step, cv_import, cv_import_failed

**Goal:** Prompt 3 of the 18 Sep handover. `cv_export` was the only event in the app, so
~1,500-2,000 visitors vs 10 exporters in 28 days had no visible drop-off point. These four
events give a start → step → export funnel and show whether CV import works.

**Files:**
- edited: `lib/analytics.ts` — new `trackOncePerSession(key, event, params)`: sessionStorage
  flag (survives reloads) + module-level Set (covers blocked storage and Strict Mode
  double effects). Keys are namespaced `mmcv_evt_*`.
- edited: `components/builder/BuilderShell.tsx` —
  `builder_step {step_number 1-10, step_id}`: effect on `stepId`, once per step per session
  (furthest-reached). Keyed on `stepId`, not `onStepChange`, because browser Back/Forward
  changes the URL step without calling `goToStep`.
  `builder_start` (no params): first `data` reference change after hydration, once per
  session. Opening the builder without editing does not count.
  `cv_import {file_type pdf|docx, merge_mode replace|merge, sections_filled 0-7}` in
  `handleImportConfirm`: confirmed imports only, not parses the user cancels.
  `cv_import_failed {file_type, error_reason corrupt-file|empty-text|unknown}` in the
  `handleImport` catch.
- edited: `components/builder/ImportFromReportBanner.tsx` — same two events for the
  ATS-report path, `file_type: "ats_report"`; failure reasons `report-expired` |
  `fetch-failed` | `no-cv-data` | `network`.
- edited: `lib/importers/fieldMapper.ts` — `countSectionsFilled()` extracted from
  `handleImportConfirm` so the toast and both import paths count sections the same way.

**Verified** against a production build (`next start`) in a real browser, reading
`window.dataLayer`: step 1 fires on mount; `builder_start` fires once after the first
keystroke and not on later keystrokes or after a reload; steps 2 and 3 fire once each;
Back ×2 / Forward fire nothing; reload on step 3 fires nothing; moving to step 4 after the
reload fires only step 4. Broken `.pdf` → `cv_import_failed {pdf, corrupt-file}`.
Generated text PDF → no event at the parse/review stage, then `cv_import {pdf, replace, 4}`
on confirm, which matches the "Imported 4 sections" toast. Unknown report ID →
`cv_import_failed {ats_report, report-expired}`. `tsc --noEmit` clean · lint 11/11
(unchanged) · 170 tests passed · `smoke:pdf` exit 0 · build green.

**Notes / risks / follow-up:**
- All four events are silent no-ops until GTM has matching Custom Event triggers and GA4
  Event tags **published**. Register the GA4 custom definitions first; GA4 does not backfill.
- Not verified: a successful ATS-report import (it needs a real report in KV) and the DOCX
  path. Both use the same `track()` calls as the verified paths.
- Switching template mutates `data.settings` and so counts as a `builder_start`.
- A deep link straight to `?step=review` records step 10 without steps 1-9. That is accurate
  but shows up as a gap in the funnel.
- `form_start` (GA4 enhanced measurement) fires once per step form (9 forms), so it is
  not a start count. Use `builder_start`.

**Suggested commit:** feat(analytics): mid-funnel builder and import events

---

## [2026-09-18] Post-export tip modal replaced by an inline support card

**Goal:** Prompt 2 of the 18 Sep handover. The handover asked for a new post-export
support card; Step 0 found one already shipped as `DownloadTipModal`, so the real work
was converting it from a full-screen modal to an inline card rather than adding a second
ask on the same trigger (which would have made three prompts off one export: success
toast + modal + card).

**Files:**
- created: `components/builder/DownloadSupportCard.tsx` — in-flow strip, `role="status"`,
  ff-accent tokens, one `SUPPORT_URL` text link, 48px dismiss target. No localStorage, no
  timers, no suppression; frequency is the parent's business.
- deleted: `components/DownloadTipModal.tsx` — `BuilderShell.tsx` was its only code
  consumer.
- edited: `components/builder/BuilderShell.tsx` — import swap; `downloadTipOpen` →
  `supportCardOpen`; `runDownload` re-arms the card at entry and opens it synchronously in
  the existing `kind !== "json"` success block; card mounted after the error bar; modal
  mount removed.
- edited: `components/TipJar.tsx` — comment at :85 referenced the deleted modal as a
  cross-surface size constraint; corrected, no code change.
- edited: `DECISION_LOG.md` — records the two reversals (no suppression; link to
  `/support` instead of Ko-fi/PayPal direct).

**Notes / risks / follow-up:**
- **`cv_export` is untouched.** Still fires once, after the await, non-JSON only,
  `BuilderShell.tsx` success block. Not moved, not duplicated.
- **The card now shows on EVERY successful export** — no 90-day window, no session flag.
  This reverses DECISION_LOG 2026-05-31 and the handover's own "once per browser, ever".
  Abdullah's explicit call on 2026-09-18. Watch for nag complaints.
- Verified: `npx tsc --noEmit` clean; `npm run lint` still **exactly 11 warnings, 0
  errors** (cap is 11, zero headroom); `npm run build` green; `npm test` 170 passed, 0
  failed; `npm run smoke:pdf` exit 0. The "Incomplete or corrupt PNG file" lines in the
  smoke output are **pre-existing** — 18 of them on a stashed clean baseline too — and the
  smoke script imports only `components/pdf/CVDocument` and `lib/types/cv`, neither of
  which this change touches.
- **Verified in a browser against the production build** (`next start`, not dev): card
  appears after export on both the TopBar and ReviewStep paths and on the "Export anyway"
  route; dismiss hides it; a second export brings it back; a JSON backup produces neither
  the card nor a `cv_export` event; `cv_export` fired exactly once per PDF export with
  `{format:"pdf", template:"classic"}`.
- **Card height measured, not estimated:** 59.3px at 320 / 360 / 375 / 414px, link visible
  at all four. The first draft opened with "Downloaded." and spilled to 3 lines (78.6px) at
  320 and 360px — both real Android widths — so the prefix was cut. The copy length is
  therefore load-bearing; re-measure before lengthening it. There is a comment in the
  component saying so.
- **Still unverified:** (a) the export-failure path — the card sits after the `await` inside
  the existing `try`, so a throw skips it exactly as it already skips `track()`, but I did
  not force a real failure; (b) a byte-level PDF comparison against pre-change output.
  Nothing in this change touches the PDF path (`smoke:pdf` imports only
  `components/pdf/CVDocument` and `lib/types/cv`), but the comparison is still worth doing.
- `docs/ux-audit-2026-06.md` still names `DownloadTipModal.tsx` in ENG-13 / ENG-18 / UI-1.
  Left as-is: it is a dated audit record, not live documentation.

**Suggested commit:** feat(builder): replace post-export tip modal with an inline support card

---

## [2026-08-20 10:30] Dead-weight removal + ROADMAP rebuilt from git history

**Goal:** close the four ROADMAP cleanup items, delete code and tokens with zero
consumers, and make ROADMAP.md true again — it was last updated 2026-04-19 while
100+ commits shipped, so its "must do next" was already done twice and its
backlog still listed JD Match, AI bullet improvement, a 5th template and
thumbnail generation as unstarted work. All four are shipped.

**Files:**
- deleted: `lib/resumeChecker/storage.ts` legacy KV adapter (~90 lines —
  `MaybeLegacy*` types, `upgradeScore`, `upgradeStored`, `gradeFromTotal`). It
  re-shaped pre-2026-06 reports on read; entries have a 24h TTL, so nothing it
  could upgrade has existed for ~2 months. `getReport`/`devGet` now return the
  stored value directly.
- edited: `lib/resumeChecker/types.ts` + `lib/scoreEngine.ts` — deprecated
  aliases `ScoreCategory.category/.label` and `ScoreReport.status/.issueCount`
  removed, along with the writes that fed them.
- edited: `app/resume-checker/report/[reportId]/page.tsx` (`cat.category` →
  `cat.id`) and `lib/scoreEngine.test.ts` (dropped the assertion that only
  checked the removed alias stayed in sync with `issueCounts`) — the two live
  consumers a first-pass grep missed; `tsc` caught both.
- edited: `app/globals.css` — ~20 zero-consumer tokens deleted: the retired
  `--sidebar-*` set, the `/* Legacy aliases */` block, the pre-emerald
  `--brand-blue` pair, unused surface/status/border/text aliases, and
  `--font-brand` (the wordmark has been live text since the reskin). Stale
  pre-reskin header comment rewritten.
- rewrote: `ROADMAP.md` — Shipped rebuilt from the commit log by month; new
  🗄️ Superseded section so decisions can't be silently reverted (the Pro-tier →
  tip-jar pivot in particular); governance rule 5 added for it.
- removed: empty `_to_delete/` directory; the `mmc-polish-wt` git worktree and
  its `tmp/builder-polish` branch (0 unique commits, fully merged, clean tree —
  262 MB reclaimed).

**Method:** every token in `:root` was checked against a repo-wide scan for
`var(--token)`, generated Tailwind utilities AND `[var(--token)]` arbitrary
values before deletion — the arbitrary-value form is easy to miss and would
have broken `--surface-overlay`, which is used that way and was kept.

**Notes / risks:** deliberately KEPT — dead members of live sets, because
deleting them would leave an incoherent system: `--radius-sm/-xl`,
`--shadow-sm/-md-soft/-lg-soft`, `--transition-slow`, the
`--severity-*-border` triple (one member live), and `--brand-cream` /
`--brand-gold-lt` (documented May-2026 brand palette, siblings live). The Pro/
coupon scaffolding is untouched per the standing rule. No dependency is unused
— all 16 runtime deps were checked.

**Verified:** tsc clean, lint at the 11-warning cap, 90/90 tests, `npm run
build` succeeds — the first production build since the font migration, which
also proves the self-hosted faces need no network at build time.

**Suggested commit:** `cedcec2` (cleanup) + `be6a0af` (roadmap) on `stagingmmc`.

---

## [2026-08-20 01:00] Premium design reskin — match the marketing site (Outfit, glass pills, floating paper)

**Goal:** the site shipped its premium reskin on 2026-08-19 (site commits
`df81f23`/`0c7689d`/`ddf5b0f`): Outfit as the single UI face, fully-rounded
pill CTAs with a 5-layer 3D-glass shadow, 5-layer "floating paper" card
shadows whose ring layer replaces 1px borders, retired mono labels, and a
glass-mark + live-text logo lockup. The app must read as the same brand.
Colors unchanged; CV output pixel-identical (verified — see below).

**The one thing future edits must not "simplify" away — the font decoupling:**
`FONT_FAMILY_MAP` in `lib/templates/theme.ts` used to point CV font picks at
`var(--font-body/display/serif)` — the SAME tokens the UI uses. Retargeting
the UI to Outfit would have silently restyled every user's on-screen CV while
the PDF stayed Helvetica. So the CV faces are frozen behind new
`--cv-font-body/display/serif` tokens (globals.css), theme.ts consumes only
those, and `.cv-print` (every template root) REMAPS `--font-body/display/serif`
back to the CV faces — because modern.tsx's name `<h1>` uses the Tailwind
`font-display` utility inside the CV, which would otherwise have leaked
Outfit into the product output. Never point `--cv-font-*` at a UI face, and
never remove the `.cv-print` remap block.

**Files:**
- created: `app/fonts/app.ts` + six woff2 files — ALL faces now self-hosted
  via next/font/local (Outfit new; Inter/Bricolage/Instrument/JetBrains moved
  off next/font/google, whose build-time gstatic URLs killed a site deploy on
  2026-08-11). Outfit + JetBrains copied byte-identical from the site repo.
- edited: `app/layout.tsx` — font loaders swapped to the local module; Outfit
  variable added to <html>.
- edited: `app/globals.css` — UI tokens → Outfit; `--cv-font-*` block;
  `.cv-print` token remap; `--shadow-cta(-hover)` replaced (green glow → 5-layer
  glass), `--shadow-float(-hover)` added (+ Tailwind exposure); all `.cv-btn-*`,
  `.cv-top-btn*`, `.cv-score-chip` fully rounded (glass on primaries, float on
  secondaries; hover = lift + brightness, no bg-darken); `.cv-step-card` /
  `.cv-entry-card` / `.tip-card` drop borders for `--shadow-float` (entry card
  lifts on hover); `.cv-tip-box` becomes a flat inset; `--radius-card` 14→16px;
  `.logo-mark-3d` glass tile rules.
- edited: `lib/templates/theme.ts` — FONT_FAMILY_MAP → `--cv-font-*` (the ONLY
  template-layer edit, exists to keep output identical).
- edited: `components/Logo.tsx` — `horizontal` variant is now a live lockup
  (glass mark tile + Outfit wordmark, navy/gold); collapses to mark-only under
  480px; `white`/`stacked`/`mark` SVG variants untouched.
- edited: 21 builder/jdmatch/checker component files — 33 mono eyebrow/label
  sites moved to the UI face (mono kept ONLY on counters/numeric readouts:
  char/word counts, step counters, "n of m", scores, hex input, report id);
  jd-match + resume-checker line-border cards → float; small icon buttons and
  ad-hoc CTAs → fully rounded; report headline got the single allowed gradient
  accent word.

**Verified:** tsc clean, lint at the 11-warning cap, 90/90 tests, smoke:pdf
renders all 10 templates. In-browser: `/preview/classic` renders Inter and
`/preview/modern`'s `font-display` h1 renders **Bricolage** (decoupling proven);
UI computed styles show Outfit, glass + float shadows with the exact site
layer values, ring `rgb(230,228,221)`, accent `#0e7c4a`, paper
`rgb(251,250,247)`; zero elements carry border + float simultaneously; no
horizontal overflow at 375px.

**Notes / risks:** PDF/DOCX/print pipeline untouched (Helvetica, off-limits
list respected). `--font-brand` (Poppins stack) is now dead weight for the
horizontal logo but still referenced nowhere critical — left as-is. FAQ
`<details>` cards on /resume-checker keep their border (it carries the open
state). Founder's 2026-07 "hover must be unmistakable" rule preserved on the
top bar via accent ring + lift.

**Suggested commit:** shipped as five commits, `0d31f21`…`386a483` on
`stagingmmc` (fonts / tokens+buttons / cards+labels / logo+sweep / mobile fix).

---

## [2026-08-18 01:30] Wire the score delta pill (was built, never connected)

**Goal:** competitor teardown found dubaicv.app frames its ATS score as a
before/after ("up from 41%") while we show a static "77 · Strong". A delta reads
as proof the product did something; a bare number does not.

**Finding that changed the shape of the work:** the delta pill **already exists**
in `ScoreChip.tsx` — green/red tinting, `+N` formatting, the lot. It was simply
never passed a value (`<ScoreChip report={scoreReport} />`, no `delta`). This was
wiring, not a build.

**Files:**
- edited: `lib/store/cvStore.ts` — new `scoreBaseline: ScoreBaseline | null`
  (persisted to `makemycv:scoreBaseline`, hydrated on load, cleared by `reset()`)
  and a new `captureScoreBaseline()` action.
- edited: `components/builder/BuilderShell.tsx` — computes `scoreDelta`, threads
  it through `TopBar` (new optional prop) into `ScoreChip`; calls
  `captureScoreBaseline()` after a file import.
- edited: `components/builder/ImportFromReportBanner.tsx` — calls
  `captureScoreBaseline()` after the Checker-report import.
- edited: `components/builder/ScoreChip.tsx` — `title` on the pill and the delta
  folded into the button's `aria-label`, so "+36" is not a mystery number to
  either sighted or screen-reader users.

**Two traps found and avoided — read before changing this:**

1. **Ordering.** `ImportFromReportBanner` calls `importCvVersion()` and THEN
   `setParseSignals()`. Capturing the baseline inside `importCvVersion` (the
   obvious place) would score the "before" WITHOUT the signals the live score is
   scored WITH. The delta would then be measuring our own scoring inputs
   arriving, not the user improving anything. Hence `captureScoreBaseline()` is
   a separate action called LAST, at both call sites.
2. **Scope.** `<ScoreChip>` lives inside the `TopBar` sub-component, ~740 lines
   above where `scoreDelta` is computed. Declaring the const in `BuilderShell`
   alone leaves `scoreDelta` undefined inside `TopBar` — a build-breaking
   `Cannot find name` on Vercel. It is passed as an explicit prop.

**Honesty guardrail:** a baseline is set **only by an import**. A CV typed from
scratch has none, so no pill is shown. "You went from 0 to 77" is not an
improvement, it is just the user existing — and claiming it would be the same
unsourced-uplift move the competitor teardown criticises dubaicv.app for
("87% vs 45% without AI"). Negative deltas are shown, in red: the component was
built for both directions and hiding a regression would be the dishonest half.

**Notes / risks / follow-up:**
- Full `tsc --noEmit` could not be completed over the device mount (>5 min, killed).
  Types were verified by inspection instead: `ScoreGrade` is exported from
  `lib/resumeChecker/types`, `ScoreReport` carries `.total` and `.grade`, no
  import cycle (`scoreEngine` imports only types + `data/genericPhrases`).
  **Run `npm run typecheck`/`build` locally before pushing.**
- Existing users mid-CV get no pill until their next import — there is no
  retroactive baseline, by design.

**Suggested commit:** feat(builder): show CV score as a delta from the imported baseline

---

## [2026-08-17 22:20] Instrument cv_export — the north-star metric

**Goal:** the 10 Aug GA4 audit found seven event types, all Google automatics, and zero product
events. `app.makemycv.ae` has been tagged since this morning's `stagingmmc` → `main` push, so it now
records pageviews — but nothing about whether anyone finishes a CV. This adds the one event the
product is actually judged on.

**Files:**
- created: `lib/analytics.ts` — `track()`, a dataLayer push. Deliberately mirrors
  `makemycv-site/lib/analytics.ts`: both surfaces share ONE container (GTM-5H2LMVJT) and ONE GA4
  stream, so an event name must mean the same thing on both.
- edited: `components/builder/BuilderShell.tsx` — import + one `track("cv_export", …)` call.

**Why in BuilderShell and nowhere else.** `runDownload()` is the single export gate for the whole
builder — TopBar, ReviewStep and the template preview modal all route through it (ReviewStep's
`fallbackExport` only exists for a mount outside the shell). The call sits **after** the `await` and
inside the success path, so it counts exports that produced a file, not clicks and not attempts that
threw.

**Two deliberate omissions, both to keep the number honest:**
- **`json` excluded.** A backup is housekeeping, not a finished CV. The code already draws that line
  three lines below, where the tip jar is suppressed for `json`. Counting backups would inflate the
  one metric that matters.
- **No `plan` parameter.** Every call site passes `"pro"` — it would be a constant dressed up as a
  dimension. Add it when a real free/pro split exists.

Parameters sent: `format` (`pdf` | `docx`) and `template`.

**🔴 THIS IS HALF A PIPELINE — it records nothing until GTM is configured.**
A `dataLayer.push` with no matching trigger goes nowhere: the code is right, the build passes, and GA4
stays empty. Still required in container **GTM-5H2LMVJT**:
1. Custom Event trigger, event name exactly `cv_export`
2. GA4 Event tag → measurement ID `G-8MWPD87FJH`, event name `cv_export`, firing on that trigger
3. Data Layer Variables for `format` and `template`, mapped as event parameters
4. **Publish the container** — an unpublished change ships nothing
5. GA4 Admin → Custom definitions: register `format` and `template` as event-scoped dimensions, and
   mark `cv_export` a key event. Parameters do not appear in reports until registered.
The container currently holds exactly one tag (`GA4 - Config`, Google Tag, Initialization – All
Pages), audited 13 Aug — so none of the above exists yet.

**Notes / risks / follow-up:**
- **Not committed** — needs `git add` / `commit` / `push`. Production branch is `main`; dev is `stagingmmc`.
- Zero product risk: `track()` no-ops on SSR and when the container is absent, and never throws.
- The site's ~21 `[data-event]` CTA pushes are in the same position — pushing correctly into a
  container with nothing listening. Worth fixing in the same GTM session.
- **Stale docs corrected while here:** `PENDING-FEATURES.md` line 34 and the project log both say the
  JD Match entry link from the builder is outstanding. It is not — there are **two** live entry
  points, `BuilderShell.tsx:300` and `ReviewStep.tsx:488` ("Tailor to a job"), and `app/jd-match`
  exists, so neither link 404s.

**Suggested commit:** feat(analytics): fire cv_export on successful PDF/DOCX export

---

## [2026-08-10 18:40] Tag app.makemycv.ae with the marketing site's GTM container

**Goal:** §2 of the 10 Aug GA4 analytics brief. `app.makemycv.ae` appeared in **zero** hostname
rows across 28 days of GA4 data — the actual product, the CV builder itself, was entirely
unmeasured while the marketing site was fully tagged. Not one CV export could be attributed to
the traffic that produced it. Serves **trustworthy metrics before monetisation**. This is the
piece the 2026-08-02 analytics note in `app/layout.tsx` called "the GA4 cross-domain config,
which lands separately".

**Files:**
- edited: `app/layout.tsx` — loads GTM via `next/script` (`lazyOnload`), gated on
  `NEXT_PUBLIC_GTM_ID`, renders nothing when absent. Container id is format-guarded with
  `/^GTM-[A-Z0-9]+$/` because it is interpolated into an inline `<script>`. The 2026-08-02
  comment about cross-domain config being pending was updated rather than left stale.
- edited: `next.config.ts` — **CSP change, approved in-session by Abdullah before editing.**
  `script-src` += `https://www.googletagmanager.com`; `connect-src` +=
  `https://www.google-analytics.com https://*.google-analytics.com
  https://*.analytics.google.com`. Nothing else in the header set was touched.
- edited: `.env.example` — documents `NEXT_PUBLIC_GTM_ID` with an **empty** value.

**One container, one stream — deliberately.** `app.makemycv.ae` and `www.makemycv.ae` share the
root domain `makemycv.ae`, so gtag sets the `_ga` cookie on `.makemycv.ae` and sessions stitch
across the www → app hop automatically. A second GA4 property or data stream would split that
into two sessions and turn the handoff into a self-referral. Cross-domain linking is for
different *root* domains and is not needed here. **Do not create a second property or stream.**

**The brief did not account for this app's CSP, and §2 would have failed silently without the
change.** The app ships a strict `Content-Security-Policy` that allowed neither
`googletagmanager.com` nor the GA4 collection endpoints; the browser would have blocked the tag
with no error visible in GA4. The `*.google-analytics.com` / `*.analytics.google.com` wildcards
are not cosmetic — GA4 routes collection through regional endpoints
(`region1.google-analytics.com` and similar), so allowing only the bare `www` host drops hits
for some users and not others, which is the worst failure mode because the data still looks
present.

**Notes / risks / follow-up:**
- **Abdullah must set `NEXT_PUBLIC_GTM_ID = GTM-5H2LMVJT` in this project's Vercel env vars,
  scoped to Production ONLY.** Same container id as `makemycv-site`. Until then this host stays
  unmeasured — exactly as it is today, so no regression, but also no fix.
- No GTM `<noscript>` iframe here, unlike the marketing site. This is a client-rendered CV
  builder that does nothing without JavaScript, so a noscript pixel would only count users who
  cannot use the product — and it would have needed a `frame-src` CSP exemption to load.
- Verified the CSP **survives the `withSentryConfig` wrap** (the standing gotcha in this repo):
  read back from the built `routes-manifest.json`, both new entries present, and all seven
  other security headers — HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy,
  Permissions-Policy, X-DNS-Prefetch-Control, X-XSS-Protection — still intact.
- `npm run build` and `npx tsc --noEmit` both pass. Build output confirmed to carry
  `GTM-5H2LMVJT` when the env var is set.
- `package-lock.json` shows as modified in `git status`. **This is not from this session** — the
  diff is empty; it is purely a CRLF line-ending artifact. Left untouched.
- Acceptance check once deployed: visit `app.makemycv.ae` and confirm the hostname appears in
  GA4 Realtime; then navigate `www.makemycv.ae → app.makemycv.ae` in one session and confirm
  GA4 shows **one** session with source/medium preserved, not `makemycv.ae / referral`.
- §4 (product event instrumentation — `cv_export`, `cv_start`, `template_select` et al.) was
  deferred by agreement and is **not** in this change. This commit adds the transport only;
  nothing product-specific is measured yet.

**Suggested commit:** `chore(analytics): tag app subdomain with shared GTM container`

---

## [2026-08-03 12:01] Project orientation + changelog setup

**Goal:** First Cowork run with write access to this repo. Establish the accountability trail
before any code is touched, and reconcile the project log against what the app actually
contains. Serves **maintainability** — every future Cowork change lands with a reviewable
record, and several repo docs currently describe features as pending that in fact shipped.

**Files:**
- created: `COWORK_CHANGELOG.md` — this file. The per-repo change record required by the Cowork
  project instructions.

**No other file in this repo was created, edited or deleted on this run.** Recon was read-only
(`device_list_dir` / `device_stage_files` → `Read`, plus read-only `git log` / `git status` /
`git branch`). `.env.local` was deliberately **not read** — only `.env.example` key names.
Related non-repo writes this run: `_cowork/makemycv-project-log.md` was merged (additive only)
and `makemycv-site/COWORK_CHANGELOG.md` was created.

**Notes / risks / follow-up:**

*Branch state:*
- Current branch is **`stagingmmc`**. Tip is `c260ae9` (2026-08-02, the CI workflow).
- Remotes: `origin/main`, `origin/stagingmmc`. Standing rule from project memory: **commit to
  `stagingmmc` only — Abdullah merges to `main`.**
- Working tree shows 212 modified tracked files, but `git diff --stat` is exactly symmetric
  (49,068 insertions / 49,068 deletions) — **pure CRLF/LF churn from the device mount, not real
  drift.** Write LF when editing so diffs stay readable. Only genuinely new path is the untracked
  `artifacts/` directory (output of `scripts/capture-previews.js`).

*Repo docs that are wrong right now — do not plan work from them:*
- 🔴 **`ROADMAP.md` (last updated 2026-04-19) still lists JD Match as "v2, requires auth system as
  a prerequisite" and DOCX export as pending. Both shipped.** JD Match Phase A *and* Phase B are
  live (`docs/jd-match-spec.md` marks Phase B shipped 2026-06-13); DOCX export ships via
  `lib/utils/docxExport.ts`. It also lists a "5th template" (there are 10) and AI bullet
  improvement (shipped) as backlog.
- `ARCH-RECON-makemycv-app.md` — claims "error tracking: none", `@vercel/analytics` /
  `@vercel/speed-insights` not installed, no `.github/workflows/`, and no test runner. All four
  are now false (Sentry shipped `f0b52ab`; both Vercel packages are installed and render in
  `layout.tsx`; CI exists; 18 lib suites + a parser suite + a PDF smoke test exist). It also lists
  `/export` and `/templates` routes that no longer exist.
- `AUDIT_APP.md` already carries a "HISTORICAL — DO NOT TREAT AS CURRENT STATE" banner. Good.
- `audit-report.md` (form-field audit, 2026-04-26) recommended 5 new fields. `visaStatus` and
  `availability` were added; `fullNameArabic`, `noticePeriod`, `openTo`, `boardRoles[]`, `awards[]`
  and `experience[].scopeMetrics` were not. `emiratesId` was **not** added — worth noting, because
  the marketing site's FAQ advertises an Emirates ID field that does not exist in this product.
- `README.md` is still untouched `create-next-app` boilerplate (it even names the wrong fonts).

*Code-level loose ends found during recon (reported, not fixed):*
- `lib/server/couponRedemptions.ts` is referenced in `DECISION_LOG.md` (2026-06-12) as retained,
  but **does not exist on disk** — `lib/server/` holds only `rateLimit.ts` and `spendGuard.ts`.
- Contradictory comments in `lib/store/cvStore.ts`: the `KEEP — DO NOT REMOVE` block (lines
  ~196–247) sits directly above `TODO: Remove applyCoupon/clearCoupon in next release` (~line 260).
  Project memory is unambiguous that **KEEP wins** — the TODO is the stale one.
- `scripts/pdf-smoke.tsx` documents `npm run test:pdf-smoke`; the real script key is `smoke:pdf`.
  Because `scripts/run-all-tests.mjs` filters on `test:*`, `npm test` runs exactly two suites
  (`test:unit`, `test:parser`) — the PDF smoke test is **not** in `npm test`. CI runs it as a
  separate non-blocking job.
- `lib/utils/docxExport.ts` does not use the consolidated `triggerBlobDownload` / `buildCvFilename`
  / `sanitizeFilenamePart` helpers that `lib/utils/download.ts` exists to provide — it keeps its own
  un-appended-anchor and unsanitised-filename copy.
- The `.gitignore` entry intended to cover `.claude/` is corrupted (UTF-16 fragment with spaces
  between characters, matching nothing) — recorded in `eslint.config.mjs` as audit `A-W5-053`.

*Ground truth captured for future runs:*
- Next.js **16.1.6**, React 19.2.3, Tailwind v4, Zustand ^5, Zod ^3.
- Routes: `/` (redirect → `/builder`) · `/builder` · `/jd-match` · `/resume-checker` ·
  `/resume-checker/report/[reportId]` · `/preview/[templateId]`. Root layout sets
  `robots: { index: false, follow: false }` for the whole host; `app/sitemap.ts` returns `[]`
  deliberately.
- 8 API routes: `/api/ai-improve`, `/api/jd-match`, `/api/jd-match/rewrite-bullet`,
  `/api/resume-checker/parse`, `/api/resume-checker/report/[id]`,
  `/api/resume-checker/import/[id]`, `/api/coupons/apply`, `/api/health`.
  **No auth endpoints. No payment integration** (no Stripe/Tap/Paddle/Lemon Squeezy anywhere).
- **PDF export is a real file download** via `@react-pdf/renderer`, client-side. There is **no
  `window.print()` anywhere in app code** — `lib/utils/pdfExport.ts` is a deprecated stub that
  throws. A4 page, template-aware margin scaling, `minPresenceAhead={48}` page-break control, and
  hyphenation disabled (the default en-US hyphenator was inserting real `-` glyphs into names and
  emails and corrupting ATS text extraction).
- **Watermark exists in code but is unreachable.** `CVDocument` renders it only when
  `plan === "free"`, and every call site passes `"pro"` (`useDownloadCV` defaults to `"pro"`,
  `BuilderShell.tsx:1061` passes `"pro"`, `/preview/[templateId]` hardcodes `"pro"`). `isPro` is
  hardcoded `true` in the store. **Any doc claiming a free-tier watermark is wrong.**
- Coupons: `PRO_COUPONS` = `EARLY-ACCESS`, `MARY AN`, `MAKEMYCVPRO`, `MAHALKO`. The route validates
  the code then returns "free for everyone — no promo code needed" and unlocks nothing. Dormant by
  design. **Standing rule: do not delete this scaffolding.**
- Tests: `node --test` (no Jest/Vitest), 18 `*.test.ts` under `lib/` + `scripts/parser-fixtures.test.cjs`
  against 7 `__fixtures__/*.txt` snapshots. `npm test` ≈ 6 seconds since `50aeeba`.
- Observability: Sentry (traces 0, PII off, **Session Replay off — do not enable without a
  PDPL/GDPR review**), `@vercel/analytics`, `@vercel/speed-insights`. No PostHog. No GA4 in code.
- Cost controls: per-IP Upstash windows on all four Claude routes + a shared global daily budget
  (`lib/server/spendGuard.ts`, `AI_DAILY_GLOBAL_CAP` default **1500 units/day**) with an in-memory
  fallback when KV is unreachable. `next.config.ts` carries a full CSP.

*Open items from Audit A that need a live check, not a code change:*
- Does Vercel **append to** or **overwrite** `x-forwarded-for`? `getClientIp()` takes the *first*
  entry, so if Vercel appends, every per-IP rate limit in the product is bypassable (`A-W2-004`).
- Do preview deployments share production's KV instance? KV keys carry no environment prefix
  (`report:`, `aiGuard:daily:`, `mmcv_*`), so a shared instance means previews spend production's
  daily AI budget (`A-W5-046`).
- Historical `mmcv_*:events:*` sorted sets may still hold client IPs written before `6c3f8d9` set
  `analytics: false`. **Check Upstash before deciding whether this is a disclosure obligation or
  just a fix** (`A-W3-001`).

**Suggested commit:** `docs(cowork): add COWORK_CHANGELOG.md and record the orientation run`
