# Analytics events: the dictionary

What the product sends to Google Analytics (through the one Tag Manager
container, `GTM-5H2LMVJT`), and the only values each parameter may take.
Written with the analytics audit of December 2026; the code is the source
(`lib/analyticsEvents.ts`, `lib/analytics.ts`, `lib/pageLocation.ts`) and
`lib/analyticsEvents.test.ts` fails when a value is not on its list.

**The rule.** An event carries a category, a band or a count. Never CV text,
a name, an email address, a phone number, a photo, job-ad text, a report id,
a file name, a score as a number, or anything a person typed.

**Instrumentation change date: 11 December 2026.** Everything under "New on
11 Dec 2026" starts on the day its Tag Manager version is published; there
is no earlier data for it. Two older numbers change meaning on the same day
(see "What changed in old numbers").

## The address sent with every hit

`page_location` and `page_referrer` are not the browser's address. They are
worked out by `lib/pageLocation.ts` (same file in both repos):

| Part | What is sent |
|---|---|
| A checker report, `/resume-checker/report/<id>` | `/resume-checker/report/[id]` |
| Query string | only campaign tags (`utm_*`, `gclid`, `gbraid`, `wbraid`, `dclid`, `srsltid`) and `step`, `template`, `import`, `persona`, `density` |
| Everything else in the query (`importedFrom`, `t`, anything unknown) | removed |
| Fragment (`#…`) | removed |
| Referrer from our own pages | cleaned the same way |
| Referrer from another site | left as the browser gives it |

The same cleaning is applied to what Vercel Analytics and Sentry are sent
(`CleanVercelAnalytics`, `scrubIds` in the two instrumentation files).

A page view is sent when the **path** changes (`mmcv_route_change`, pushed by
`components/analytics/RouteTracker.tsx`). A change of `?step=` in the builder
is no longer a page view: `builder_step` is the step measure.

## New on 23 Dec 2026: feedback and review ask

Sent by both sites, through `lib/feedback/ask.ts` only (the same file in both
repos). NOT in GTM yet: the steps are below.

| Event | When | Parameters |
|---|---|---|
| `feedback_view` | the ask came into view, once per place and page load | `surface`, `context`, `action` |
| `feedback_click` | "Email your experience" or "Leave a review" was pressed | `surface`, `context`, `action` |
| `feedback_dismiss` | the card was closed with its x and neither button pressed | `surface`, `context` |

- `surface` (where the ask stands). Cards in the app: `post_download`,
  `checker_report`, `jd_match_result`, `cover_letter_end`,
  `linkedin_message_end`, `dashboard`. One line of text: `about`, `footer`
  (www), `pro_page` (both).
- `context` (the kind of page): `home`, `about`, `pro`, `blog`,
  `cv_examples`, `free_tool`, `builder`, `checker`, `checker_report`,
  `jd_match`, `cover_letter`, `linkedin_message`, `dashboard`, `other`.
- `action`. On a view, which buttons were there: `email`, or `email_review`
  when `NEXT_PUBLIC_REVIEW_URL` is set. On a click, which one: `email` or
  `review`.

`footer` sends `feedback_click` only: it is on every page. A click on the
email button means that the draft was asked for, not that an email was sent:
count the emails in the inbox. Never the address, a report id, a rating, a
score or a word of the email. A card stays away for 7 days after it was seen,
60 after a dismiss and 180 after a press, so views are not visits.

**GTM steps (owner publishes; container GTM-5H2LMVJT).**

1. Variables: check that `DLV - surface`, `DLV - context` and `DLV - action`
   exist (Data Layer Variable, version 2, names `surface`, `context`,
   `action`). Make the missing one.
2. Triggers, New, Custom Event. Event name
   `^(feedback_view|feedback_click|feedback_dismiss)$`, tick "Use regex
   matching", fires on All Custom Events. Name it `CE - feedback ask events`.
3. Tags, New, Google Analytics: GA4 Event. Same measurement id as the other
   event tags. Event name `{{Event}}`. Parameters `surface`, `context` and
   `action`, each with its variable from step 1. Trigger: `CE - feedback ask
   events`. Name it `GA4 - feedback ask events`.
