-- MakeMyCV AI cost log (2026-12-11): one anonymous row per call the server
-- makes to the Claude API, so the cost of the AI features can be read per
-- day, per route and per checker report.
--
-- Owner's rule: anonymous rows only. A row is a timestamp, a route label, a
-- model id, two token counts, an outcome, a duration band and an estimated
-- cost. There is no text in it (no prompt, no reply, no error message) and
-- nothing about the caller (no IP address or hash of one, no user, session
-- or request id). `id` is a row counter and means nothing outside this
-- table. The code that writes it is lib/server/aiUsage.ts; the CHECK
-- constraints below hold the same lists, so a value the code does not know
-- cannot be stored by anything else either. A new route label or outcome is
-- added in both places.
--
-- Apply once, by hand, to the Supabase project named in SUPABASE_URL (EU
-- region), BEFORE or WITH the app release that writes to it. If the release
-- comes first nothing breaks for users: every write fails quietly (one log
-- line per instance every ten minutes, "ai_usage insert 404") and those
-- calls are simply not counted.
-- RLS on, NO policies: the anon/publishable key can touch nothing; only the
-- service-role key used by app.makemycv.ae/api/* can.

create table if not exists public.ai_usage (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  -- AI_ROUTES in lib/server/aiUsage.ts. The checker's labels start with "checker_".
  route          text not null check (route in (
                   'ai_improve', 'jd_match', 'jd_rewrite_bullet', 'cover_letter',
                   'linkedin_message', 'tailor', 'describe', 'checker_parse', 'fix_rewrite')),
  -- A model id such as claude-haiku-5-5, or "unknown". The pattern keeps free text out.
  model          text not null check (model ~ '^[a-z0-9][a-z0-9.-]{0,63}$'),
  -- From the reply's `usage`. Prompt-cache tokens, if a route ever uses them,
  -- are counted in input_tokens. 0 for a call that failed or timed out.
  input_tokens   integer not null check (input_tokens between 0 and 10000000),
  output_tokens  integer not null check (output_tokens between 0 and 10000000),
  -- AI_OUTCOMES: ok = a reply with JSON in it; refused = the model's safety
  -- refusal; invalid_output = a reply with no JSON to read (cut off, prose,
  -- empty); error = Anthropic answered non-2xx or the request failed;
  -- timeout = our own time limit fired.
  outcome        text not null check (outcome in ('ok', 'refused', 'invalid_output', 'error', 'timeout')),
  -- DURATION_BANDS. The milliseconds are never stored.
  duration_band  text not null check (duration_band in ('under_1s', '1_3s', '3_10s', '10_30s', 'over_30s')),
  -- Tokens x the list price in lib/config/aiPricing.ts. An ESTIMATE, not the
  -- invoice. NULL when the model has no price there, and for a timeout (the
  -- usage never arrived and the call may still have been billed).
  est_cost_usd   numeric(14, 8) check (est_cost_usd is null or est_cost_usd >= 0)
);
create index if not exists ai_usage_created_at_idx on public.ai_usage (created_at);

comment on table public.ai_usage is
  'Anonymous AI cost log: one row per Claude API call (route, model, tokens, outcome, duration band, estimated cost). No text and nothing about the caller. Retention: 12 months; rows older than that are deleted by the app (lib/server/aiUsage.ts sweeps on a share of its writes, there is no scheduled job).';
comment on column public.ai_usage.est_cost_usd is
  'Estimate from list prices (lib/config/aiPricing.ts), not the invoice. NULL = unknown, never a guess.';

alter table public.ai_usage enable row level security;

-- Belt and braces: even if a policy is ever added by mistake, anon gets nothing.
revoke all on public.ai_usage from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Views. Days are UTC days, like the daily spend cap (lib/server/spendGuard.ts).
-- `security_invoker` makes a view obey the table's RLS for whoever reads it
-- (without it a view runs as its owner and would hand the rows to the anon
-- key), and the grants are revoked as on the table. Read them in the SQL
-- editor or with the service-role key.
-- ---------------------------------------------------------------------------

-- Cost per day, route and model.
-- est_cost_usd is the sum over the rows that have a cost; uncosted_requests
-- says how many rows of the group have none (a model without a price, a
-- timeout), so a sum that is missing something can be seen to be.
create or replace view public.ai_usage_daily
with (security_invoker = true) as
select
  (created_at at time zone 'UTC')::date              as day,
  route,
  model,
  count(*)::integer                                  as requests,
  sum(input_tokens)::bigint                          as input_tokens,
  sum(output_tokens)::bigint                         as output_tokens,
  sum(est_cost_usd)                                  as est_cost_usd,
  (count(*) filter (where est_cost_usd is null))::integer as uncosted_requests
from public.ai_usage
group by 1, 2, 3;

-- AI cost per résumé-checker report, per day.
--
-- The checker makes ONE kind of AI call: the parse of the uploaded CV
-- (/api/resume-checker/parse, route label checker_parse), one call per
-- report, no retry. The other checker routes (checklist, report, import)
-- call no model.
--
-- `reports` is counted from the calls, not from the reports themselves
-- (those live in KV and are counted nowhere in this database): a parse call
-- that Anthropic answered is a report, because the route then scores and
-- stores one, with its own non-AI parser when the reply could not be read.
-- A call that failed or timed out made no report and is in ai_requests
-- only. It can be one too many on a day when storing a report failed after
-- the model had answered.
create or replace view public.ai_usage_per_report
with (security_invoker = true) as
select
  day,
  reports,
  ai_requests,
  est_cost_usd,
  case when reports > 0 then round(est_cost_usd / reports, 8) end as est_cost_per_report_usd
from (
  select
    (created_at at time zone 'UTC')::date as day,
    (count(*) filter (where outcome in ('ok', 'refused', 'invalid_output')))::integer as reports,
    count(*)::integer                     as ai_requests,
    sum(est_cost_usd)                     as est_cost_usd
  from public.ai_usage
  where starts_with(route, 'checker_')
  group by 1
) per_day;

revoke all on public.ai_usage_daily from anon, authenticated;
revoke all on public.ai_usage_per_report from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Cost per CV export (an example to run by hand; nothing is created).
--
-- Exports are counted in GA4 (the cv_export event), not in this database, so
-- the count is a value you type in. Read it from GA4 for the same days, set
-- the three values in `params`, and run. The days here are UTC days: if the
-- GA4 property reports in another time zone, put its name in place of 'UTC'
-- (for example 'Asia/Dubai') so both sides count the same days.
--
-- This divides the cost of ALL AI routes by the exports. For the builder's
-- own AI only, add:  and u.route in ('ai_improve', 'describe')
--
--   with params as (
--     select date '2026-12-01' as first_day,
--            date '2026-12-07' as last_day,
--            350::numeric      as exports      -- from GA4
--   )
--   select
--     p.first_day,
--     p.last_day,
--     p.exports,
--     count(u.id)                                             as ai_requests,
--     sum(u.est_cost_usd)                                     as est_cost_usd,
--     round(sum(u.est_cost_usd) / nullif(p.exports, 0), 6)    as est_cost_per_export_usd
--   from params p
--   left join public.ai_usage u
--     on (u.created_at at time zone 'UTC')::date between p.first_day and p.last_day
--   group by p.first_day, p.last_day, p.exports;
-- ---------------------------------------------------------------------------
