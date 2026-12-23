# MakeMyCV Pro: switch-on runbook

Written 22 Dec 2026 for Abdullah, updated 23 Dec 2026 with your decisions. Every
step here is yours, except the merge in C0, which Claude Code does. Values are
typed by you into Vercel, Supabase, Ziina, PayPal or GTM, and never into a chat,
a document, a screenshot or a commit.

## The two yeses

| | Say exactly | What it allows |
|---|---|---|
| **Yes 1: GIVEN, 23 Dec 2026** | "Switch-on yes: merge the two Pro switch-on PRs and start the owner-only test." | Merging the held PRs (nothing goes on sale), and Parts A to D below: test money, seen by you only. |
| **Yes 2: not given** | "Real-money yes: open MakeMyCV Pro for sale." | Part E: real cards are charged. Say it only after Part D passed and the three points under "Before Yes 2" are settled. |

Neither yes includes the other. Yes 1 never charges anybody. AI fixes (the
bullet-fix session) are a third, separate decision: until it is made, leave
`NEXT_PUBLIC_AI_FIXES` and `NEXT_PUBLIC_PRO_FIXES` unset, and the pages keep
saying "it comes later".

## Your decisions (23 Dec 2026) and what is still open before Yes 2

| # | Decision | What it means here |
|---|---|---|
| 1 | **Based in Dubai, no licence yet. Test the demand first, pay for a registration after.** | Your choice, with a known risk: read "Selling with no licence" below before you say Yes 2. The terms page shows no licence, because there is none. |
| 2 | **Full prices: AED 29, 59 and 99.** No 50% offer before the promotion permit is confirmed. | `NEXT_PUBLIC_KARAK_LAUNCH_START` is not added anywhere. No page names an offer or says that one may come. |
| 3 | **Vercel Pro: the 14-day free trial at launch.** Paid (USD 20 a month) only if sales cover it. | Part E0. One trial for each person, ever: do not start it before launch day. |
| 4 | **A friend's licence** may be used only under the conditions below. | Until all are met, it is not used and not named. |
| 5 | **A cap: 20 sales, AED 1,000 or 30 days**, whichever comes first. | Part E6. A habit, not code. |

### Before Yes 2: settle these three

1. **Ask Dubai's economy department (DET) in writing:** may a resident with your
   passport and visa hold an e-Trader licence for selling an online AI service,
   under which activity, and what does it cost? The figures we found start at
   about AED 1,370 with fees (not confirmed), and sources disagree on whether
   every nationality may hold one. Ask two more things in the same message: does
   the "licence exemption" service cover a small test, and does **ordinary
   advertising of a paid online service at full price** also need a permit?
2. **Your Ziina account is Professional or Business, never Personal.** Ziina's
   terms do not allow selling from a Personal account. Its help page says a
   Professional account can start without a trade licence, but its terms still
   put the right to trade on you. Ziina letting you in is not a permission to sell.
3. **Read E0:** the trial must be running before the first real payment.

### Selling with no licence

What we found on 23 Dec 2026 (research, not legal advice):

- The federal e-commerce law counts every person who sells online as a seller who
  needs the approvals and licences. Dubai's law lets only a licensed business
  carry on an economic activity.
- We found **no exemption for a small test**. The cap in E6 limits how much is
  sold. It does not make an unlicensed sale allowed.
- The Dubai fine list we could read (2011; later changes not confirmed) says AED
  5,000 for activity without a licence, doubled for a repeat within a year, up
  to AED 100,000.
- The federal fines table lists AED 100,000 for missing seller details and for
  an invoice that is not in Arabic. A newer schedule starts with a written
  warning for some of these. The law also lets a website or app be blocked.
- The law also asks a seller to show the licence, address and phone, and to
  give an invoice for each sale. Without a licence there is none to show.

Test-mode purchases (Part D) move no money. The way that carries none of this
risk is: finish Part D, get the licence, then say Yes 2.

### If a friend's licence is used

Nothing we found lets a person trade on a borrowed licence. It would have to be
that business that sells, for real. **All** of these, first:

