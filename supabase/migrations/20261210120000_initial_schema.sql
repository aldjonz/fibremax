-- Fibremax MVP schema.
-- Anyone (the anon key) can READ foods, scans and stats.
-- Only the Edge Functions (service role) can WRITE, so scores can't be faked
-- from the browser.

create extension if not exists pg_trgm with schema extensions;

-- Foods with known fibre: UK CoFID 2021 data (supabase/seed.sql), plus AI estimates from photos.
create table public.foods (
  id text primary key,
  name text not null,
  fibre_per_100g numeric(6, 2) not null check (fibre_per_100g >= 0),
  source text not null,
  -- 'reference' rows come from food tables; 'ai_estimate' rows are photo guesses
  -- kept so a scan can point at them. Search only shows reference foods.
  kind text not null default 'reference' check (kind in ('reference', 'ai_estimate')),
  -- CoFID food group code, e.g. 'A' cereals, 'D' vegetables, 'F' fruit.
  food_group text,
  search_name text generated always as (lower(name)) stored
);

create index foods_search_name_trgm on public.foods using gin (search_name extensions.gin_trgm_ops);

-- Cache of Open Food Facts lookups. fibre_per_100g is null when the product has no fibre figure.
create table public.products (
  code text primary key check (code ~ '^[0-9]{6,14}$'),
  name text not null,
  fibre_per_100g numeric(6, 2) check (fibre_per_100g >= 0),
  fetched_at timestamptz not null default now()
);

create type public.scan_method as enum ('photo', 'barcode', 'typed');
create type public.fibre_band as enum ('high', 'source', 'low');

-- Scoring lives here so the server is the single source of truth.
-- UK/EU claims: 3 g per 100 g is a "source of fibre", 6 g is "high fibre".
-- Score = grams per 100 g x 10, from 0 to 100. Mirrors src/lib/scoring.ts.
create function public.fibre_score(fibre numeric) returns integer
language sql immutable parallel safe
as $$ select least(100, greatest(0, round(coalesce(fibre, 0) * 10)))::integer $$;

create function public.fibre_band_for(fibre numeric) returns public.fibre_band
language sql immutable parallel safe
as $$
  select case
    when fibre >= 6 then 'high'::public.fibre_band
    when fibre >= 3 then 'source'::public.fibre_band
    else 'low'::public.fibre_band
  end
$$;

-- Every scan by everyone: the shared history.
create table public.scans (
  id uuid primary key default gen_random_uuid(),
  food_name text not null check (char_length(food_name) between 1 and 200),
  method public.scan_method not null,
  fibre_per_100g numeric(6, 2) not null check (fibre_per_100g >= 0),
  score integer generated always as (public.fibre_score(fibre_per_100g)) stored,
  band public.fibre_band generated always as (public.fibre_band_for(fibre_per_100g)) stored,
  source text not null,
  created_at timestamptz not null default now()
);

create index scans_created_at_idx on public.scans (created_at desc);

-- Research cards per food topic, made once and reused.
create table public.research (
  topic text primary key,
  claims jsonb not null,
  kind text not null check (kind in ('ai', 'papers')),
  created_at timestamptz not null default now()
);

-- Simple fixed-window rate limits for the Edge Functions (no accounts, so keyed by a hash of the caller's IP).
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

-- Returns true when the caller is still under the limit, and counts this hit.
create function public.take_rate_limit(limit_key text, max_hits integer, window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  bucket timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  total integer;
begin
  insert into public.rate_limits as r (key, window_start) values (limit_key, bucket)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into total;
  -- Housekeeping: drop old windows now and then.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return total <= max_hits;
end
$$;

revoke execute on function public.take_rate_limit(text, integer, integer) from public, anon, authenticated;

-- Row level security: read-only for the public, nothing else.
alter table public.foods enable row level security;
alter table public.products enable row level security;
alter table public.scans enable row level security;
alter table public.research enable row level security;
alter table public.rate_limits enable row level security;

create policy "Foods are public" on public.foods for select to anon, authenticated using (true);
create policy "Scans are public" on public.scans for select to anon, authenticated using (true);
-- products, research and rate_limits have no policies: only the service role reaches them.

-- Lifetime score and counts across every scan.
create function public.scan_stats() returns json
language sql stable
set search_path = ''
as $$
  select json_build_object(
    'lifetimeScore', coalesce(sum(s.score), 0),
    'scanCount', count(*),
    'byBand', json_build_object(
      'high', count(*) filter (where s.band = 'high'),
      'source', count(*) filter (where s.band = 'source'),
      'low', count(*) filter (where s.band = 'low')
    )
  )
  from public.scans s
$$;

-- Food search for the type-it sheet.
-- Ranking: the food itself ("Bananas, ...") before dishes that contain it ("Banana bread"),
-- then names starting with the query, then closest spelling. The app asks for 6; photo matching asks for 50. Spaces are ignored when
-- matching, so "chickpea" finds "Chick peas".
create function public.search_foods(q text, max_results integer default 6)
returns setof public.foods
language sql stable
set search_path = public, extensions
as $$
  with query as (
    select lower(trim(q)) as term, replace(lower(trim(q)), ' ', '') as squashed
  )
  select f.*
  from public.foods f, query
  where length(query.term) > 0
    and f.kind = 'reference'
    and (
      f.search_name like '%' || query.term || '%'
      or replace(f.search_name, ' ', '') like '%' || query.squashed || '%'
      or f.search_name % query.term
    )
  order by
    -- 2: main name is the food ("Bananas, ..."); 1: second part is ("Beans, chick peas, ...").
    case
      when replace(split_part(f.search_name, ',', 1), ' ', '') in (query.squashed, query.squashed || 's', query.squashed || 'es') then 2
      when replace(trim(split_part(f.search_name, ',', 2)), ' ', '') in (query.squashed, query.squashed || 's', query.squashed || 'es') then 1
      else 0
    end desc,
    -- Plain foods before recipes.
    f.search_name like '%homemade%' or f.search_name like '%takeaway%',
    replace(f.search_name, ' ', '') like query.squashed || '%' desc,
    similarity(f.search_name, query.term) desc,
    length(f.name),
    f.name
  limit least(max_results, 50)
$$;

grant execute on function public.scan_stats() to anon, authenticated;
grant execute on function public.search_foods(text, integer) to anon, authenticated;
