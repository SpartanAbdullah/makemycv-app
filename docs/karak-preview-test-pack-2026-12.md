# Karak Credits: Preview test pack (written 22 Dec 2026)

For Abdullah, with Muse watching. One sitting, about 45 minutes. It runs
Karak Credits for the first time against the real Ziina **test** API, on a
Vercel **Preview** deployment that no visitor reaches.

**What this is not.** Not production, not live money, not a switch-on.
Nothing here changes www or app.makemycv.ae. No real card is charged: the
code can only create Ziina *test* payments (`test: true`), whatever key it
is given.

**The key.** Only Abdullah handles the Ziina key, and only by pasting it
into Vercel's own field. It is never pasted into a chat, an email, a
document, a screenshot or a commit. If a screenshot would show it, do not
take the screenshot.

Everything below marked "never done" has never been run. The first time is
this test. Where a step says what to expect, that is what the code and its
tests say will happen, not something seen on Ziina yet.

---

## VERIFY NAVIGATION AND THE POST-DOWNLOAD ROW (#111 and #112): the current sitting

Written 22 Dec 2026, after the retest on the redesign worked (dashboard
24,000, two "Credits bought +12,000" lines). About 10 minutes. No payment
in this one.

### Which address

| What | Address |
|---|---|
| Navigation only (#111, branch `karak-nav`) | `https://makemycv-app-kqie-git-karak-nav-abdullahs-projects-bb81c9b3.vercel.app` |
| **Navigation AND the post-download row (#112, branch `karak-finish`): use this one** | `https://makemycv-app-kqie-git-karak-finish-abdullahs-projects-bb81c9b3.vercel.app` |

The post-download dashboard row and the JD Match price sentence were built
after #111, so **they are not on the #111 address**. The `karak-finish`
address has everything #111 has plus those two, so one sitting there covers
both. Call it PREVIEW3. It is a new address: Vercel login first, then **sign
in again** with the same email as before.

### Expected balance

**24,000 credits**, before and after: nothing is bought here, and the test
rows have not been cleaned up yet. (After the cleanup at the end of this
document it reads 0.) If you tailor a CV during this sitting the first one
is free for this account, so it still reads 24,000.

### Steps, with the pictures for Muse (N1 to N7)

Use a laptop, then repeat steps 2, 3 and 6 on a phone if you can.

1. Open `PREVIEW3/credits`, sign in with the email code. Expect the pill
   "◆ 24,000 credits" and, under the logo, the nav **Dashboard · My main CV
   · Check my CV · Tailor for a job · Credits** with "Credits" filled in.
2. In the nav press **My main CV**. **N1, builder header signed in:** in the
   top bar, a small **house** button between the score and the lightbulb.
   Hover it: "My dashboard". There must be **no balance, no pill and no
   word about credits** anywhere in the builder. (On a very wide screen the
   button also shows the words "My dashboard".)
3. Go to the Review step and press **Download CV as PDF**. The PDF
   downloads. **N2, post-download card:** the green card at the top now has,
   as its last line, "Keeping track of where you applied? **Go to my
   dashboard**". Above it is the usual single row (for a first download in
   this browser, the "Tailor it to the job ad" offer). No balance on it.
4. Press **Go to my dashboard**. **N3, dashboard:** the nav at the top with
   "Dashboard" filled in, "Welcome back", **24,000** credits, and "Recent
   credits" with two "Credits bought +12,000" lines.
5. Round trip: in the nav press **My main CV**, change the headline to
   anything, press the house button, then **My main CV** again. Expect the
   new headline still there and still signed in. No picture needed; just say
   it held.
6. In the nav press **Check my CV**. **N4, checker header:** beside the logo
   at the top, a "My dashboard" link. No pill.
7. In the nav (from the dashboard) press **Tailor for a job**. **N5, JD
   Match:** in the header, "My dashboard" beside the pill "◆ 24,000
   credits"; and in the introduction text the new sentence, "Matching your
   CV to the ad is free. Your first AI-tailored CV is free; after that,
   tailoring uses 1,000 Karak Credits a time (see credits). Building your CV
   and downloading it stay free, with or without credits."
8. **N6, signed out.** On the dashboard press Sign out, then open
   `PREVIEW3/builder`: the house button is gone and the bar is what it
   always was. Download once more from Review: **N7**, the card has no
   dashboard line.

Send Muse N1 to N7 and one line: "24,000 throughout; round trip kept the
edit; signed out is clean". Anything that differs from "Expect": a picture
and the step number to Claude.

### Then the cleanup

The cleanup SQL is in the next section ("Cleanup after the retest"). Run it
once the sittings are over. Its "expected after the retest" numbers still
apply: `ledger_rows` 2, `credits_total` 24000, `payment_rows` 2 or more,
`live_payments` 0, `users` 7 (add one mark if you tailored while signed in).
After it: all zero, `users` 7, and the Preview shows a balance of 0.

---

## RETEST on the redesign (#110), then cleanup: do this one now

Written 22 Dec 2026 after the first test purchase worked (Job Hunter,
12,000 credits, after one "Check again"). This section replaces "The short
test" and its cleanup below for today; those are kept as the record of the
first run.

**Preview for the redesign** (branch `karak-polish`, draft #110):
`https://makemycv-app-kqie-git-karak-polish-abdullahs-projects-bb81c9b3.vercel.app`
Call it PREVIEW2. It is a different address from the first Preview, so
**you have to sign in again there**: a sign-in belongs to one address.
Checked 22 Dec: it is built, it has the same variables (they are set for all
Preview branches), and it answers with the credits switch on, Ziina offered.

### What is in the database right now (read 22 Dec, before the retest)

| | Now |
|---|---|
| Accounts | 7 (the same 7 as before the first test: you signed in with an account that already existed) |
| Payments | 1, paid, test |
| Credit lines | 1: +12,000 |
| Live (non-test) payments | 0 |
| Marks, status notes, saved applications | 0 |

### Expected balances, so nothing is a surprise

Sign in on PREVIEW2 with **the same address as the first test**.

| Moment | Balance | Why |
|---|---|---|
| Right after signing in, before buying | **12,000** | the first test's credits are still in that account. This is correct, not a leftover bug |
| After the second Job Hunter purchase | **24,000** | 12,000 + 12,000 |
| "Just added" on the thank-you screen | **+12,000** | what this payment added, not the total |

If you sign in with a different address instead, read 0 before and 12,000
after, and the account count below becomes 8.

### Steps (10 minutes), with the pictures for Muse (R1 to R5)

1. Open `PREVIEW2/credits` (Vercel login first). Sign in with email and the
   6-digit code. Expect the pill "◆ 12,000 credits" at the top and "Your
   balance: 12,000 credits".
2. **R1, pricing compare.** On a laptop: three packs side by side, Job
   Hunter in the middle in navy with "Recommended". Each card shows the
   credits large, the price (AED 29 / 59 / 99), "That works out at AED 4.92
   per tailored CV" on Job Hunter, six ticked rows, and "Get 12,000
   credits". Take it again at phone width if you can (Job Hunter should be
   the first card).
3. On Job Hunter press **Get 12,000 credits**. Expect Ziina's page asking
   for AED 59.00. Pay with the test card as before. No real charge.
4. **R2, thank-you screen.** Expect a navy screen with no packs under it:
   a crown, "You're Pro.", "Your credits are ready — fit your CV to the
   next job.", "Payment received for your Job Hunter pack.", "Just added **+12,000** credits",
   "Your balance **24,000**", and three buttons with "Tailor my CV for a
   job" in gold. A little confetti falls once (none if your device is set
   to reduce motion).
   - If you see "Almost there: your payment is being confirmed" instead,
     that is the same pending state as last time. Wait ten seconds, press
     **Check again**. It should turn into the thank-you screen, still with
     "+12,000" and "24,000". Take a picture of both.
   - If the balance says 24,000 but there is no "Just added" box: say so.
     It means the page did not learn which pack it was; the credits are
     right either way.
