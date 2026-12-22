alter table public.pack_bots
  add column if not exists sort_order integer;

with ordered_pack_bots as (
  select
    pack_id,
    bot_id,
    row_number() over (partition by pack_id order by created_at, bot_id)::integer as sort_order
  from public.pack_bots
)
update public.pack_bots as pack_bot
set sort_order = ordered_pack_bots.sort_order
from ordered_pack_bots
where pack_bot.pack_id = ordered_pack_bots.pack_id
  and pack_bot.bot_id = ordered_pack_bots.bot_id;

alter table public.pack_bots
  alter column sort_order set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pack_bots_pack_sort_order_key'
      and conrelid = 'public.pack_bots'::regclass
  ) then
    alter table public.pack_bots
      add constraint pack_bots_pack_sort_order_key
      unique (pack_id, sort_order);
  end if;
end;
$$;

create or replace function public.create_pack_with_bots(
  p_name text,
  p_bot_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  new_pack_id uuid;
  distinct_bot_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_name is null or btrim(p_name) = '' then
    raise exception 'Pack name cannot be empty' using errcode = '22023';
  end if;

  if p_bot_ids is null or cardinality(p_bot_ids) < 2 then
    raise exception 'A pack needs at least two bots' using errcode = '22023';
  end if;

  select count(distinct selected.bot_id)
  into distinct_bot_count
  from unnest(p_bot_ids) as selected(bot_id);

  if distinct_bot_count <> cardinality(p_bot_ids) then
    raise exception 'Pack bot IDs must be unique' using errcode = '22023';
  end if;

  insert into public.packs (user_id, name)
  values (current_user_id, btrim(p_name))
  returning id into new_pack_id;

  insert into public.pack_bots (pack_id, bot_id, user_id, sort_order)
  select new_pack_id, selected.bot_id, current_user_id, selected.ordinality::integer
  from unnest(p_bot_ids) with ordinality as selected(bot_id, ordinality);

  return new_pack_id;
end;
$$;

revoke all on function public.create_pack_with_bots(text, uuid[]) from public;
grant execute on function public.create_pack_with_bots(text, uuid[]) to authenticated;