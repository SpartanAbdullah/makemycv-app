# Release record: the held stack, 21 December 2026

On Abdullah's approval of 21 Dec the held work was released the same day, in
the waves of `docs/merge-wave-execution-2026-12-28.md`, without waiting for
the 28 Dec read. All times are Dubai time (+04) and are the times the
production deployment completed, taken from GitHub's record of the Vercel
deployment.

## 1. What is live, and when (use these as the annotations)

| # | Annotation text | Time, 21 Dec | Merge | Carries |
|---|---|---|---|---|
| 1 | Wave 1 app: fictional samples; import review 5A/5B; checker columns; OCR off | 13:35:55 | app #114, `98e1c07` | #92, #87, #88, #89, #90 |
| 2 | Wave 1 site: fictional samples | 13:36:26 | site #75, `493f082` | site #70 |
| 3 | Wave 2 site: checker landing buttons; carry 6B | 13:54:32 | site #76, `94e1b1b` | site #65, #69 |
| 4 | Wave 2 app: checker 3A/3B (AI fixes OFF); Experience 4A/4B; Education; carry 6B; tools 6C; Describe addendum | 13:55:28 | app #115, `e8cb2e2` | #83, #96, #85, #97, #98, #86, #99, #93 |
| 5 | Banner fix: tool pages leave room for the cookie banner | 14:16:37 | app #116, `3e65609` | (new) |
| 6 | Wave 3A site: CTA wording; privacy page (cost log, Clarity cookies, typed-summary letter) | 14:42:44 | site #77, `689cf6c` | site #73, two commits of #72 |
| 7 | Wave 3A app: guided start (1C); seniority layer; share first; checker 3C (share OFF); CTA wording; year-only dates | 14:43:42 | app #117, `5854ca9` | #91, #94, #95, #104, #101, #100 |
| 8 | Wave 3B app: Karak Credits code merged, switch OFF (no visible change) | 15:13:23 | app #118, `2b68ec0` | #108, #109, #110, #111, #112 |
| 9 | Karak part 6 (switches OFF): Review-step banner fix; post-download card tighter on phones; main-CV rule, bullet-fix session and typed-summary letter credits merged but not visible | 16:54:00 | app #119, `8dae3a3` | (new) |
| 10 | Checks only, no visible change: the production monitor and two checks follow production | 17:21:38 | app #120, `530d036` | (new) |

Each wave was built as one checked branch and merged once, so production
received one tested deployment per wave. GitHub shows every original pull
request as merged. The changelog entries on `main` carry estimated times
written before each merge; the times in this table are the exact ones.

The annotations are NOT created in GA4 (the property is read-only to
Claude Code): Abdullah adds them, or the rows above are read beside the
reports.

**Rollback points**, newest first. To roll a wave back: promote the Vercel
deployment of the commit named, in both projects where both are listed, then
revert the merge on `main`.