- [ ] The licence's own activity list covers selling digital services or
      e-commerce. Look at the licence itself, not at what anybody remembers.
- [ ] Written permission from the licence holder, signed, which says what is sold.
- [ ] That business is shown as the seller on the terms page (C3), with its own
      licence number, address and phone, copied from the licence.
- [ ] The Ziina account is **that business's own** account, and the PayPal one
      too. Your own account cannot collect for somebody else.
- [ ] They accept in writing that refunds, disputes, tax and complaints are in
      their name.
- [ ] DET or a UAE lawyer has said that this is allowed.

If one box is empty, do not use it.

### Known risks you accepted or parked

- **Terms, refunds and privacy** were written from your rules, not by a lawyer,
  and are in English only. The rules ask for Arabic on invoices.
- **Accountant:** is 5 years right for payment records? VAT is far off: you must
  register from AED 375,000 a year.
- **Ziina's written approval:** you decided not to ask. Its list of what it does
  not accept names closed-loop prepaid cards, which is close enough to credits to
  be a grey area.

---

## Part A. GTM (about 10 minutes; can be done today)

tagmanager.google.com, container `GTM-5H2LMVJT`. Live version today: 15.
Versions: write down the live number first. One variable is new, all others exist.

### A0. One variable

Variables, User-Defined Variables, **New**, **Data Layer Variable**. Data Layer
Variable Name `page_type`, Version 2. Name it `DLV - page_type`, **Save**.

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
| `GA4 - MakeMyCV Pro events` | `surface` = `{{DLV - surface}}`, `page_type` = `{{DLV - page_type}}` | `CE - MakeMyCV Pro events` |
| `GA4 - Karak Credits events` | `variant` = `{{DLV - variant}}`, `rail` = `{{DLV - rail}}`, `outcome` = `{{DLV - outcome}}`, `action` = `{{DLV - action}}`, `context` = `{{DLV - context}}` | `CE - Karak Credits events` |

If a variable is not in the list when you type `{{`, stop and say which one.

### A3. Check and publish

1. **Preview**, address `https://www.makemycv.ae/pro`. Scroll down, press "Try
   your first tailor free". The Pro tag fires; `surface` is filled,
   `page_type` is `pro`, and there is no other parameter of ours.
2. **Submit**, version name `v16: held stack, MakeMyCV Pro and Karak events`,
   **Publish**. Write down the time.
3. GA4, **Admin**, **Custom definitions**, **Create custom dimension**: name
   `Page type`, scope **Event**, event parameter `page_type`. It counts from
   that moment on, so do it the same day.
4. No price, email address or payment number is ever sent. None of these is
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
deployments are **Ready** and live. Nothing goes on sale. Visitors see two text
changes: the new headline, and no line about a launch offer.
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

**Do not add `PAYMENTS_LIVE_APPROVAL` now.** It belongs to Yes 2.

**Do not add `NEXT_PUBLIC_KARAK_LAUNCH_START`, here or in the site project.** It
switches the 50% offer on. Your decision of 23 Dec: no discount before the
permit is confirmed. Without it every price is simply AED 29, 59 and 99, and no
page says that an offer exists or may come. Before any date is ever set, the
"AED 59 once" line in the home page card and at the top of /pro has to learn
about the offer too (`priceAnchor()`): today it always shows the full price.

A random string: this command puts a new one on your clipboard and shows
nothing. Run it once for each of rows 4, 5 and 6, and paste each time. If red text
appears, nothing was copied: stop, and do not paste (the clipboard still holds
what you copied before, perhaps your Ziina key).

```powershell
$b=[byte[]]::new(32);[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);-join($b|%{$_.ToString('x2')})|Set-Clipboard
```

