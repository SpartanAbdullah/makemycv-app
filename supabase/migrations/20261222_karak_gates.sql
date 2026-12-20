-- Karak Credits, part 2 (2026-12-21): spend gates and the dashboard.
-- NOT applied anywhere. Apply after 20261221_karak_credits.sql.

-- One-off marks that cost nothing and so cannot be ledger lines (the ledger
-- refuses a zero delta): "the free tailoring trial was used", and "this
-- pack's cover letter / message was used". unique (user_id, mark) makes each
-- of them happen once.
create table if not exists pro_credit_marks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references pro_users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  mark        text not null check (char_length(mark) between 1 and 120),
  unique (user_id, mark)
);
alter table pro_credit_marks enable row level security;
revoke all on pro_credit_marks from anon, authenticated;

-- What the person says happened to an application, and the match score
-- before and after tailoring. Kept beside pro_applications, keyed by the same
-- browser-made id, so the saved application itself is never rewritten.
create table if not exists pro_application_tracking (
  user_id       uuid not null references pro_users(id) on delete cascade,
  client_id     text not null check (char_length(client_id) between 1 and 80),
  updated_at    timestamptz not null default now(),
  status        text check (status in ('applied', 'interview', 'offer', 'rejected')),
  company       text check (char_length(company) <= 80),
  score_before  smallint check (score_before between 0 and 100),
  score_after   smallint check (score_after between 0 and 100),
  primary key (user_id, client_id)
);
alter table pro_application_tracking enable row level security;
revoke all on pro_application_tracking from anon, authenticated;
