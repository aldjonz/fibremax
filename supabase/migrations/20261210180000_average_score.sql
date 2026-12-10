-- The headline score is now the average Fibremax score across all scans (0-100),
-- so it says how fibre-rich the foods people check are, not how many they've checked.
create or replace function public.scan_stats() returns json
language sql stable
set search_path = ''
as $$
  select json_build_object(
    'averageScore', coalesce(round(avg(s.score))::integer, 0),
    'scanCount', count(*),
    'byBand', json_build_object(
      'high', count(*) filter (where s.band = 'high'),
      'source', count(*) filter (where s.band = 'source'),
      'low', count(*) filter (where s.band = 'low')
    )
  )
  from public.scans s
$$;
