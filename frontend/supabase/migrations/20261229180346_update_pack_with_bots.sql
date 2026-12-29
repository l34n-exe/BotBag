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

  if char_length(btrim(p_name)) > 80 then
    raise exception 'Pack name cannot exceed 80 characters' using errcode = '22023';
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

create or replace function public.update_pack_with_bots(
  p_pack_id uuid,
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
  distinct_bot_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_name is null or btrim(p_name) = '' then
    raise exception 'Pack name cannot be empty' using errcode = '22023';
  end if;

  if char_length(btrim(p_name)) > 80 then
    raise exception 'Pack name cannot exceed 80 characters' using errcode = '22023';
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

  update public.packs
  set name = btrim(p_name)
  where id = p_pack_id
    and user_id = current_user_id;

  if not found then
    raise exception 'Pack not found or not owned' using errcode = 'P0002';
  end if;

  delete from public.pack_bots
  where pack_id = p_pack_id
    and user_id = current_user_id;

  insert into public.pack_bots (pack_id, bot_id, user_id, sort_order)
  select p_pack_id, selected.bot_id, current_user_id, selected.ordinality::integer
  from unnest(p_bot_ids) with ordinality as selected(bot_id, ordinality);

  return p_pack_id;
end;
$$;

revoke all on function public.update_pack_with_bots(uuid, text, uuid[]) from public;
revoke execute on function public.update_pack_with_bots(uuid, text, uuid[]) from anon;
grant execute on function public.update_pack_with_bots(uuid, text, uuid[]) to authenticated;