5. Press **Tailor my CV for a job**. **R3, header pill**: on the JD Match
   page, the pill "◆ 24,000 credits" in the header, top right. (You do not
   need to run a match.)
6. Tap the pill. **R4, dashboard**: "Welcome back" (no first name yet: it
   comes from a saved application, and this account has none), **24,000**
   credits, "Enough for 24 tailored CVs, or 20 full job packs.", "12,000
   of them expire in 364 days." or 365, "Tailor for a new job" in green, three
   quick actions, the empty state "Your first application starts with one
   job ad", and **Recent credits** with two lines "Credits bought +12,000".
7. **R5, the free zone is unchanged.** Open `PREVIEW2/builder`. Expect no
   pill and no mention of credits anywhere. (Decided: it stays that way.)

Send Muse R1 to R5 and one line: "12,000 before, 24,000 after, thank-you
screen immediate / needed Check again". Then say "retest done" to Claude.

Optional, only if you want to see a spend: on JD Match paste a job ad, run
the match, and tailor once. The pill should drop by 1,000 (or the first one
is free if this account has not used its free tailoring: then it stays at
24,000). If you do this, the cleanup below still covers it.

### Cleanup after the retest (paste into Supabase → project makemycv → SQL Editor)

Run the three blocks in order. **Only safe today**, while every row in
these tables comes from these two tests. Once a real customer has bought
credits, never run block 2.

