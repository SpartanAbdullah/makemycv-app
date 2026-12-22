# MakeMyCV Pro: switch-on runbook

Written 22 Dec 2026 for Abdullah. Every step here is yours, except the merge in
C0, which Claude Code does after Yes 1. Values are typed by you into Vercel, Supabase, Ziina,
PayPal or GTM, and never into a chat, a document, a screenshot or a commit.

## The two yeses

| | Say exactly | What it allows |
|---|---|---|
| **Yes 1** | "Switch-on yes: merge the two Pro switch-on PRs and start the owner-only test." | Merging the held PRs (nothing changes for visitors), and Parts A to D below: test money, seen by you only. |
| **Yes 2** | "Real-money yes: open MakeMyCV Pro for sale." | Part E: real cards are charged. Say it only after Part D passed. |

Neither yes includes the other. Yes 1 never charges anybody. AI fixes (the
bullet-fix session) are a third, separate decision: until it is made, leave
`NEXT_PUBLIC_AI_FIXES` and `NEXT_PUBLIC_PRO_FIXES` unset, and the pages keep
saying "it comes later".

## Before Yes 1: settle these

| # | What | Why it matters | If you skip it |
|---|---|---|---|
| 1 | **Vercel plan.** Team Settings, Billing: move to Pro (USD 20 a month). | Vercel's Hobby plan is for non-commercial use. Selling packs is commercial. | Vercel can pause both sites. |
| 2 | **The 50% launch offer.** Ask the authority that issued the trade licence whether this online discount needs a permit, and get the answer in writing. | UAE rules require a permit for promotions; fines are high. | Launch **without** an offer: leave the launch date empty (Part C, row 8). Prices are then simply 29 / 59 / 99 and no page mentions an offer. |
| 3 | **Who the seller is.** The licensed name, licence number, address and phone, for the terms page. | UAE online-sales rules expect a buyer to see who sells. The page prints only what you type and invents nothing. | The page shows "MakeMyCV.ae, operated from Dubai" and the email address only. |
| 4 | **Terms, refunds and privacy text.** Have someone who knows UAE consumer law read them. | They were written from the rules you decided, not by a lawyer. They are in English only; the rules ask for Arabic in places. | Known risk. |
| 5 | **Accountant.** Is 5 years the right time to keep payment records? Which invoice must a buyer get? | You parked this. Corporate-tax payers may need 7 years. | Known risk. The pages say 5 years. |

Ziina's written approval: you decided not to ask. Known risk, written down in
section G.

---

## Part A. GTM (about 10 minutes; can be done today)

tagmanager.google.com, container `GTM-5H2LMVJT`. Live version today: 15.
Versions: write down the live number first. All variables used below exist.

### A1. Three triggers

Triggers, **New**, **Custom Event**, tick **Use regex matching**, "This
trigger fires on": **All Custom Events**.

| Trigger name | Event name (paste exactly) |
|---|---|
| `CE - held stack events` | `^(import_review_action\|fix_queue_(viewed\|action)\|fix_rewrite_action\|builder_(experience\|education\|layer)_action\|bullet_coach_action\|report_share_action)$` |
| `CE - MakeMyCV Pro events` | `^(pro_view\|pro_cta_click)$` |
| `CE - Karak Credits events` | `^(pricing_view\|checkout_(started\|completed\|pending\|failed)\|credits_(spent\|refused)\|dashboard_action)$` |

(In this table a `\|` is one plain `|`. The same three lines, ready to copy:)

```
^(import_review_action|fix_queue_(viewed|action)|fix_rewrite_action|builder_(experience|education|layer)_action|bullet_coach_action|report_share_action)$
^(pro_view|pro_cta_click)$
^(pricing_view|checkout_(started|completed|pending|failed)|credits_(spent|refused)|dashboard_action)$
```

### A2. Three tags