4. GA4, Admin, Custom definitions: check that `context` is an event-scoped
   custom dimension (`surface` and `action` are). Without it the kind of page
   is collected but cannot be used in a report.
5. Preview on www.makemycv.ae/about: scroll to the line, press the link; both
   events show the three parameters and nothing else. Publish.

None of them is a key event: `cv_export` stays the number the product is
judged on.

**Checker reports open no tip pop-up any more (23 Dec 2026).** So `tip_click`
with `context=post-ats-check` is no longer sent by this app. No event was
added or renamed and nothing changes in GTM. The pop-up already stayed shut
while `NEXT_PUBLIC_HUMAN_REVIEW` was on (production), so the numbers do not move.

**The tip link has a closed list of places (24 Dec 2026).** `tip_click` keeps
its name and its two parameters, so GTM needs nothing. `rail` is `kofi` or
`paypal`. `context` is one of `post_export` (after a download in the builder),
`footer` (both sites), `about` (www) and `support-page` (the /support page,
which also sends `cups`). `footer` and `about` are new. From this day the link
after a download is shown at most once in 30 days in a browser and not on
every other download, so fewer `post_export` clicks do not mean that people
became less generous.

## New on 22 Dec 2026: MakeMyCV Pro

Sent by both sites, through `lib/pro/track.ts` only (the same file in both
repos). NOT in GTM yet: the steps are below.

| Event | When | Parameters |
|---|---|---|
| `pro_view` | a MakeMyCV Pro place came into view, once per place and tab | `surface`, `page_type` |
| `pro_cta_click` | a link in that place was pressed | `surface`, `page_type` |

`surface`, one of:

- both sites: `nav`, `pro_hero`, `pro_packs`, `pro_sticky`, `pro_end`
- www: `nav_mobile`, `footer`, `home_hero`, `home_section`, `templates`,
  `examples`, `example_role`, `jd_match_page`, `checker_page`, `cv_maker`,
  `study`, `tool_end`, `blog_index`, `blog`
- app: `checker_report`, `jd_match_intro`, `jd_match_result`,
  `post_download`, `cover_letter_end`, `linkedin_message_end`, `review_step`

`page_type` (since 23 Dec 2026), the kind of page the place is on, one of:
`home`, `pro`, `templates`, `examples`, `example_role`, `jd_match`,
`checker_report`, `checker`, `cv_maker`, `study`, `tool`, `blog_index`, `blog`,
`cover_letter`, `linkedin_message`, `builder`, `other`. It is worked out in the
browser by `proPageType()`; the address itself is never a parameter.

`nav`, `nav_mobile`, `footer` and `pro_sticky` send `pro_cta_click` only: a
link that is always on screen has no view worth counting. A Pro member's press
(the pill with a crown) sends nothing: it is not a press on the campaign. Never a pack, a
price, a page address or anything typed. `home_strip` (22 Dec) is now
`home_hero`: it was never in GTM, so no report breaks.

**GTM steps (owner publishes; container GTM-5H2LMVJT).**

1. Triggers, New, Custom Event. Event name `^(pro_view|pro_cta_click)$`, tick
   "Use regex matching", fires on All Custom Events. Name it
   `CE - MakeMyCV Pro events`.
2. Variables, User-Defined, New, Data Layer Variable. Data Layer Variable
   Name `page_type`, version 2. Name it `DLV - page_type`.
3. Tags, New, Google Analytics: GA4 Event. Same measurement id as the other
   event tags. Event name `{{Event}}`. Two parameters: `surface` =
   `{{DLV - surface}}` (the variable exists since container version 4) and
   `page_type` = `{{DLV - page_type}}`.
   Trigger: `CE - MakeMyCV Pro events`. Name it `GA4 - MakeMyCV Pro events`.
4. Preview on www.makemycv.ae/pro: both events show `surface` and
   `page_type` = `pro`, and no other parameter of ours. Publish.
5. GA4, Admin, Custom definitions, Create custom dimension: name `Page type`,
   scope Event, event parameter `page_type`. It counts from that moment on.

`surface` is already an event-scoped custom dimension in GA4. Neither event is
a key event: `cv_export` stays the number the product is judged on.

## Karak Credits (held: sent only once packs are on sale)

