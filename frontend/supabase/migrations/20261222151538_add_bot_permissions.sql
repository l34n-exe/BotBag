alter table public.bots
  add column if not exists permissions text;

alter table public.bots
  alter column permissions set default '0';

update public.bots
set permissions = '0'
where permissions is null
  or permissions !~ '^[0-9]+$';

alter table public.bots
  alter column permissions set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'bots_permissions_check'
      and conrelid = 'public.bots'::regclass
  ) then
    alter table public.bots
      add constraint bots_permissions_check
      check (permissions ~ '^[0-9]+$');
  end if;
end;
$$;