Tags, **New**, **Google Analytics: GA4 Event**. Measurement ID: the same one
the other event tags use. Event Name: `{{Event}}`. Event Parameters, one row
each:

| Tag name | Parameters (name = value) | Trigger |
|---|---|---|
| `GA4 - held stack events` | `action` = `{{DLV - action}}`, `changes` = `{{DLV - changes}}`, `surface` = `{{DLV - surface}}`, `fix_type` = `{{DLV - fix_type}}`, `error_reason` = `{{DLV - error_reason}}` | `CE - held stack events` |
| `GA4 - MakeMyCV Pro events` | `surface` = `{{DLV - surface}}` | `CE - MakeMyCV Pro events` |
| `GA4 - Karak Credits events` | `variant` = `{{DLV - variant}}`, `rail` = `{{DLV - rail}}`, `outcome` = `{{DLV - outcome}}`, `action` = `{{DLV - action}}`, `context` = `{{DLV - context}}` | `CE - Karak Credits events` |

If a variable is not in the list when you type `{{`, stop and say which one.

### A3. Check and publish

1. **Preview**, address `https://www.makemycv.ae/pro`. Scroll down, press "Try
   your first tailor free". The Pro tag fires; `surface` is filled; there is
   no other parameter.
2. **Submit**, version name `v16: held stack, MakeMyCV Pro and Karak events`,
   **Publish**. Write down the time.
3. No price, email address or payment number is ever sent. None of these is
   a key event: `cv_export` stays the number the product is judged on.

Undo: Versions, 15, Publish.

---

## Part B. Clean up the Preview test rows (5 minutes)

Supabase, organisation **makemycv**, project **makemycv**, SQL Editor. The two
test purchases (24,000 credits) are in the production tables because Preview
shares them.

**B1. Look first.**

```sql
select
  (select count(*) from public.pro_credit_ledger) as ledger_rows,
  (select coalesce(sum(delta), 0) from public.pro_credit_ledger) as credits_total,
  (select count(*) from public.pro_payments) as payment_rows,
  (select count(*) from public.pro_payments where test is not true) as live_payments,
  (select count(*) from public.pro_credit_marks) as marks,
  (select count(*) from public.pro_users) as users;
```

| Column | Expected | If it is different |
|---|---|---|
| `ledger_rows` | 2 | More: you also spent or bought on Preview. Fine. |
| `credits_total` | 24000 | Less: some were spent. Fine. |
| `payment_rows` | 2, plus one for each time you pressed "pay" and did not finish | Fine. |
| `live_payments` | **0** | **Anything else: STOP. Do not run B2.** A real payment exists. |
| `marks` | 0, or a few free-tailoring marks | Fine. |
| `users` | 7 or more. **Write it down.** | Must not change after B2. |

**B2. Clean.** It checks again by itself and changes nothing if one real
payment exists.

```sql
do $$
begin
  if exists (select 1 from public.pro_payments where test is not true) then
    raise exception 'STOP: a real payment exists. Nothing was deleted.';
  end if;
  delete from public.pro_credit_ledger;
  delete from public.pro_payments where test is true;
  delete from public.pro_credit_marks;
end $$;
```

**B3. Run B1 again.** Expected: `ledger_rows`, `credits_total`,
`payment_rows`, `live_payments` and `marks` all 0, `users` unchanged. Accounts
and saved applications are not touched.

**Never run B2 after the first real sale.** It would refuse, and that is
the reason it checks. After that, use B4.

**B4. Only once you are selling, and only if the daily email says test payments
are in the table.** It removes test purchases and the credits they gave, and
touches no real payment.

```sql
begin;
delete from public.pro_credit_ledger l
  using public.pro_payments p
  where p.test is true
    and l.ref in ('pay:' || p.id, 'rev:pay:' || p.id);
delete from public.pro_payments where test is true;
commit;
```

Then run B1: `payment_rows` must equal `live_payments`. Test credits that were
already spent stay in the list as old spends of the account that made them
(yours). They take nothing from credits bought later and need no action.

