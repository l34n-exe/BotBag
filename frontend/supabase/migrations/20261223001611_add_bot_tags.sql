alter table public.bots
  add column if not exists tags text[] not null default '{}'::text[];