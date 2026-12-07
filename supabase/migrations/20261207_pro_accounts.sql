-- MakeMyCV Pro accounts (2026-12-07): sign-in by email and one-time code, and
-- the server copy of what a signed-in person keeps (saved applications, and
-- the credit ledger that payments will write to).
--
-- Owner rule, 2026-12-06: Pro data lives on the server, the free builder stays
-- in the browser. Nothing here holds the CV that is being edited in the
-- builder; `pro_applications.cv` is the copy saved with one application, and
-- it never contains the photo (lib/applications.ts `snapshotCv`).
--
-- Apply once to the Supabase project named in SUPABASE_URL (EU region), BEFORE
-- NEXT_PUBLIC_PRO_ACCOUNTS is switched on. Every table: RLS on, NO policies.
-- The anon/publishable key can touch nothing; only the service-role key used
-- by app.makemycv.ae/api/account/* can.

create extension if not exists citext;

-- One row per person. The email is the whole identity: there is no password.
create table if not exists public.pro_users (
  id                 uuid primary key default gen_random_uuid(),
  email              citext not null unique,
  created_at         timestamptz not null default now(),
  last_sign_in_at    timestamptz,
  -- Which wording of the sign-in notice this person last agreed to
  -- (lib/account/shared.ts ACCOUNT_DISCLOSURE_VERSION).
  disclosure_version text not null
);

-- A code that was emailed. Only its SHA-256 is stored. A row is removed when
-- it is used, when a newer code is asked for, or with the account.
create table if not exists public.pro_login_codes (
  id          uuid primary key default gen_random_uuid(),
  email       citext not null,
  code_hash   text not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  attempts    smallint not null default 0,
  used_at     timestamptz
);
create index if not exists pro_login_codes_email_idx on public.pro_login_codes (email, created_at desc);

-- A signed-in browser. The cookie holds the raw token; only its SHA-256 is here.
create table if not exists public.pro_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.pro_users (id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists pro_sessions_user_idx on public.pro_sessions (user_id);

-- A saved application: the tailored CV (no photo) and the ad it was written
-- for. `client_id` is the id the browser gave the record, so sending the same
-- record twice changes nothing.
create table if not exists public.pro_applications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.pro_users (id) on delete cascade,
  client_id   text not null check (char_length(client_id) between 1 and 80),
  created_at  timestamptz not null,
  title       text not null check (char_length(title) between 1 and 80),
  job_text    text not null check (char_length(job_text) <= 12000),
  changes     integer not null check (changes >= 0),
  cv          jsonb not null,
  unique (user_id, client_id)
);
create index if not exists pro_applications_user_idx on public.pro_applications (user_id, created_at desc);

-- Credits, as a ledger: a purchase adds, a pack takes away, the balance is the
-- sum. Nothing writes to it yet (nothing is on sale); it exists so that the
-- first credit ever sold is recorded on the server and not in a browser.
-- `ref` names what caused the line (a payment id, a pack id), once per person.
create table if not exists public.pro_credit_ledger (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.pro_users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  delta       integer not null check (delta <> 0),
  reason      text not null check (reason in ('purchase', 'pack', 'grant', 'refund')),
  ref         text,
  unique (user_id, ref)
);
create index if not exists pro_credit_ledger_user_idx on public.pro_credit_ledger (user_id, created_at desc);

alter table public.pro_users enable row level security;
alter table public.pro_login_codes enable row level security;
alter table public.pro_sessions enable row level security;
alter table public.pro_applications enable row level security;
alter table public.pro_credit_ledger enable row level security;

-- Belt and braces: even if a policy is ever added by mistake, anon gets nothing.
revoke all on public.pro_users from anon, authenticated;
revoke all on public.pro_login_codes from anon, authenticated;
revoke all on public.pro_sessions from anon, authenticated;
revoke all on public.pro_applications from anon, authenticated;
revoke all on public.pro_credit_ledger from anon, authenticated;
