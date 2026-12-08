-- MakeMyCV ratings: tapped reasons (2026-12-08).
-- After the score a person can tap what they liked (4 or 5) or what went
-- wrong (1 to 3). The ids are listed in lib/feedback/rating.ts (RATING_TAGS);
-- the route only ever writes ids from that list, and only the side that fits
-- the score. Anonymous, like the score itself.
--
-- Apply once to the Supabase project named in SUPABASE_URL, BEFORE the app
-- release that reads the column. Adding it is safe on a live table: every
-- existing row gets an empty list. RLS and the revoked grants on `ratings`
-- are untouched (they are per table, not per column).

alter table public.ratings
  add column if not exists tags text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ratings_tags_max') then
    alter table public.ratings
      add constraint ratings_tags_max check (cardinality(tags) <= 8);
  end if;
end $$;
