-- Checker 3B (2026-12-20): /api/fix-rewrite logs its calls to the anonymous
-- cost log under the route label 'fix_rewrite'. The table's CHECK constraint
-- lists the labels it accepts, so an environment created before this date
-- needs the new label added, or those rows are refused (the app does not
-- fail: the write fails quietly and the cost of 3B is simply not logged).
--
-- NOT applied by the pull request. Apply it to the production project
-- before 3B is switched on, like every migration here.

alter table public.ai_usage drop constraint if exists ai_usage_route_check;
alter table public.ai_usage add constraint ai_usage_route_check check (route in (
  'ai_improve', 'jd_match', 'jd_rewrite_bullet', 'cover_letter',
  'linkedin_message', 'tailor', 'describe', 'checker_parse', 'fix_rewrite'));
