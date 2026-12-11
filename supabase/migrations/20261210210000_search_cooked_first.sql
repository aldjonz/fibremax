-- Food search: suggest cooked grains and pulses before dry ones. Otherwise as before.
create or replace function public.search_foods(q text, max_results integer default 6)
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
    -- Cooked before dry: people log what's on their plate, and dry lentils have three times the fibre.
    f.search_name ~ '(dried|^rice|^pasta|^noodles|^couscous|^quinoa).*, raw$',
    replace(f.search_name, ' ', '') like query.squashed || '%' desc,
    similarity(f.search_name, query.term) desc,
    length(f.name),
    f.name
  limit least(max_results, 50)
$$;