---

## Part C. Vercel, for the owner-only test (after Yes 1)

Two projects: the **app** project `makemycv-app-kqie` (app.makemycv.ae) and
the **site** project (www.makemycv.ae).

### C0. The merge

After Yes 1, Claude Code merges both PRs and tells you when both Production
deployments are **Ready** and live. Nothing changes for visitors:
`https://www.makemycv.ae/pro` still says "launching soon" and
`https://app.makemycv.ae/credits` is still "not found". Check both, then go on.

### C1. Stop new builds from going live by themselves. Do this FIRST.

In **both** projects: Settings, Environments, Production, **Auto-assign Custom
Production Domains: Off**, Save. (Older menus: Settings, Domains.) From now on
a new production build waits at its own address until you press Promote.

Do not skip it. With it on, the next build would open the credits pages to
everyone.

### C2. App project, variables

Settings, Environment Variables, Add. For every row: tick **Production only**,
untick Preview and Development. Rows marked Secret: choose type **Secret**
(Sensitive); you cannot read the value again afterwards.

| # | Name | Type | Value you type |
|---|---|---|---|
| 1 | `NEXT_PUBLIC_KARAK_CREDITS` | Config | `1` |
| 2 | `PAYMENTS_MODE` | Config | `test` |
| 3 | `ZIINA_API_TOKEN` | Secret | your Ziina key. Best: make a new one for Production at ziina.com/business/connect |
| 4 | `ZIINA_WEBHOOK_SECRET` | Secret | a new random string, see below |
| 5 | `CRON_SECRET` | Secret | a new random string, see below |
| 6 | `TRIAL_HASH_SECRET` | Secret | a new random string, see below. Never change it later: everyone's free tailoring would start again |
| 7 | `ADMIN_EMAILS` | Secret | the email address you sign in with, lower case |
| 8 | `NEXT_PUBLIC_KARAK_LAUNCH_START` | Config | the launch day as `YYYY-MM-DD` (Dubai), or do not add it at all for no offer |

**Do not add `PAYMENTS_LIVE_APPROVAL` now.** It belongs to Yes 2.

A random string: this command puts a new one on your clipboard and shows
nothing. Run it once for each of rows 4, 5 and 6, and paste each time.

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower() | Set-Clipboard
```

About the launch date: the offer runs 28 days from it, counted in Dubai days,
and ends by itself. For the test use the day you really plan to open. The
half price is shown only from that day on.

Already there; check, change nothing: `NEXT_PUBLIC_APPLICATION_PACK`,
`NEXT_PUBLIC_PRO_ACCOUNTS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `KV_REST_API_URL`, `KV_REST_API_TOKEN`.

### C3. Site project, variables

Production only, type Config (they are printed on a public page).

| # | Name | Value you type |
|---|---|---|
| 1 | `NEXT_PUBLIC_PRO_OPEN` | `1` |
| 2 | `NEXT_PUBLIC_KARAK_LAUNCH_START` | the same as in the app project, or not added |
| 3 | `NEXT_PUBLIC_SELLER_NAME` | the licensed name |
| 4 | `NEXT_PUBLIC_SELLER_LICENCE` | licence number and issuing authority |
| 5 | `NEXT_PUBLIC_SELLER_ADDRESS` | the registered address |
| 6 | `NEXT_PUBLIC_SELLER_PHONE` | a number a customer may call |

### C4. Build both, promote nothing

In each project: Deployments, the newest **Production** row (it must show the
merge from C0), the three dots, **Redeploy**, Redeploy. When it is Ready, press **Visit** on the new row: its
address ends in `vercel.app`. Visitors still see the old version.

Check that visitors do: `https://app.makemycv.ae/credits` must still answer
"not found", and `https://www.makemycv.ae/pro` must still say "launching
soon". If not, nobody has paid yet: use Instant Rollback (part F) at once.

