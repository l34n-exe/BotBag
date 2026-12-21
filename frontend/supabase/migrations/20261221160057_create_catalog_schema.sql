create table public.bots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null check (btrim(client_id) <> ''),
  name text not null,
  description text,
  avatar_url text,
  notes text not null default '',
  created_at timestamptz not null default now(),

  constraint bots_user_client_id_key unique (user_id, client_id),
  constraint bots_id_user_id_key unique (id, user_id)
);

create table public.packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),

  constraint packs_id_user_id_key unique (id, user_id)
);

create table public.pack_bots (
  pack_id uuid not null,
  bot_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),

  constraint pack_bots_pkey primary key (pack_id, bot_id),
  constraint pack_bots_pack_owner_fkey
    foreign key (pack_id, user_id)
    references public.packs (id, user_id)
    on delete cascade,
  constraint pack_bots_bot_owner_fkey
    foreign key (bot_id, user_id)
    references public.bots (id, user_id)
    on delete cascade
);

create index packs_user_id_idx on public.packs (user_id);
create index pack_bots_bot_id_idx on public.pack_bots (bot_id);

alter table public.bots enable row level security;
alter table public.packs enable row level security;
alter table public.pack_bots enable row level security;

create policy bots_owner_all
  on public.bots for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy packs_owner_all
  on public.packs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy pack_bots_owner_all
  on public.pack_bots for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('bots', 'packs', 'pack_bots')
order by table_name;