Through `trackCredits`, `trackCreditsSpent`, `trackCreditsRefused` and
`trackDashboard` in `lib/analyticsEvents.ts` only. The GTM steps are in
`docs/pro-switch-on-runbook.md`, Part A.

| Event | When | Parameters |
|---|---|---|
| `pricing_view` | the credits page is opened | none |
| `checkout_started` | a pay button is pressed | `variant`, `rail` |
| `checkout_completed`, `checkout_pending`, `checkout_failed` | the person is back from the payment page | `rail`, `outcome` |
| `credits_spent` | an action was paid for, or the free tailoring was used | `action`, `context` |
| `credits_refused` | the person has no credits or no account | `action`, `outcome` |
| `dashboard_action` | a tap on the dashboard | `action`, `outcome` |

- `variant`: `starter`, `job_hunter`, `career_marathon` (the AED 99 pack; it is
  stored as `pro`, which no report shows). `rail`: `ziina`, `paypal`.
- `outcome` of a checkout: `paid`, `pending`, `failed`, `cancelled`,
  `signed_out`, `unknown`, and since 22 Dec 2026 `refunded` (the provider says
  it was refunded or is disputed) and `checking` (the provider's answer does
  not match what we asked for). Of `credits_refused`: `sign_in`, `top_up`. Of
  `dashboard_action` with `action=status`: `applied`, `interview`, `offer`,
  `rejected`, `cleared`.
- `action` of a spend: `trial`, `tailor`, `job_pack`, `cover_letter`,
  `linkedin_message`, `bullet_fix_session`. Of the dashboard: `view`,
  `tailor_new`, `top_up`, `status`, `company`, `open_application`,
  `open_master`, `check_cv`, `build_cv`.
- `context`: the balance as a band: `none`, `under_1000`, `1000_to_4999`,
  `5000_plus`.

Never a price, an amount, a payment id, an email address or a company name.
The owner's page (`/admin/refunds`) sends no event at all.

## New on 11 Dec 2026

### ATS checker

| Event | When | Parameters |
|---|---|---|
| `checker_start` | the upload screen is shown, once per tab | none |
| `cv_upload_started` | a file is chosen or dropped | `file_type` |
| `cv_upload_succeeded` | the server answered with a report | `file_type` |
| `cv_upload_failed` | the upload stopped | `file_type`, `error_reason` |
| `ats_report_viewed` | a report page is opened, once per report per tab | `score_band` |
| `report_carried_to_builder` | "Fix in Builder" on a report | `score_band` |

- `file_type`: `pdf`, `docx`, `other`.
- `score_band`: `0_39`, `40_59`, `60_79`, `80_100`.
- `error_reason`: `unsupported_type`, `empty_file`, `too_large`,
  `encrypted_pdf`, `no_text_layer`, `corrupt_pdf`, `worker_load_failed`,
  `timeout`, `corrupt_docx`, `empty_text`, `parse_exception`,
  `mime_mismatch`, `rate_limited`, `server_error`, `no_report_id`, `network`.

The import that follows "Fix in Builder" is the existing `cv_import`
(`file_type=ats_report`).

### JD Match

| Event | When | Parameters |
|---|---|---|
| `jd_match_started` | "Analyse" is pressed with a job ad in the box | none |
| `jd_match_completed` | the ad was read and the CV scored, once per analysis | `outcome`, `match_band` |
| `jd_match_failed` | the analysis failed | `error_reason` |

- `outcome`: `scored`, `no_requirements` (the ad gave nothing to match).
- `match_band`: `low` (under 40), `partial` (40 to 59), `good` (60 to 79),
  `strong` (80 and over).
- `error_reason`: `rate_limited`, `server_error`, `network`.

### Fixes

Four events, one vocabulary:

| Event | Meaning |
|---|---|
| `fix_started` | the person acted on a suggested fix (opened it, pressed Add, pressed "go and fix") |
| `fix_accepted` | a suggestion went into the CV as offered |
| `fix_edited` | a suggestion went into the CV after the person changed it |
| `fix_skipped` | a suggestion that was shown was closed, skipped or discarded |

Parameters: `fix_type`, `surface`, and `changes` (how many at once, a count)
where several are handled together. Fixes applied = accepted + edited.