Already there; check, change nothing: `NEXT_PUBLIC_APPLICATION_PACK`,
`NEXT_PUBLIC_PRO_ACCOUNTS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `KV_REST_API_URL`, `KV_REST_API_TOKEN`.

### C3. Site project, variables

Production only, type Config (they are printed on a public page).

| # | Name | Value you type |
|---|---|---|
| 1 | `NEXT_PUBLIC_PRO_OPEN` | `1` |
| 2 | `NEXT_PUBLIC_SELLER_NAME` | the licensed name. **Not added while there is no licence** |
| 3 | `NEXT_PUBLIC_SELLER_LICENCE` | licence number and issuing authority. **Not added while there is no licence** |
| 4 | `NEXT_PUBLIC_SELLER_ADDRESS` | the address of the seller |
| 5 | `NEXT_PUBLIC_SELLER_PHONE` | a number a customer may call |

Type only what is true and written on a document you hold. A row you leave out
is simply not printed. Rows 2 and 3 are for your own licence later, or for a
friend's licensed business, and then only when every box under "If a friend's
licence is used" (top of this page) is ticked.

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
| 3 | Buy Starter with card. On Ziina's page use the test card 4242 4242 4242 4242, any later date, any three digits. **Never your real card here** | "+3,000 credits", balance 3,000. Or "Almost there": wait ten seconds, press **Check again**, do not pay again |
| 4 | Reload `/credits` twice | Still 3,000: a payment counts once |
| 4a | Open `/jd-match` and `/builder` | The PRO pill is gold with a crown and leads to your dashboard; in the builder there is a crown and no number |
| 5 | Start Job Hunter, and press cancel or back on Ziina's page | "You left the payment page"; still 3,000 |
| 6 | Tailor a CV for a job | First one free, still 3,000; the second takes 1,000. On a second run of this table from the same connection the first one is not free either |
| 7 | Open `/dashboard` | The balance, your applications, the history |
| 8 | Open `/admin/refunds`, find your own email | The payment, credits unused, refund due |
| 9 | Press **Check payments now** | "All fine", and an email arrives |
| 10 | Press **Refund it**, then **Take the credits back** | Credits gone, and the crown with them: a refunded pack does not make a member; a refund on the list. Press **Mark as paid**, then "Yes, I refunded AED …". (Test money: nothing to send) |
| 11 | Open the waiting **site** address: `/pro`, `/terms`, `/refunds`, `/privacy`, `/llms.txt` | No "launching soon"; the prices are 29, 59 and 99 with no offer and no crossed-out price; only seller details you typed are shown |
| 12 | On a phone, repeat 1 to 3 and look at 11 | Same |

Steps 3 to 5 do not use Ziina's events: the site asks Ziina itself when you
come back. That is by design.

If anything is different, stop and say which row. Visitors have seen nothing.

**Then run Part B again** (B1, B2, B3). The test rows of this part must be
gone before anything is sold, and the daily email will say so if they are not.

---

## Part E. The real-money gate (only after Yes 2)

### E0. Launch day, before anything else: Vercel Pro

Selling needs Vercel Pro. The free plan is for personal or non-commercial use.
No Vercel page says plainly that the free **trial** may be used for selling; we
think so, because only the free plan is limited. Vercel support can confirm.

Until 3 January 2027 Vercel also has a paid offer: USD 10 plus tax for the first
month, then USD 25 a month until you cancel, card needed. For information only:
your decision is the free trial.

1. vercel.com, top left: the team you have now, with both projects in it.
2. Open https://vercel.com/docs/plans/hobby, part "Upgrading to Pro", and press
   **Start your free Pro trial**. Not Settings, Billing, Upgrade: that is the
   paid one.
3. Look before you confirm. It must say **trial**, show **this** team and
   **USD 0 today**. If it only offers to make a new team, stop and tell Claude
   Code: moving projects to a new team is a different job.
4. If you add a card, Vercel starts charging USD 20 a month by itself when the
   trial ends. Without a card, or after Settings, Billing, **Cancel Pro**, it
   does not.
5. Write down the day it started. Put **day 12** in your calendar.

**While it runs**, look at Usage once a day. At 16 CPU-hours or 1 million function
calls Vercel pauses the sites. Moving to paid Pro lifts a pause.

**Day 12: decide.** The trial ends after 14 days, or earlier if a limit is used
up. The cap in E6 allows 30 days, so the trial ends first.

- Sales cover it: Settings, Billing, add a card and keep Pro.
- They do not: set `live-paused` (part F) **before** day 14. The team then goes
  back to the free plan. Never sell on the free plan. Some people report that
  their sites were paused when a trial ended, so open both sites on day 15.

### E1. PayPal, live side (skip it to open with Ziina only)

Without the three PayPal variables no PayPal button is drawn, and PayPal can
be added later in the same way. The terms and the privacy page name PayPal
from the first day, also while only Ziina is on.

1. A verified PayPal **Business** account. PayPal asks for a business registration
   number and will probably ask for a licence. Without one, open with Ziina only;
   never type a number that is not yours. Account Settings, Payment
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

The crown on www can only be seen from here on: www asks app.makemycv.ae who
is signed in, never a waiting `vercel.app` address. Look at it after your
first real purchase (E4): the pill on `https://www.makemycv.ae` turns gold.