**From here until Part E do not merge or deploy anything else** in the two
projects. A new build would be another waiting one, and would be made with the
new variables.

---

## Part D. Your own test on the production build (20 minutes)

Use the waiting app address (`…vercel.app`), not app.makemycv.ae. No real
money moves: the page carries a "test mode" line, and only an address in
`ADMIN_EMAILS` can start a payment there.

A `vercel.app` address may ask for your **Vercel** login first, on the phone too.
Sign in there, then sign in to MakeMyCV: each address has its own sign-in. Do
not turn that protection off.

| # | Do | Expect |
|---|---|---|
| 1 | Open `/credits`, not signed in | Prices, the test line, no way to pay |
| 2 | Sign in with your admin email | Balance 0, pay buttons on |
| 3 | Buy Starter with card. On Ziina's page use a test card from docs.ziina.com | "+3,000 credits", balance 3,000. Or "Almost there": wait ten seconds, press **Check again**, do not pay again |
| 4 | Reload `/credits` twice | Still 3,000: a payment counts once |
| 5 | Start Job Hunter, and press cancel or back on Ziina's page | "You left the payment page"; still 3,000 |
| 6 | Tailor a CV for a job | First one free, still 3,000; the second takes 1,000. On a second run of this table from the same connection the first one is not free either |
| 7 | Open `/dashboard` | The balance, your applications, the history |
| 8 | Open `/admin/refunds`, find your own email | The payment, credits unused, refund due |
| 9 | Press **Check payments now** | "All fine", and an email arrives |
| 10 | Press **Refund it**, then **Take the credits back** | Credits gone; a refund on the list. Press **Mark as paid**, then "Yes, I refunded AED …". (Test money: nothing to send) |
| 11 | Open the waiting **site** address: `/pro`, `/terms`, `/refunds`, `/privacy`, `/llms.txt` | No "launching soon"; your seller details are right; the offer dates are right, or no offer at all |
| 12 | On a phone, repeat 1 to 3 and look at 11 | Same |

Steps 3 to 5 do not use Ziina's events: the site asks Ziina itself when you
come back. That is by design.

If anything is different, stop and say which row. Visitors have seen nothing.

**Then run Part B again** (B1, B2, B3). The test rows of this part must be
gone before anything is sold, and the daily email will say so if they are not.

---

## Part E. The real-money gate (only after Yes 2)

### E1. PayPal, live side (skip it to open with Ziina only)

Without the three PayPal variables no PayPal button is drawn, and PayPal can
be added later in the same way. The terms and the privacy page name PayPal
from the first day, also while only Ziina is on.

1. A verified PayPal **Business** account. Account Settings, Payment
   preferences, "Block payments": accept payments in a currency you do not
   hold and convert them.
2. developer.paypal.com, switch to **Live**, Apps & Credentials, Create App.
   Features: tick **Customer disputes** (under "Other features").
3. In that app, Webhooks, Add: `https://app.makemycv.ae/api/credits/webhook/paypal`.
   Tick: Checkout order approved; Payment capture completed, pending, denied,
   declined, refunded, reversed; Customer dispute created, updated, resolved.

### E2. App project, change or add (Production only)

| # | Name | Type | Value |
|---|---|---|---|
| 1 | `PAYMENTS_MODE` | Config | change `test` to `live` |
| 2 | `PAYMENTS_LIVE_APPROVAL` | Config | `real-money-approved` |
| 3 | `PAYPAL_CLIENT_ID` | Secret | from the **Live** app |
| 4 | `PAYPAL_CLIENT_SECRET` | Secret | from the **Live** app |
| 5 | `PAYPAL_WEBHOOK_ID` | Secret | the id PayPal shows beside the webhook |

A wrong word in row 1 or 2 means "off", never "on".

If the launch day has moved, change `NEXT_PUBLIC_KARAK_LAUNCH_START` in
**both** projects now, and redeploy the site too. Until that day comes both
pages show the full prices and no offer.