`fix_type` (fixed list; a new kind is added in `lib/analyticsEvents.ts`, its
test and here, never typed at a call site):

| Value | Meaning | Sent from |
|---|---|---|
| `missing_gulf_field` | a UAE detail is missing (visa status, nationality, availability, licence) | Review step, export dialog |
| `missing_detail` | another required detail or section is missing | Review step, export dialog |
| `missing_metric` | a number blank is still to fill | export dialog |
| `keyword_gap` | a skill or certificate the job ad asks for is not on the CV | JD Match |
| `weak_bullet` | a bullet is reworded | AI Improve, JD Match, application pack |
| `weak_summary` | the summary is reworded | AI Improve, application pack |
| `missing_skill` | skills suggested by AI for the role | AI Improve |
| `parse_issue`, `date_format`, `length`, `other` | reserved; nothing sends them yet | none |

`surface`: `builder` (the AI suggestions window), `review` (the Review
step's missing list), `export_gate` (the dialog before a download),
`jd_match`.

The checker's findings were text to read until checker 3A; the four fix
events above are still not sent from the checker. The fix queue has its own
two events, below.

### The fix queue (checker 3A, built 18 Dec 2026; NOT live)

Built on branch `checker-3a` (draft PR). Nothing here reaches GA4 until the
branch is merged AND the two event names are added to a GTM trigger and tag
(no new parameter key, so no new Data Layer Variable and no new GA4
dimension: `action`, `fix_type`, `surface` and `changes` exist).

| Event | When | Parameters |
|---|---|---|
| `fix_queue_viewed` | the queue came on screen: on a report when the list is scrolled to, in the builder when the panel is drawn. Once per tab and surface | `surface`, `changes` (how many fixes the queue holds: a count, capped at 40) |
| `fix_queue_action` | a press on a queue card | `action`, `fix_type`, `surface` |
| `bullet_coach_action` | Experience 4B (held, not in GTM): the tip under a bullet on the Experience step | `action`, `fix_type` |
| `fix_rewrite_action` | checker 3B (held, not in GTM): what was done with an AI rewrite in the fix queue | `action`, `fix_type` |

`surface`: `checker_report`, `builder`.

`bullet_coach_action`: `action` is `nudge_shown` (once per page load),
`nudge_dismissed`, `number_inserted`, `starter_inserted`, `consented`,
`requested`, `nothing`, `rate_limited`, `error`, `accepted`,
`accepted_edited`, `skipped`, `undone`; `fix_type` is `action_verbs`,
`metrics`, `bullet_length`, `filler` or `none`. Never the bullet, the number
typed or the rewrite.

`fix_rewrite_action`: `action` is `consented`, `requested`, `nothing`,
`rate_limited`, `error`, `accepted`, `accepted_edited`, `skipped`, `undone`;
`fix_type` is the finding: `action_verbs`, `metrics`, `bullet_length`,
`filler`, `summary`. Never the text, before or after. The report's job panel
sends `cta_click` only (`cta_id` `report_job_target_open`,
`report_tailor_to_job`; `cta_location` `checker_report`).

`action`: `opened` ("Fix this in the builder", a top fix on the report, "Take
me to it" in the builder), `done` ("Done" and the check now passes or scores
higher), `not_yet` ("Done" and the check reads the same), `skipped`.

`fix_type` here is the issue's category, from `ISSUE_CATEGORIES`
(`lib/resumeChecker/issueCategories.ts`): `gulf_field`, `contact`, `summary`,
`action_verbs`, `metrics`, `bullets`, `wording`, `experience`, `education`,
`skills`, `dates`, `layout`, `length`, `links`. These are different words
from the fix events' `fix_type` list above, in the same parameter: filter by
event name.

Never sent: the check's wording, the evidence, anything from the CV, the
score as a number, the projected score, the report's id. A press on the
report also sends `report_carried_to_builder` (score band), as before.
Readings: queue viewed → opened → done, by category; `not_yet` / `done` per
category says which fixes people cannot complete.

### Builder, first screen

| Event | When | Parameters |
|---|---|---|
| `builder_start` (existing, now with a parameter) | the first edit of the CV in a tab | `entry_path` |
| `builder_step1_action` | see `action` below | `action`, `entry_path`, `field_group`, `error_reason` |

- `entry_path`: `checker_report` ("Fix in Builder"), `import_link` (www's
  "Already have a CV?"), `template_link` (www's "Use this template"),
  `saved_cv` (a CV was already saved in this browser), `site` (from www),
  `app` (from another page of the app), `direct` (no referrer), `other`.
  Worked out once per tab and kept, so a reload does not change it. The one
  thing that replaces it is a later arrival on one of the three links that
  say what they are for (`checker_report`, `import_link`, `template_link`).
  From 11 Dec 03:50 to the release of this rule the same day, a tab that had
  opened the builder before the checker kept its first value (`direct`,
  `site` or `saved_cv`) when its report carried it back: `checker_report` is
  undercounted for those hours.
- `action`: `import_clicked`, `describe_clicked`, `type_started` (first
  keystroke, once per tab), `next_clicked` (Continue went through),
  `error_shown` (Continue was stopped by a required field), `left` (the tab
  was closed or sent elsewhere with the first screen up and Continue not yet
  through, once per tab).
- `field_group` (the group of fields touched last, never a value): `name`,
  `headline`, `email`, `phone`, `location`, `photo`, `other`, `none`.
- `error_reason` on `error_shown`: `name_missing`, `email_missing`,
  `email_invalid`, `name_and_email`, `other`.

There is no `back_clicked`: the first screen has no Back button. `left`
stands in for "went away".

### AI helpers

| Event | When | Parameters |
|---|---|---|
| `ai_helper_used` | one AI request came back or failed | `helper`, `outcome` |

- `helper`: `improve_bullets`, `improve_summary`, `suggest_skills`,
  `bullet_rewrite`, `describe`, `tailor`, `cover_letter`, `linkedin_message`,
  `fix_rewrite` (checker 3B, held).
- `outcome`, read from the HTTP status only: `ok`, `nothing` (the route's
  honest decline, 422), `rate_limited` (429), `error`.

The JD Match analysis itself is counted by `jd_match_*`.

### Free tools (www)

| Event | When | Parameters |
|---|---|---|
| `free_tool_cta_click` | a CV or checker link on one of the four free tools | `tool_name`, `cta` |

- `tool_name`: `gratuity`, `notice`, `leave`, `resignation`.
- `cta`: `build` (to the builder), `check` (to the checker).

The CV links also keep their `cta_click` (with the same `cta_id` as before),
so that history is unbroken. The checker links fired nothing before.

### Exports

`cv_export` gains `export_count_bucket`: which export this is for the
browser, from the counter that already existed (`mmcv_export_asks`): `1`,
`2`, `3_5`, `6_plus`. It is `cv_export` that stays the key event.

Since 18 Dec 2026 (Step 1 experiment 1B) `cv_export` also carries
`email_present`: `yes` or `no`, whether the exported CV has a usable email
address. It is the experiment's guardrail: the first screen no longer
insists on an email, so the share of downloads without one has to be
readable. Never the address. Both download paths send it (the builder and
JD Match).

### Step 1 experiment 1B (18 Dec 2026)

Continue on the first screen no longer stops on an empty name or email, so
`builder_step1_action` changes on this date:

- `error_shown` is **not sent any more**. It stays on the list because the
  history has it.
- New `action` values, all on the closed list in `lib/analyticsEvents.ts`:
  - `skip_clicked`: "Skip for now" on the first screen.
  - `missing_shown`: Continue or Skip went through with a first name, last
    name or email missing, or the email malformed. `error_reason` says
    which, from the list `error_shown` used: `name_missing`,
    `email_missing`, `email_invalid`, `name_and_email`, `other`.
  - `email_prompt_shown`: the one-time email question came up in the
    builder's export dialog (CV with no email, browser not asked yet).
  - `email_prompt_accepted`: an address was saved from the question and the
    file downloaded.
  - `email_prompt_skipped`: "Download anyway" was pressed on the question.
    A question that was closed (Escape, "Go back and fix") is `shown` minus
    the other two.
- **Guided start (built 2026-12-21, NOT released).** Four more `action`
  values on the same event, so no new tag or variable is needed:
  - `start_shown`: the three start cards were drawn (an empty CV), once per
    tab.
  - `hand_clicked`: the "Fill by hand" card. The other two cards send the
    existing `import_clicked` and `describe_clicked`.
  - `headline_chip`: an example headline was tapped. Never which one, never
    its text.
  - `headline_later`: "Not sure yet" under the headline.
- `next_clicked` now means every press of Continue, not only the ones that
  passed validation. **The kept rate (Step 1 to Step 2) is still read from
  `builder_step`**, which did not change; `next_clicked` counts before and
  after 18 Dec are not comparable.
- The email question is asked by the builder only. JD Match's download keeps
  its dialog as it was (it lists a missing email) and sends `email_present`.

No new event name and no new trigger: the new values ride on
`builder_step1_action`. One new parameter key, `email_present`.

### Import review 5A (built 20 Dec 2026, NOT released, NOT in GTM)

| Event | When | Parameters |
|---|---|---|
| `import_review_action` | see `action` | `action`, `changes` |

`action`: `flags_shown` (the review opened with places marked "Check this";
`changes` is how many, capped at 99), `warning_two_columns`, `warning_scan`,
`warning_much_unplaced`, `warning_sections_not_found` (a warning about the
whole file was shown), `entry_moved`, `move_undone`, `unplaced_copied`.
5B adds one action word: `columns_read` (the file's two columns were read
one after the other; once, when the review opens).
No field, no reason per field, no text. Both keys already have their Data
Layer Variables. At release the event name goes on the
`CE - builder funnel events` trigger; not before the owner's yes.
## The Experience step (4A, built 2026-12-20, not released)

One new event, sent only through `trackExperienceAction()`:

| Event | When | Parameters |
|---|---|---|
| `builder_experience_action` | see `action` below | `action`, `error_reason` (only on `continue_blocked`) |
| `builder_education_action` | Education step (held, not in GTM): `continue_blocked`, `empty_entries_removed`, `empty_entries_restored`, `dates_swapped`, `skip_clicked` | `action` |

- `action`: `continue_blocked` (Continue stopped on a role with something
  missing), `empty_roles_removed` (Continue took cards nobody typed in off
  the list), `empty_roles_restored` (the toast's Undo put them back),
  `dates_swapped` ("Swap the dates" under an end before its start),
  `skip_clicked` ("Skip for now" on this step).
- `error_reason` on `continue_blocked`: `title_missing`, `company_missing`,
  `start_missing`, `achievements_missing`, `several`, `other`. The kind of
  field, never what was typed, never how many roles.

Both parameter keys already exist (`PARAM_KEYS`, and their Data Layer
Variables in GTM). **The event needs a trigger and a tag in GTM before it
reaches GA4**; that is left undone until the branch is approved for release.

## Rename mapping

Nothing was renamed. Where an event already existed it was kept:

| Asked for | What is used |
|---|---|
| import events in the builder | `cv_import`, `cv_import_failed` (unchanged) |
| builder steps | `builder_step`, `cv_section_completed` (unchanged) |
| export | `cv_export_started`, `cv_export` (unchanged, plus the bucket) |
| a click on a product link | `cta_click` (unchanged) |

## What changed in old numbers (11 Dec 2026)

- **Page views in the app drop.** Until this date each builder step change
  was a page view. Sessions and users are not affected; views per session in
  the app are not comparable across the date.
- **Checker report pages become one row.** Before, each report was its own
  page row with its id in the address. Rows from before the date still hold
  ids: only a GA4 data-deletion request removes them (the owner's decision).

## Custom dimensions in GA4

Event-scoped. Ten were registered on 11 Dec 2026: `entry_path`, `fix_type`,
`helper`, `score_band`, `match_band`, `action`, `field_group`,
`export_count_bucket`, `tool_name`, `cta`. `email_present` was added on
18 Dec 2026 (with `DLV - email_present` on the `cv_export` tag in GTM).
Seventeen existed, among them
the ones these events reuse: `surface`, `outcome`, `error_reason`,
`file_type`, `step_id`, `step_number`, `cta_id`, `cta_location`. That is 27
of the 50 a property may have.

## Microsoft Clarity (11 Dec 2026)

Clarity shows how a page is used: clicks, scrolling and a replay of the
session. It is separate from GA4 and gets far less. The rules are in
`lib/clarity.ts` (the same file in both repos) and its test.

| What | Rule |
|---|---|
| Who is recorded | Only a visitor whose analytics choice is "granted": outside the EU, UK and Switzerland until they opt out; inside, only after Accept. Before that the Clarity script is not requested at all. |
| Which pages | Every page except a checker report (`/resume-checker/report/…`), any address with a query name that is not on the short known list (`KEPT_QUERY_KEYS` plus six ad click ids), and any page opened by a full load from such an address. Clarity is stopped before the address changes to one of these and started again afterwards. |
| What it sees | Nothing readable. The project's masking mode is Strict and `<body>` carries `data-clarity-mask="true"`, so every text node is replaced by dots and every image is left out, in the browser, before anything is sent. Typed text is masked by Clarity in every mode. |
| Cookies | None until consent; then `_clck` (one year) and `_clsk` (one day). Removed on opt-out. Ad consent is always "denied": Clarity makes no call to `c.clarity.ms` or `c.bing.com`, and the security policy does not list them. |
| Events | The NAME of each event `track()` sends (for example `cv_export`), to filter recordings. No parameters, no custom ids, no `identify`. |
| Project settings | Masking: Strict. Cookies: off. Bot detection: on. Masked query parameters: `importedFrom`, `t`, `token`. No Google Analytics or Ads link. |
| Switch | `NEXT_PUBLIC_CLARITY_ID` in Vercel, Production only, in both projects. Unset means no Clarity. |

To make a static label readable in a recording, put
`data-clarity-unmask="true"` on that element only, never on a container that
holds something a person typed, uploaded or was sent by the AI. Nothing is
unmasked today.

Known limits: Clarity does not mask text that sits in a style sheet (none of
ours holds personal data), and it cannot see inside a canvas or another
site's frame. Clarity can tell that two visits were the same browser only
through its own cookie, which exists only after consent.

## Server side: the AI cost log

Not analytics, and not GA4: one anonymous row per call to the Claude API in
the Supabase table `ai_usage` (`lib/server/aiUsage.ts`,
`supabase/migrations/20261211_ai_usage.sql`): time, route, model, input and
output tokens, outcome, duration band, estimated cost. No text, no IP
address, no user, session or request id. Kept 12 months. Views:
`ai_usage_daily` and `ai_usage_per_report`; the migration ends with the
cost-per-export query.

## Free tools 6C (held, 2026-12-20)

No new event name. `cta_click` gains these ids (`cta_location` in brackets):
`cover_letter_end_build_cv`, `cover_letter_end_check_cv`,
`linkedin_message_end_build_cv`, `linkedin_message_end_check_cv`,
`jd_match_end_build_cv`, `jd_match_end_check_cv`, `jd_match_copy_result`
(`tool_end`); `jd_match_landing_upload_cv`, `jd_match_landing_paste_cv`,
`jd_match_landing_build_cv`, `jd_match_sample_open`,
`jd_match_sample_use_ad` (`jd_match_landing`);
`cover_letter_standalone_build_cv` (`cover_letter`). `cv_import` and
`cv_import_failed` gain `file_type=pasted_text`. Nothing typed is sent.
## Seniority layer (built 2026-12-20, NOT released)

One new event, `builder_layer_action`, with one parameter, `action`, from the closed list
`LAYER_ACTIONS` in `lib/analyticsEvents.ts`. It is **not in GTM**: the trigger and tag are
added only at release, on the owner's yes. `action` already has its Data Layer Variable.

| `action` | When |
|---|---|
| `stage_chosen` | the career-stage control was used. Never which stage: the stage stays in the browser |
| `board_opened`, `board_added`, `board_removed` | the Board & advisory roles row on the Experience step |
| `print_dob_on`, `print_dob_off`, `print_nationality_on`, `print_nationality_off` | a "print on my CV" switch was flipped. Never the value |
| `ai_accept_numbers_filled` | an AI suggestion was accepted with every "How many?" box filled |
| `ai_accept_number_dropped` | an AI suggestion was accepted with at least one box left empty |

No text, no organisation, no date and no stage is ever a parameter.
