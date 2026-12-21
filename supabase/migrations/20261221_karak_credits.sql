-- Karak Credits (2026-12-21): the ledger gains expiry and the lines a paid
-- product needs, and payments get a table of their own.
--
-- Apply to the project named in SUPABASE_URL BEFORE NEXT_PUBLIC_KARAK_CREDITS
-- is switched on. NOT applied by the pull request.

-- A purchase or a grant stops counting at `expires_at` (12 months on).
alter table public.pro_credit_ledger add column if not exists expires_at timestamptz;
-- What a spend paid for: one of the closed list in lib/credits/pricing.ts.
alter table public.pro_credit_ledger add column if not exists action text
  check (action is null or action in ('tailor', 'cover_letter', 'linkedin_message', 'job_pack', 'bullet_fix_session', 'premium_template'));

alter table public.pro_credit_ledger drop constraint if exists pro_credit_ledger_reason_check;
alter table public.pro_credit_ledger add constraint pro_credit_ledger_reason_check
  check (reason in ('purchase', 'pack', 'grant', 'refund', 'spend', 'reversal'));

-- One row per checkout that was started. It holds what was bought and what
-- the provider said, and NOTHING about the card or the payer: no card digits,
-- no payer name, no payer email, no billing address. `provider_ref` is the
-- provider's own id for the payment (a Ziina payment intent, a PayPal order).
create table if not exists public.pro_payments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.pro_users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  provider      text not null check (provider in ('ziina', 'paypal')),
  pack_id       text not null check (pack_id in ('starter', 'job_hunter', 'pro')),
  offer_id      text,
  credits       integer not null check (credits > 0),
  -- What the person was charged, in the currency's smallest unit.
  amount_minor  integer not null check (amount_minor > 0),
  currency      text not null check (currency in ('AED', 'USD')),
  status        text not null default 'created'
                check (status in ('created', 'paid', 'failed', 'cancelled', 'refunded', 'disputed')),
  provider_ref  text,
  -- A test payment can never grant credits in a live deployment.
  test          boolean not null default true,
  paid_at       timestamptz,
  unique (provider, provider_ref)
);
create index if not exists pro_payments_user_idx on public.pro_payments (user_id, created_at desc);

alter table public.pro_payments enable row level security;
revoke all on public.pro_payments from anon, authenticated;

comment on table public.pro_payments is
  'Karak Credits checkouts. What was bought and the provider''s id for it. No card or payer details. Removed with the account.';
