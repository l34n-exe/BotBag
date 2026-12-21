alter table public.bots
  add column category text not null default 'Sin categoría'
  check (btrim(category) <> '');