**Block 1: check. Do not go on unless `live_payments` is 0.**

```sql
select
  (select count(*) from public.pro_credit_ledger)                   as ledger_rows,
  (select coalesce(sum(delta), 0) from public.pro_credit_ledger)     as credits_total,
  (select count(*) from public.pro_payments)                         as payment_rows,
  (select count(*) from public.pro_payments where test is not true)  as live_payments,
  (select count(*) from public.pro_credit_marks)                     as marks,
  (select count(*) from public.pro_users)                            as users;
```

Expected after the retest: `ledger_rows` 2, `credits_total` 24000,
`payment_rows` 2 (one more for each time you pressed a pay button without
finishing), **`live_payments` 0**, `marks` 0, `users` 7. If you also
tailored once: `ledger_rows` 3 and `credits_total` 23000, or `marks` 1 and
the same totals if it was the free one.

**Block 2: remove the test rows.**

```sql
-- Every credit line: the ledger was empty before the two tests.
delete from public.pro_credit_ledger;
-- Every test payment: the table was empty before the two tests.
delete from public.pro_payments where test = true;
-- Marks (the free-tailoring note, a pack's used letter): empty before the tests.
delete from public.pro_credit_marks;
```

**Block 3: check again.** Run block 1 once more. Expected: `ledger_rows` 0,
`credits_total` 0, `payment_rows` 0, `live_payments` 0, `marks` 0,
`users` 7.

What is deliberately left alone: your account (it existed before the
tests), any application you saved while tailoring (it is yours; delete it
from "Your applications" if you do not want it), and Ziina's own list of
test payments (not money; nothing to undo). After block 2 the Preview will
show a balance of 0.

---

## Status on 22 Dec 2026, and the short test

**Done:**

- Both migrations are **applied to the production database** (Supabase
  project `makemycv`, eu-west-1), on the owner's decision, through the
  Supabase SQL editor. Each answered "Success. No rows returned". Checked
  afterwards: eight `pro_*` tables, `pro_payments` with 16 columns and its
  link to the account set to "set null", `pro_credit_ledger` with 8 columns,
  row level security on for all of them. **Section 1a below is done; do not
  run it again** (it is safe to, but there is no need).
- Counts straight after: 7 accounts, 0 applications, and **0 rows** in
  `pro_credit_ledger`, `pro_payments`, `pro_credit_marks` and
  `pro_application_tracking`. That is the baseline for the cleanup.
- Production, checked after the migrations: `/credits`, `/dashboard`,
  `/admin/refunds` and `/api/credits` answer 404; the builder, the checker,
  JD Match and the cover letter tool answer 200; `/api/account` and the
  ratings summary answer as before.
- The Preview has the five variables and answers with the credits switch
  on, Ziina offered and the free trial available (section 1b and 1c are
  done too).

**Not done, and why:** nobody has signed in on the Preview yet, so the
signed-in credits page has not been seen. Signing in needs the 6-digit code
from an inbox, which is the owner's to read. It is step 2 of the short test
below, and "without error" there means what step 2 says.

### The short test: one Job Hunter purchase (10 minutes)