**Switch the test shop off.** Preview uses the same database, so a test purchase
there would give credits that work on the real site. Two steps, because a Preview
that was already built keeps the values it was built with:

1. In the app project delete the **Preview** entries of `PAYMENTS_MODE` and
   `ZIINA_API_TOKEN`. Leave the Production ones.
2. At ziina.com/business/connect remove the **old key**, the one Preview used,
   but only if Production has its own key (C2, row 3). If both use the same key,
   leave the key and instead delete the old Preview deployments of the branches
   with credits: app project, Deployments, filter Preview, three dots, Delete.

Check: open an old Preview address, `/credits`, and press a pay button. It must
say that the payment page could not be opened, or the address must be gone. If
you pressed a pay button there, that try left one test row in the table: run B4
now (it touches test rows only), so that E4 step 5 can say all is fine.

### E3. Open

1. App project: Redeploy as in C4. Wait for Ready. Open its `vercel.app`
   address, `/credits`, signed in. All three must be true: the test line is
   gone; each pack has its pay buttons (PayPal too, if you did E1); the page
   does **not** say "Payments are not switched on yet". If one is not, a value
   in E2 is wrong: fix it, Redeploy, and do not promote. Do not press pay
   here: a real payment cannot be started from this address, and that is right.
2. **Site first:** site project, Deployments, the waiting build, three dots,
   **Promote to Production**. Open `https://www.makemycv.ae/terms`.
3. **App within a minute:** app project, the build from step 1, **Promote to
   Production**. Open `https://app.makemycv.ae/credits`.
4. In both projects switch **Auto-assign Custom Production Domains** back on.

### E4. The first real purchase is yours

1. On app.makemycv.ae sign in, buy **Starter** with your own card (AED 29, or
   AED 14.50 inside the offer). Expect "+3,000 credits". Or "Almost there":
   wait ten seconds, press **Check again**, and do not pay again.
2. `/admin/refunds`: press **Connect Ziina events**. Expect "Connected". Never
   press it on a Preview address (it refuses): Ziina keeps one address only.
3. Same page: find the payment, **Refund it**, **Take the credits back**, send
   that amount in the Ziina app, then **Mark as paid**. Ziina keeps its fee. Keep some money in the Ziina
   account: a refund is paid out of it.
4. With PayPal on: buy Starter with PayPal, refund it the same way in PayPal.
   Use a different PayPal account, or pay by card as a guest: PayPal refuses a
   payment from the account that receives it.
5. Press **Check payments now**. Expect all fine and an email.

Only after this tell anyone that Pro is open.

### E5. Every day, two minutes

- The **payment email** arrives at about 08:00. No email means the check did
  not run: open `/admin/refunds` and press "Check payments now".
- Open the Ziina app and look for **On hold**. Ziina does not tell the site
  about a dispute, or about a refund made in the app. If there is one, find
  the payment at `/admin/refunds` and press "It is disputed". Never refund a
  payment that is under dispute.
- **A dispute that closed and you kept the money:** the same payment, "Dispute
  closed, I kept the money". The credits the dispute took come back. If the
  account was deleted meanwhile there is nobody to give them to: what is owed
  for them goes on your refund list instead. While a payment is under dispute
  its refund is not on the list, on purpose. If you had **already sent** the
  refund when the dispute appeared, find the payment and press "I had already
  sent the refund", so the money and the credits are never given back twice.
- If "Mark as paid" says the refund was cut off, find the payment below the
  list and press "Refund it" again first.
- **"I paid and have no credits":** find the person's email at `/admin/refunds`
  (payments without an answer are listed too) and press "Check payments now". If
  Ziina or PayPal says it was paid, the credits are added.
- If a refund button ends with "not finished", press it again. It goes on from
  where it stopped and never counts anything twice.
- Send every refund on the list. After day 60 Ziina refuses it.

---

## Part F. Rollback

