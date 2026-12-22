alter table public.bots
  add column permissions text not null default '0'
  check (permissions ~ '^[0-9]+$');