-- The fibre diary: what each device has eaten, and how much fibre was in it.
-- There are no accounts: device_id is a random id the browser makes for itself, so it works like a
-- private key. Nothing is readable with the public key; the `meals` Edge Function is the only way in.
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null,
  method public.scan_method not null,
  -- [{ foodName, grams, fibrePer100g, fibreG, source }], fixed at the time of eating.
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 20),
  fibre_g numeric(7, 2) not null check (fibre_g >= 0),
  eaten_at timestamptz not null default now()
);

create index meals_device_eaten_at_idx on public.meals (device_id, eaten_at desc);

alter table public.meals enable row level security;
-- No policies: only the service role reaches this table.
revoke all on public.meals from anon, authenticated;
grant select, insert, delete on public.meals to service_role;

-- A typical portion for barcode products, from the label. Cached rows refetch to pick it up.
alter table public.products add column serving_g numeric(7, 1) check (serving_g > 0);
update public.products set fetched_at = 'epoch';