PREVIEW is
`https://makemycv-app-kqie-git-karak-gates-abdullahs-projects-bb81c9b3.vercel.app`.
Vercel asks for the Vercel login first. Take the screenshots marked **M1 to
M5** for Muse.

1. Open `PREVIEW/credits`. Expect the amber "Test mode" line, the six-line
   free list, Job Hunter first at AED 59, and "Sign in above to use the pay
   buttons." **M1**: the page.
2. "Sign in with email" → an address you can open → the 6-digit code.
   **Use an address that is not one of your real accounts** if you want the
   cleanup to be "Delete account" (see the cleanup). Expect, with no red
   text anywhere: "Your balance: **0** credits", "Signed in as …", and the
   **Pay by card** buttons no longer greyed. That is the signed-in page
   loading without error. **M2**.
   - If instead the page stays on "Sign in to buy credits" after the code,
     or the balance line never appears: reload once. If it is still so,
     stop and tell Claude: the app could not read the new tables.
3. On **Job Hunter**, press **Pay by card**. Expect to land on Ziina's page
   (address on ziina.com) asking for **AED 59.00**. **M3**: Ziina's page
   before paying.
4. Pay on Ziina's test page: any card number, expiry and CVV it accepts as a
   test. The payment is a test (`test: true`): **no real charge**.
5. Expect to come back to `PREVIEW/credits` (the address must begin with
   PREVIEW) with "Payment received. Your credits are in your balance." and
   "Your balance: **12,000** credits". **M4**.
   - If it says "Your payment is still being confirmed. No credits have
     been added yet.", wait ten seconds and press **Check again**. Expect
     12,000 then. **M4** is that screen, and a second picture after.
   - If it says "The payment did not go through and you were not charged."
     although you paid on Ziina: stop and tell Claude. No credits are
     granted in that case, by design: Ziina's answer did not say
     "completed for AED 59.00".
6. Reload the page twice. Expect **12,000** both times (never 24,000).
   **M5**: `PREVIEW/dashboard`, showing "12,000 credits".

Send Muse M1 to M5 and one line: the balance you saw, and whether step 5
was immediate or needed "Check again". Check each picture for one thing
first: no Vercel settings screen in it.

### The rows this test creates

All in the production database, all from the Preview:

| Table | Rows | What |
|---|---|---|
| `pro_users` | 1 (none if the address already has an account) | the address you signed in with |
| `pro_login_codes` | 1 | a hash of the 6-digit code; it removes itself within a day or two |
| `pro_sessions` | 1 | the sign-in on that browser |
| `pro_payments` | 1 | `ziina`, `job_hunter`, 12000 credits, `amount_minor` 5900, `AED`, status `paid`, `test` true, Ziina's intent id in `provider_ref`. One more row with status `created` or `cancelled` for each time you pressed Pay and did not finish |
| `pro_credit_ledger` | 1 | `purchase`, `delta` +12000, `ref` `pay:` and the payment's id, `expires_at` twelve months on |
| `pro_credit_marks`, `pro_application_tracking`, `pro_applications` | 0 | nothing, unless you also tailor a CV |

Outside the database: one completed test payment in Ziina's dashboard, and
short-lived rate-limit counters that expire by themselves.

### Cleanup after the short test

Supabase → project `makemycv` → SQL Editor. Run the check first, then the
three deletes, then the check again.

```sql
-- CHECK. Before cleanup expect: ledger 1, payments 1 or more. After: 0 and 0.
select
  (select count(*) from public.pro_credit_ledger) as ledger_rows,
  (select count(*) from public.pro_payments)      as payment_rows,
  (select count(*) from public.pro_payments where test is not true) as live_payments,
  (select count(*) from public.pro_users)         as users;
```

`live_payments` must be 0 before you go on (it cannot be anything else:
the code only makes test payments). Then:

```sql
-- 1. The test credits. The ledger was empty before the test.
delete from public.pro_credit_ledger where reason = 'purchase' and ref like 'pay:%';
-- 2. The test payments. The table was empty before the test.
delete from public.pro_payments where test = true;
-- 3. Marks, only if you also tailored a CV while signed in.
delete from public.pro_credit_marks;
```

Then the account you signed in with:

