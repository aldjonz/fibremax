-- Newer hosted Supabase projects don't automatically give the API roles access to tables
-- that migrations create (a local stack does), so Edge Functions got "permission denied
-- for table scans". Grant exactly what Fibremax uses. Row-level security still decides
-- which rows each role can see; anon and authenticated still can't write anything.

grant usage on schema public to anon, authenticated, service_role;

-- The app reads these directly: food search, the scan history and the stats.
grant select on public.foods, public.scans to anon, authenticated;
grant execute on function public.scan_stats() to anon, authenticated, service_role;
grant execute on function public.search_foods(text, integer) to anon, authenticated, service_role;

-- Edge Functions use the service role for everything they read and write.
grant select, insert, update, delete
  on public.foods, public.products, public.scans, public.research, public.rate_limits
  to service_role;
grant execute on function public.take_rate_limit(text, integer, integer) to service_role;

-- Used by the scans table's generated score and band columns.
grant execute on function public.fibre_score(numeric) to anon, authenticated, service_role;
grant execute on function public.fibre_band_for(numeric) to anon, authenticated, service_role;