| Before | App | Site |
|---|---|---|
| Checks (#120) | `8dae3a3` | (unchanged) |
| Karak part 6 (#119) | `2b68ec0` | (unchanged) |
| Wave 3B | `5854ca9` | (unchanged) |
| Wave 3A | `3e65609` | `94e1b1b` |
| Banner fix | `e8cb2e2` | (unchanged) |
| Wave 2 | `98e1c07` | `493f082` |
| Wave 1 | `8ef2fa7` | `e6181be` |

## 2. Switches on production after the release

| Switch | State | How it was checked |
|---|---|---|
| `NEXT_PUBLIC_KARAK_CREDITS` | OFF (variable exists for Preview only) | Vercel's variable list; `/credits`, `/dashboard`, `/admin/refunds`, `/api/credits`, `/api/credits/activity`, `/api/credits/return`, `/api/admin/refunds` answer 404; POST to checkout and both webhooks answers 404 |
| `PAYMENTS_MODE`, `ZIINA_API_TOKEN` | Not set for Production | Vercel's variable list (names only) |
| `NEXT_PUBLIC_AI_FIXES` | OFF (no such variable) | POST `/api/fix-rewrite` answers 404; no "Rewrite with AI" |
| `NEXT_PUBLIC_OCR_IMPORT` | OFF (no such variable) | a scanned PDF still fails with the plain message (local check) |
| `NEXT_PUBLIC_CHECKER_SHARE` | OFF (no such variable) | `/resume-checker/shared` answers 404; the report keeps the old Share button |
| `NEXT_PUBLIC_EMAIL_MY_CV` | OFF (no backend) | no "Email my CV" on the card |
| Application pack, accounts, Describe | ON, as before | unchanged |

3C's share was left OFF on purpose: the privacy page says nothing about a
shared score, and the rule was "on only with the wording in the same
release". Switching it on is one variable and a redeploy once he approves a
sentence for the page.

## 3. Checks

**Before each merge** (on the wave's combined branch): typecheck, lint at
the cap, all 6 unit suites, `next build`, `smoke:pdf`, and browser checks at
a laptop size and 390px on made-up CVs.

| Wave | Browser checks before merge | Failed |
|---|---|---|
| 1 | 227 | 0 |
| 2 | 707 | 0 |
| Banner fix | 73 (the banner check, with four tool pages added) | 0 |
| 3A | 853 on a plain build; 571 more with production's switches (the banner check with the cookie banner showing) | 0 |
| 3B | 1,087 with production's switches and Karak off; 68 plain; 667 with everything on; 73 with the banner | 0 |

**On production, after the last wave**: the release check
(`_cowork/merge-waves-2026-12/prodcheck.mjs`, desktop and 390px, analytics
blocked, a made-up person) 74 of 74; the project's own checks run against
production 456 of 456 (banner 73, guided start 78, share-first 52, import
78, import review 72, education 69, Karak-off gates 28, credits-off 6). CI
on `main` is green in both repositories.

What the release check proves on production: a free PDF downloads with no
sign-up; Continue still goes on with details missing; the builder and the
checker have no balance pill, no dashboard link and no word about credits;
JD Match, the cover letter and the recruiter message show no price; the
home page's title and description are unchanged and it has no Karak price
sentence; no request to any host carries the name typed.

## 4. What went wrong, and what was done

1. **Stopped after wave 2.** The production check found the cookie banner
   covering "Write my cover letter" on a first visit, with no way to scroll
   it clear. The same was true of "Write my message", JD Match's sign-in
   line and, on a phone, the checker's "Upload your CV" (that last one
   predates today). No local check could see it: a local build draws no
   banner. Fixed on Abdullah's word (#116): each tool page's `<main>` pads
   its bottom by the banner's height, the property the builder already uses;
   the banner check now covers the four tool pages and fails on production
   as it was before the fix.
2. **Known, not fixed, older than today:** on a desktop first visit the
   banner covers "Start a new CV" at the foot of the Review step until the
   banner is answered. The Review step's layout is pinned and tuned; it was
   not changed in the middle of a release. One tap on the banner clears it.
3. **Two checks counted things that were not leaks:** blocked requests to
   the error-reporting service (its address contains "/api/") and the
   existing "who is signed in?" request. Both checks now set those apart
   and instead read every request for the text that was typed.
4. **A wrong figure in a changelog entry.** The wave 3B entry on `main`
   and the body of #118 say 1,187 browser checks with Karak off. The right
   sum is 1,087: an addition error of mine, not a different result. It is
   corrected in the changelog on this branch.

### After #119 (16:54)

Visible to a visitor from #119: "Start a new CV" on the Review step can be
pressed with the cookie banner showing (desktop first visit), and the card
after a download is tighter on a phone. Not visible, because the switches
are off: the main-CV rule on JD Match, the bullet-fix session and the
typed-summary letter's credits option.

Production after it: the release check 74 of 75; the project's checks run
against production: banner 85 of 85 (with the Review step at three sizes),
share-first 52, guided start 78, Karak-off gates 28, credits-off 6, the
application pack 380 of 384. CI on `main` green.

- The one release-check miss is a limit I set from a local measurement: the
  card is 441px tall on a 390px phone on production, signed out, against
  423px locally. Production draws the paid-review sentence in the card and
  my local build does not. Its height on production before #119 was not
  measured, so no before-and-after figure is claimed for production.
- The four pack-check misses are one thing: with accounts working (as on
  production) the applications section shows its sign-in line even with no
  application saved, and the check expects no section at all. That section
  is not touched by #119. The pack check on production also needs
  `SMOKE_PRICE=on`, because the price question is on there.
- The scheduled production monitor (issue #46) has failed daily since
  22 Nov on one builder check that expects the old "next step" links where
  production shows the pack button. It failed the same way before today.
  Its two import checks, which failed on 20 Dec, pass since the release.

### After #120 (17:21): the checks follow production

No product file changed. The production monitor's builder check is told
that production has the application pack on (`SMOKE_PACK=on`) and expects
the one button to it; the pack check no longer counts the sign-in line as a
list of applications; a new check limits the post-download card on a phone
to 412px without its support line.

- The monitor, started by hand after the merge, passed: health, pages,
  builder, import and checker. It closed issue #46 itself, open since
  22 Nov.
- Against production with analytics blocked: builder 68 of 68, pack 384 of
  384, share 54 of 54, the release check 74 of 74. CI on `main` green.
- Measured, replacing the guess above: the card is 441px tall at 390px on
  production, of which 39px is the paid-review sentence on two lines. The
  karak sentence is one line, which is the 18px between production and a
  local build.

## 5. Deviations from the pack

- One merge per wave instead of one per pull request (above).
- Waves on one day, not spread over a week: his decision. The effects of the
  waves cannot be told apart in the numbers; only "before 21 Dec 13:35" and
  "after 21 Dec 15:13" can.
- Site #72: two of its three commits released. The paragraph about AI fixes
  waits for that switch; #72 stays open.
- The lint cap is 10 (guided start removed a warning).
- 6C's own "Build my CV / Check my CV" pair keeps its words; the three
  empty-state buttons took "Build my UAE CV — free". His call whether the
  pair follows.
- The post-download card is about 520px tall on a 390px phone, signed out,
  now that share-first is live. Nothing overflows.

## 6. GTM: what to publish (Abdullah; nothing is published by Claude Code)

Live version: 15. Every Data Layer Variable below already exists.

**A. Publish now.** These events are being sent on production since the
times above and are lost to GA4 until this version is live.

| Event name | Parameters |
|---|---|
| `import_review_action` | `action`, `changes` |
| `fix_queue_viewed` | `surface`, `changes` |
| `fix_queue_action` | `action`, `fix_type`, `surface` |
| `builder_experience_action` | `action`, `error_reason` |
| `bullet_coach_action` | `action`, `fix_type` |
| `builder_education_action` | `action` |
| `builder_layer_action` | `action` |
| `fix_rewrite_action` | `action`, `fix_type` (sent only once AI fixes are on) |
| `report_share_action` | `action` (sent only once the 3C share is on): `summary_shared`, `summary_copied`, `pdf_downloaded`, `pdf_failed`, `shared_page_viewed`, `shared_page_invalid`, `shared_page_check_cta` |

Steps:

1. GTM → the MakeMyCV web container → Versions: note the live version (15).
2. Triggers → New → Custom Event → tick "Use regex matching" → event name
   `^(import_review_action|fix_queue_(viewed|action)|fix_rewrite_action|builder_(experience|education|layer)_action|bullet_coach_action|report_share_action)$`
   → name `CE - held stack events` → Save.
3. Tags → New → Google Analytics: GA4 Event → the existing measurement id →
   Event name `{{Event}}` → parameters `action`, `changes`, `surface`,
   `fix_type`, `error_reason`, each from its `DLV - <key>` variable →
   trigger from step 2 → name `GA4 - held stack events` → Save.
4. Preview → open `app.makemycv.ae/builder`, import a CV, add an Experience
   entry and press Continue → the tag shows "Fired" with `action` filled.
5. Submit → version name `v16: held stack events` → Publish. Note the time:
   it is annotation 9, and the new events are readable from then.
6. Rollback: Versions → 15 → Publish.

**B. Publish only at Karak switch-on** (nothing sends these while the
switch is off; publishing them early is harmless but not needed).

| Event name | Parameters | Values |
|---|---|---|
| `pricing_view` | none | |
| `checkout_started` | `variant`, `rail` | pack id; `ziina` / `paypal` |
| `checkout_completed`, `checkout_pending`, `checkout_failed` | `rail`, `outcome` | the return word |
| `credits_spent` | `action`, `context` | `trial`, `tailor`, `job_pack`, `cover_letter`, `linkedin_message`; band `none` / `under_1000` / `1000_to_4999` / `5000_plus` |
| `credits_refused` | `action`, `outcome` | action; `sign_in` / `top_up` |
| `dashboard_action` | `action`, `outcome` | `view`, `tailor_new`, `top_up`, `status`, `company`, `open_application`, `open_master`, `check_cv`, `build_cv`; for `status`: `applied`, `interview`, `offer`, `rejected`, `cleared` |

Trigger regex:
`^(pricing_view|checkout_(started|completed|pending|failed)|credits_(spent|refused)|dashboard_action)$`;
one GA4 event tag sending `variant`, `rail`, `outcome`, `action`, `context`.

## 7. Traction: what to read in the next 7 days

The window is 21 Dec 15:13 to 28 Dec 15:13, compared with 14 Dec to 21 Dec
13:35 (a week that already has 1B live from 18 Dec 14:18 and the banner fix
of 20 Dec 13:29). Hostname `app.makemycv.ae` only; `localhost` and
`audit_check` traffic excluded. There is no internal-traffic rule, so
nothing here is a proven lift: it says which way each number moved.

| # | Number | How it is read | What it tells |
|---|---|---|---|
| 1 | **Step 1 kept rate**: users with `builder_step` `personal` vs `uaeEssentials` | GA4 Events, as on 18 Dec | Guided start (1C) is live: the locked line was about 60.5%, compared with the clean 12 to 17 Dec figure of 61.4%. Below 58.0% was the agreed point to roll the soft gate back |
| 2 | **Exports**: `cv_export` events and exporting users per day | GA4 | The number the product is judged on. Share-first and the CTA wording both act on it |
| 3 | **`email_present = no`** share of `cv_export` | GA4, dimension "Email present" | The guardrail. Over 10%: build the stronger email ask (pack, 4.5) |
| 4 | **Checker carry**: `report_carried_to_builder` over `ats_report_viewed`; then `fix_queue_viewed` and `fix_queue_action` by `action` | GA4; the fix-queue events only after GTM v16 | Whether 3A's fix queue moves people from a report into the builder |
| 5 | **JD starts**: `jd_match_started`, `jd_match_completed`, and `cta_click` with the JD landing ids | GA4 | 6C's landing and 6B's carry from www |
| 6 | **AI helpers**: `ai_helper_used` by `helper`; rows per day and cost in `ai_usage` | GA4; Supabase (needs Abdullah signed in) | Use and cost. AI fixes are off, so `fix_rewrite` must stay at zero |
| 7 | **UAE search CTR**: clicks, impressions, CTR and position for the home page and the site, UAE | Search Console, 7 days either side of 21 Dec | The site's CTA wording and samples. The title change of 20 Dec is still inside this window: read it apart, about 17 Jan |
| 8 | **Import**: `cv_import` by `file_type`, `cv_import_failed`, `import_review_action` | GA4; the last after GTM v16 | 5A/5B: fewer failed imports, and how often the review flags something |
| 9 | **Errors**: new issues in Sentry since 13:35 on 21 Dec | Sentry | Anything the checks did not see |

Reads: a quick look on 22 Dec (errors, exports per day, anything at zero
that should not be), a mid-week look on 24 or 25 Dec, the full read on
28 Dec. Until GTM v16 is published, rows 4 and 8 are partly blind: that is
the one thing only Abdullah can do, and the sooner the better.

## 8. What still blocks the Karak switch-on

| # | Blocker | Whose |
|---|---|---|
| 1 | Cleanup SQL for the test rows (two test payments, 24,000 test credits), with the `live_payments = 0` guard, after the last Preview sitting and before any Production variable | Abdullah |
| 2 | Master CV immutability | **Merged 21 Dec 16:54 (#119), behind the Karak switch** |
| 3 | The accountant's confirmation of the 5-year record period, then the privacy wording, terms and refund page | Abdullah, then Claude Code |
| 4 | GTM: part B above | Abdullah |
| 5 | Bullet-fix session (10 rewrites for 100 credits, his yes of 21 Dec) and the credits option on the typed-summary letter | **Merged 21 Dec 16:54 (#119), behind the switches.** The AI fixes switch needs its own yes, the policy paragraph (site #72's last commit) and the cost-log migration |
| 6 | Site #74 (the home card's price sentence): merged only in the switch-on release | Claude Code, on his word |
| 7 | The launch offer's start date (`NEXT_PUBLIC_KARAK_LAUNCH_START`) and the Production variables, typed by him | Abdullah |
| 8 | Switch-on in test mode is his own test only; the same day ends with real money live or the switch off again | Abdullah |
| 9 | Real money: its own reviewed pull request (the code has no live mode) and his separate yes | Abdullah |
| 10 | The post-download card on a phone | **Trimmed in #119** (441px signed out on production) |

Not blocking, his choice: Ziina's written approval (declined, accepted
risk); PayPal's sandbox test.