- If it was a throwaway address: on `PREVIEW/credits` press **Delete
  account**. (If you do this BEFORE the SQL above, the delete question will
  say the 12,000 credits are refunded pro rata, and the payment row stays
  with a refund figure and no user: statement 2 above removes it.)
- If it was your real account: leave it. It holds nothing new after the
  three statements.

After cleanup the check should read `ledger_rows 0, payment_rows 0,
live_payments 0`, and `users` 7, or 8 if a new address was used and kept.
In Ziina nothing needs undoing: a test payment is not money.

**Do not run these deletes once real customers exist.** They are written
for today, when every row in these tables is from this test.

---

## 0. Before you start (5 minutes)

| Need | Where |
|---|---|
| The branch | `karak-gates` (draft pull request #109, which contains #108) |
| A Ziina account with its API key | Abdullah's, already open |
| A Ziina test card | Ziina's developer docs list them (docs.ziina.com). The docs gave 4242 4242 4242 4242 with any future date and any CVC when read on 21 Dec; check the page on the day |
| The Supabase project used by Preview | See the warning below |
| An email inbox you can open | for the 6-digit sign-in code |

**Checked 22 Dec: Preview uses the PRODUCTION database.** The Preview
deployment of this branch returns exactly what production returns from the
ratings summary (the same 53 ratings, the same average, the same quote), so
its `SUPABASE_URL` points at the same Supabase project. The two migrations
below are therefore applied to the **production** database. They only add
tables and columns
and loosen one link; nothing existing is removed or rewritten, and with the
switch off in production nothing reads them. It is still the owner's call:

- **Option A (simplest):** apply the two migrations to the production
  Supabase project. Test accounts and test payments made during this test
  land in the real tables and are deleted at the end (section 6).
- **Option B (cleanest):** a second, free Supabase project for Preview,
  with all the `supabase/migrations/*.sql` files applied in date order, and
  Preview's `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` pointed at it.
  Nothing from the test ever touches production data. About 20 minutes more.

Creating a Supabase project is creating an account-level resource: Abdullah
does that himself if he picks B.

---

## 1. Vercel steps, exactly (10 minutes)

All in Vercel → the **app** project (the one that serves app.makemycv.ae),
not the site project.

### 1a. The database (once)

Supabase → the project chosen above → SQL Editor. Run, in this order, the
full contents of:

1. `supabase/migrations/20261221_karak_credits.sql`
2. `supabase/migrations/20261222_karak_gates.sql`

Expected: "Success. No rows returned" twice. Then Table Editor shows
`pro_payments`, `pro_credit_marks` and `pro_application_tracking`, and
`pro_credit_ledger` has the new columns `expires_at` and `action`.

### 1b. Environment variables

Settings → Environment Variables. For **each** row: paste the name, paste
the value, tick **Preview only** (untick Production and Development), and
under "Preview" choose the branch **`karak-gates`** so no other preview gets
them. Save.

| # | Name | Value | Notes |
|---|---|---|---|
| 1 | `ZIINA_API_TOKEN` | the Ziina API key | Tick **Sensitive**. Abdullah pastes it himself |
| 2 | `PAYMENTS_MODE` | `test` | the only value that does anything |
| 3 | `NEXT_PUBLIC_KARAK_CREDITS` | `1` | |
| 4 | `TRIAL_HASH_SECRET` | any long random string (40+ characters) | Tick Sensitive. A password generator will do |
| 5 | `ADMIN_EMAILS` | the one email address Abdullah will sign in with for the refunds list | lower case, no spaces |

Already set for Preview and needed (check they are there, change nothing):
`NEXT_PUBLIC_APPLICATION_PACK=1`, `NEXT_PUBLIC_PRO_ACCOUNTS=1`,
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
`ANTHROPIC_API_KEY`, `KV_REST_API_URL`, `KV_REST_API_TOKEN`.

Not set in this test: `NEXT_PUBLIC_KARAK_LAUNCH_START` (so prices are the
full prices), `ZIINA_WEBHOOK_SECRET` (payments work without a webhook).

### 1c. Redeploy

Deployments → the latest deployment of branch `karak-gates` → ⋯ →
**Redeploy** (leave "Use existing Build Cache" unticked: `NEXT_PUBLIC_`
values are fixed when the code is built). Wait for "Ready". Open it with
**Visit**. The Vercel project is named **`makemycv-app-kqie`**, and in its
Deployments list these builds show under **Preview**, not Production. The
address that always points at the newest build of this branch is
`https://makemycv-app-kqie-git-karak-gates-abdullahs-projects-bb81c9b3.vercel.app`.
Call it PREVIEW below.

(22 Dec: the five variables were set by Abdullah for all Preview branches,
and a build made after them is live at that address. It answers with the
credits switch on, Ziina offered and the free trial available, so the key,
`PAYMENTS_MODE` and `TRIAL_HASH_SECRET` reached it. The migrations of 1a
still have to be applied before signing in there.)

If Vercel asks you to log in to see the preview, that is Vercel's own
protection for preview deployments: log in with the Vercel account.

### 1d. One thing that will not work on a preview address, and why it is fine

Sign-in checks that a request comes from the app's own address. The code
accepts the address the page was served from, so sign-in works on PREVIEW.
The session cookie is for PREVIEW only: being signed in on app.makemycv.ae
does not sign you in here, and the reverse.

---

## 2. The test flow (25 minutes)

Use a normal browser window on a laptop, and repeat steps 2.2, 2.4 and 2.9
once on a phone. Use a made-up CV (the builder's own example text is fine).
Take each screenshot named **S1…S12** as you go; they are the pack for Muse.

### 2.1 Switched on, and still test mode

Open `PREVIEW/credits`.

- Expect: an amber line at the top, "Test mode. Payments on this page are
  test payments: no real money is taken and no real card is charged."
- Expect: "Free, and staying free" with six lines, above the packs.
- Expect: Job Hunter first and full width, AED 59; Starter AED 29;
  Career Marathon AED 99. Nothing crossed out.
- Expect: under the packs, "Sign in above to use the pay buttons." and only
  **Pay by card** buttons (no PayPal: it has no keys).
- **S1**: the whole page.

If instead the page says "Payments are not switched on yet": `PAYMENTS_MODE`
or `ZIINA_API_TOKEN` did not reach this deployment. Check 1b's "Preview"
tick and redeploy. If the page is a 404: `NEXT_PUBLIC_KARAK_CREDITS` did not.

### 2.2 The free things are still free

Open `PREVIEW/builder`, type a name and one job, go to Review, press
"Download CV as PDF".

- Expect: the PDF downloads. Nothing on the way mentions credits or sign-in.
- **S2**: the Review step after the download.

### 2.3 The free tailored CV

Open `PREVIEW/jd-match`, paste any real-looking job ad, press "Find my
gaps", scroll to "Prepare my application for this job".

- Expect, above the button: "Your first tailored CV is free. After that,
  tailoring costs 1,000 credits. Building and downloading your CV is always
  free."
- Press "Tailor my CV". Expect a plan of changes (this is a real AI call,
  a fraction of a cent).
- **S3**: the card with the free line, before pressing.
- Reload, run the match again. Expect now: "Tailoring costs 1,000 credits
  (your free one is used). See credits and sign in."
- Press "Tailor my CV" anyway. Expect in red: "This costs 1,000 credits.
  Nothing was charged. Your CV and its downloads stay free." with a "See
  credits" link.
- **S4**: that refusal.

### 2.4 Sign in

`PREVIEW/credits` → "Sign in with email" → your address → the 6-digit code
from the inbox.

- Expect: "Your balance: 0 credits" and the pay buttons come alive.

### 2.5 A payment that succeeds (the first real call to Ziina; never done)

On Starter, press **Pay by card**.

- Expect: the browser goes to a Ziina page (address on ziina.com) asking
  for AED 29.00. Whether Ziina marks the page as a test I do not know: note
  what it shows.
- **S5**: Ziina's page (it shows no key).
- Pay with the test card.
- Expect: back on `PREVIEW/credits` with "Payment received. Your credits
  are in your balance." and "Your balance: 3,000 credits". The address bar
  ends in `/credits` with nothing after it.
- **Watch the address you come back to.** It must begin with PREVIEW. If
  Ziina sends you to `app.makemycv.ae` instead (a 404 there), the app read
  its own address wrongly on Vercel: stop and tell Claude. Nothing is lost:
  open `PREVIEW/credits` and the page's own re-check finds the payment.
- **S6**: that.

What could differ, and what it means:

| You see | Meaning |
|---|---|
| "The payment page could not be opened. You were not charged." | Ziina refused the request to create the payment. Most likely the key (wrong one, or not a key that can create payments). Nothing was created |
| "Your payment is still being confirmed. No credits have been added yet." with **Check again** | Ziina had not finished when you came back. Press Check again after a few seconds. This is a normal state, not a fault |
| "The payment did not go through and you were not charged." after paying | Ziina's status came back as something other than `completed` for AED 29.00 exactly. **Stop and tell Claude**: it means Ziina's test replies differ from its documentation (for example the amount in a different unit). No credits are ever granted in that case, by design |

### 2.6 Looking again gives nothing more

Reload `PREVIEW/credits` three times. Each load asks Ziina again about
recent payments.

- Expect: balance still **3,000**. Not 6,000.

(That the success address itself, opened again and again, grants nothing is
proven by the unit tests: the browser does not keep that address where you
can reach it.)

### 2.7 A cancelled payment

On Career Marathon, press Pay by card, and on Ziina's page use its cancel or back link.

- Expect: "You left the payment page. Nothing was charged." Balance 3,000.
- **S7**: that.

### 2.8 Spending, and the refusal

`PREVIEW/jd-match`, run a match again.

- Expect above the button: "You have 3,000 credits." and two choices,
  "Tailored CV: 1,000 credits" and "Full job pack: 1,200 credits, adds a
  cover letter and a recruiter message (1,500 if bought one by one)".
- Choose **Full job pack**, press "Tailor my CV". Expect a plan.
- **S8**: the two choices, before pressing.
- `PREVIEW/credits`: expect **1,800**.
- Accept the plan ("Accept all"), then "Write the cover letter" from the
  pack card, fill company and job title, write it. Expect a letter and the
  balance still **1,800** (the pack covered it).
- Wait a minute (the tool allows two tailorings a minute; a third inside
  the minute is turned away and refunded). Run a match once more, choose
  Tailored CV, tailor: balance **800**.
- Once more: expect "That is 200 more than you have. Top up." under the
  choices; press anyway and expect the red refusal with "You have 800."
- **S9**: that refusal.
- Open `PREVIEW/builder?step=review`, download the PDF. Expect it to
  download. (Out of credits never blocks a download.)

### 2.9 The dashboard

`PREVIEW/dashboard`.

- Expect: "Tailor for a new job", "800 credits" with Top up, and a card per
  accepted plan with "match NN → NN" on those made today.
- Tap **Interview** on one card, type a company name, tap elsewhere.
  Reload the page. Expect both still there.
- **S10**: the dashboard (phone).

### 2.10 Deleting the account, and the refunds list

On the dashboard press "Delete account".

- Expect the question to end: "Your 800 unused credits are refunded in
  proportion to what you paid, to the card or account you paid with. We do
  this by hand after the account is deleted."
- **S11**: the question.
- Confirm. Expect to be signed out.

Now sign in again **with the address in `ADMIN_EMAILS`** (if that is the
address you just deleted, signing in simply makes a new, empty account) and
open `PREVIEW/admin/refunds`.

- Expect one row: **AED 7.73 of AED 29.00 paid** (800 of 3,000 credits:
  2900 × 800 ÷ 3000 = 773 fils), "Test payment: no real money was taken, so
  there is nothing to send", the Ziina reference, today's two dates and
  "refund by" a date 60 days from today.
- **S12**: the row. (The reference is a payment id, not a key. It is fine
  in a screenshot for Muse; do not post it publicly.)
- Press "Mark as paid" → "Yes, I refunded AED 7.73". Expect it to move to
  "Marked as paid". Nothing is sent to Ziina.
- In a private window, not signed in, open `PREVIEW/admin/refunds`. Expect
  "Not found".

---

## 3. What the tables should hold afterwards

Supabase → Table Editor. Amounts in fils. `…` is an id.

**`pro_payments`** (after 2.10; the cancelled Career Marathon checkout was removed with
the account because it never became a payment):

| provider | pack_id | credits | amount_minor | currency | status | test | provider_ref | user_id | account_deleted_at | refund_due_minor | refund_done_at |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ziina | starter | 3000 | 2900 | AED | paid | true | Ziina's intent id | *empty* | today | 773 | today (after "Mark as paid") |

**`pro_credit_ledger`** just before the deletion in 2.10 (it is empty for
that user afterwards):

| reason | delta | action | ref | expires_at |
|---|---|---|---|---|
| purchase | +3000 | | `pay:…` (the payment's id) | 12 months from today |
| spend | −1200 | job_pack | `spend:…` | |
| spend | −1000 | tailor | `spend:…` | |

Balance 800. No line for the free tailoring in 2.3 (it was before sign-in),
none for the pack's cover letter (covered: it is a row in
`pro_credit_marks`, `pack:…:letter`), none for the refused attempt in 2.8,
none for the cancelled payment. If a tailoring failed along the way, expect
a `spend` line and a `refund` line with the same reference after
`refund:`; together they change nothing.

**After the deletion:** `pro_users`, `pro_sessions`, `pro_applications`,
`pro_application_tracking`, `pro_credit_ledger` and `pro_credit_marks` hold
nothing for that person. `pro_payments` holds the one row above, with no
user.

**In Ziina's dashboard:** one completed test payment of AED 29.00 and one
abandoned one of AED 99.00. No live payment.

---

## 4. What to send Muse

S1 to S12 and three numbers: the balance after 2.5 (3,000), after 2.8
(800), and the refund figure in 2.10 (AED 7.73). Plus one line on anything
that did not match "Expect". Before sending, look at each picture once for
two things: no Vercel variable screen, and no real card number.

Synthetic versions of most of these screens (made-up data, no Ziina) are in
`_cowork/karak-credits-2026-12/part3/`: pricing, dashboard, the refusal,
the delete question, the refunds list and its "Not found".

---

## 5. If something goes wrong

- A page shows an error or a state not described here: take a screenshot,
  note the time, stop. Nothing in this test can charge a real card or
  change production, so there is no emergency.
- Vercel → the deployment → **Logs**: lines that start `[credits]` hold a
  route name and one word (for example `server_error`), never the key, an
  email address, an amount or an id, so they are safe to copy to Claude. A
  refusal by Ziina is not logged at all: the page's own message is the
  record of it.

## 6. Rollback (5 minutes)

Nothing was released, so rollback is cleaning up the Preview.

1. Vercel → Settings → Environment Variables: delete the five variables of
   1b (`ZIINA_API_TOKEN`, `PAYMENTS_MODE`, `NEXT_PUBLIC_KARAK_CREDITS`,
   `TRIAL_HASH_SECRET`, `ADMIN_EMAILS`). Redeploy `karak-gates`. Expect
   `PREVIEW/credits` to be a 404 again.
2. Test data, if Option A was used (the production database): the test
   account is already deleted. In `pro_payments` delete the rows whose
   `test` is true **and** whose `created_at` is today. If the admin sign-in
   made a new account, delete it from the app ("Delete account") or leave
   it: it is an ordinary empty account.
3. The migrations can stay: with the switch off nothing reads the new
   tables or columns. To take them out as well (only if nothing else has
   used them): drop `pro_application_tracking`, `pro_credit_marks` and
   `pro_payments`, and drop the columns `expires_at` and `action` from
   `pro_credit_ledger`. Dropping tables is not undoable; there is no reason
   to do it unless the whole feature is abandoned.
4. In Ziina: nothing to undo. Test payments are not money. If the key was
   ever shown anywhere it should not have been, make a new one in Ziina and
   delete the old one.
5. Production was never touched: no variable was set for Production, so
   there is nothing to roll back there. Check anyway:
   `https://app.makemycv.ae/credits` is a 404.

## 7. What this test does not cover

- PayPal (no sandbox app).
- A webhook from Ziina (not registered; not needed).
- A refund made in Ziina and read back by the app.
- The launch offer (no start date set).
- The 60-day and 30-day refund edges and the 5-year removal: these depend
  on time passing and are covered by unit tests, not by a sitting.
- Decision 7 (accepting a plan must not change the main CV): not built
  yet, so in 2.8 the builder's CV **does** change when you accept. That is
  the known gap, and the reason this stays a Preview test.