### E4. The first real purchase is yours

1. On app.makemycv.ae sign in, buy **Starter** with your own card (AED 29). Expect "+3,000 credits". Or "Almost there":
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
- **Run the count in E6.** At 20 sales, AED 1,000 or 30 days: pause.
- Open the Ziina app and look for **On hold**. Ziina does not tell the site
  about a dispute, or about a refund made in the app. If there is one, find
  the payment at `/admin/refunds` and press "It is disputed". Never refund a
  payment that is under dispute. A dispute you lose costs the sale and up to AED
  98 more, so answer an unhappy buyer quickly, before they go to their bank.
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
  Ziina or PayPal says it was paid, the credits are added. The button skips
  payments started in the last 15 minutes: ask the person to reload the credits
  page, which checks at once, or press it again later.
- If a refund button ends with "not finished", press it again. It goes on from
  where it stopped and never counts anything twice.
- Send every refund on the list. After day 60 Ziina refuses it.

### E6. The validation cap (your decision, 23 Dec)

Selling stops at the **first** of these: **20 sales, AED 1,000, or 30 days**
from the first sale. Nothing in the code stops it for you. Every day, in
Supabase, SQL Editor (it only reads):

```sql
with s as (
  select paid_at,
         case currency when 'USD' then amount_minor * 3.6725 else amount_minor end / 100.0 as aed
  from public.pro_payments
  where test is not true and paid_at is not null
)
select
  count(*) as sales,
  round(coalesce(sum(aed), 0), 2) as aed_taken,
  (min(paid_at) at time zone 'Asia/Dubai')::date as first_sale,
  coalesce((now() at time zone 'Asia/Dubai')::date - (min(paid_at) at time zone 'Asia/Dubai')::date, 0) as days,
  (count(*) >= 20
    or coalesce(sum(aed), 0) >= 1000
    or coalesce((now() at time zone 'Asia/Dubai')::date - (min(paid_at) at time zone 'Asia/Dubai')::date, 0) >= 30) as pause_now
from s;
```

Your own first purchase (E4) and refunded sales are counted too: this is what
was sold, not what was kept. A sale of AED 99 can carry the total past 1,000, so
pause when the next one could.

**When `pause_now` is true, or nearly:** part F, first row (`live-paused`).
People keep their credits and refunds go on. Then, before selling again:

1. Trade licence or registration that covers selling digital services online,
   and Ziina (and PayPal) in the same name as that licence.
2. Paid Vercel Pro (USD 20 a month): see E0.
3. The seller's name, licence, address and phone on the terms page (C3).
4. An accountant's answer on invoices and how long to keep records.
5. The promotion permit: certainly for the 50% offer, and perhaps for ordinary
   advertising too, until DET answers. It is given to licensed
   businesses, so the licence comes first.

---

## Part F. Rollback