| What is wrong | Do |
|---|---|
| Stop selling now, people keep their credits (**the normal rollback**) | App project: `PAYMENTS_MODE` = `live-paused`, Redeploy, Promote. No new payment can start; credits still work; open payments are still credited; refunds and the daily check go on. Tailoring is free within the daily limit for people without credits, because nothing is on sale to them. **www and the app's `/pro` go on showing the packs;** the credits page says sales are paused. If the pause will last, or is about the 50% offer, also delete `NEXT_PUBLIC_KARAK_LAUNCH_START` in both projects, Redeploy and Promote both. |
| The new version is broken and **somebody has paid**, or the version before was also selling | **Not Instant Rollback.** It brings back an old build with that build's own variables: it could start selling again after you paused, or hide credits people paid for. Set `live-paused`, Redeploy, Promote, and ask for a fix. |
| The new version is broken and **nobody has paid**, and the version before was not selling | Deployments, the version before it, **Instant Rollback**, in both projects. Then delete the variables of E2 (`PAYMENTS_LIVE_APPROVAL` first), C2 and C3, Redeploy, Promote, and put Auto-assign back on. |
| Part D failed and nothing was promoted | Visitors never left the old version, so no Instant Rollback. Delete the variables of C2 and C3 in both projects, Redeploy, Promote, and put Auto-assign back on. |
| Somebody has paid | Never set `PAYMENTS_MODE` to `off` or `test`, never remove `NEXT_PUBLIC_KARAK_CREDITS` or `NEXT_PUBLIC_PRO_OPEN`, and keep `/terms`, `/refunds` and the privacy section up. Their credits would vanish from the screen and their refunds could not be handled. |
| A key may have leaked | Ziina: disconnect it at ziina.com/business/connect and make a new one. PayPal: new secret in the live app. `ZIINA_WEBHOOK_SECRET` and `CRON_SECRET`: a new random string (C2). Replace it in Vercel, Redeploy, Promote. If the Ziina key or `ZIINA_WEBHOOK_SECRET` changed, then open `/admin/refunds` and press **Connect Ziina events**: until you do, Ziina's messages are refused and credits can arrive late. |

A changed variable does nothing until there is a new build **and** it is
promoted (or Auto-assign is on).

---

## Part G. Known risks you are taking

1. **Ziina has not approved this kind of sale in writing** (your decision).
   Ziina could hold the money or close the account.
2. **Ziina does not report disputes or refunds** to the site. The daily look
   at "On hold" is the only way to see one.
3. **Real money has never been through this code.** The test mode has. E4 is
   the first time; that is why it is yours.
4. **Discount permit** for the 50% offer (table at the top, row 2).
5. **Seller details, Arabic text and a proper invoice** (rows 3 to 5).
   Receipts are sent by hand when someone asks.
6. **One free tailoring per internet connection**, with or without an account:
   two people on the same Wi-Fi share it. The pages say so.
7. **The daily check is one run a day with no second try**, at a time Vercel
   can move by up to an hour on Hobby.
8. **The headline is your own line:** "One CV gets you seen. Pro gets you
   shortlisted for each job." The second half reads as a result Pro cannot
   promise, on a page that takes money. It stays until you say otherwise. A line
   that promises only what Pro does: "One CV gets you seen. Pro fits it to each
   job."
9. **A daily ceiling on tailoring protects you from a runaway bill:** 300 free
   and 1,000 paid model calls a day, counted apart (about US$3 and US$10 at the
   price we measured). Someone who meets it is not charged and is told to come back later.
   To raise it, add `AI_PACK_DAILY_CAP` or `AI_PACK_PAID_DAILY_CAP` with a
   number (Production) and Redeploy. Letters and messages share the ceiling of
   the other free tools.
10. **A refund for a fault after day 60** cannot go back through Ziina or PayPal.
   The refund page says you would agree another way, such as a bank transfer.
   Tell Claude Code if you want that said differently.