| What is wrong | Do |
|---|---|
| Stop selling now, people keep their credits (**the normal rollback**) | App project: `PAYMENTS_MODE` = `live-paused`, leave `PAYMENTS_LIVE_APPROVAL` as it is, Redeploy, Promote. No new payment can start; credits still work; open payments are still credited; refunds and the daily check go on. Tailoring is free within the daily limit for people without credits, because nothing is on sale to them. **www and the app's `/pro` go on showing the packs;** the credits page says sales are paused. |
| The new version is broken and **somebody has paid**, or the version before was also selling | **Not Instant Rollback.** It brings back an old build with that build's own variables: it could start selling again after you paused, or hide credits people paid for. Set `live-paused`, Redeploy, Promote, and ask for a fix. |
| The new version is broken and **nobody has paid**, and the version before was not selling | Deployments, the version before it, **Instant Rollback**, in both projects. Then delete the variables of E2 (`PAYMENTS_LIVE_APPROVAL` first), C2 and C3, Redeploy, Promote, and put Auto-assign back on. |
| Part D failed and nothing was promoted | Visitors never left the old version, so no Instant Rollback. Delete the variables of C2 and C3 in both projects, Redeploy, Promote, and put Auto-assign back on. |
| Somebody has paid | Never set `PAYMENTS_MODE` to `off` or `test`, never remove or change `PAYMENTS_LIVE_APPROVAL` (without it `live-paused` also means off), never remove `NEXT_PUBLIC_KARAK_CREDITS` or `NEXT_PUBLIC_PRO_OPEN`, and keep `/terms`, `/refunds` and the privacy section up. Their credits would vanish from the screen and their refunds could not be handled. |
| A key may have leaked | Ziina: disconnect it at ziina.com/business/connect and make a new one. PayPal: new secret in the live app. `ZIINA_WEBHOOK_SECRET` and `CRON_SECRET`: a new random string (C2). Replace it in Vercel, Redeploy, Promote. If the Ziina key or `ZIINA_WEBHOOK_SECRET` changed, then open `/admin/refunds` and press **Connect Ziina events**: until you do, Ziina's messages are refused and credits can arrive late. |

A changed variable does nothing until there is a new build **and** it is
promoted (or Auto-assign is on).

Instant Rollback switches Auto-assign **off**, and promoting a build after a
rollback switches it back **on**. Look at that setting after every rollback.

---

## Part G. Known risks you are taking

1. **Ziina has not approved this kind of sale in writing** (your decision).
   Ziina could hold the money or close the account.
2. **Ziina does not report disputes or refunds** to the site. The daily look
   at "On hold" is the only way to see one.
3. **Real money has never been through this code.** The test mode has. E4 is
   the first time; that is why it is yours.
4. **Selling without a trade licence.** The biggest risk on this list. The cap in
   E6 limits how much is sold, not the risk: it is this project's own rule, not
   an exemption (top of this page, "Selling with no licence").
5. **Seller details, Arabic text and a proper invoice** (top of this page).
   Receipts are sent by hand when someone asks.
6. **One free tailoring per internet connection**, with or without an account:
   two people on the same Wi-Fi share it. The pages say so.
7. **The daily check is one run a day with no second try**, at a time Vercel
   can move by up to an hour on Hobby.
8. **The cap is not automatic.** No code stops sales at 20, at AED 1,000 or
   after 30 days. The count in E6 is a daily habit, and the pause is your hand.
9. **A daily ceiling on tailoring protects you from a runaway bill:** 300 free
   and 1,000 paid model calls a day, counted apart (about US$3 and US$10 at the
   price we measured). Someone who meets it is not charged and is told to come back later.
   To raise it, add `AI_PACK_DAILY_CAP` or `AI_PACK_PAID_DAILY_CAP` with a
   number (Production) and Redeploy. Letters and messages share the ceiling of
   the other free tools.
10. **A refund for a fault after day 60** cannot go back through Ziina (its limit
   is 60 days; PayPal's was not checked).
   The refund page says you would agree another way, such as a bank transfer.
   Tell Claude Code if you want that said differently.
11. **The free Vercel plan today.** `/pro` already shows prices on the free plan.
   Vercel's older rules counted advertising something for sale as commercial use;
   today's terms do not define it. Vercel could pause or remove the projects.
   The same holds after a pause that ends in the free plan, because the pages go
   on showing the packs. Paid Pro removes this risk.
