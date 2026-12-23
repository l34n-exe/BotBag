begin;

create extension if not exists pgtap with schema extensions;

select plan(21);

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'owner-a@test.local'),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'owner-b@test.local');

insert into public.bots (id, user_id, client_id, name)
values
  (
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'app-owner-a-1',
    'Owner A bot one'
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'app-owner-a-2',
    'Owner A bot two'
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000002',
    'app-owner-b-1',
    'Owner B bot'
  );

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

select is(
  (select count(*)::integer from public.bots),
  2,
  'an authenticated owner sees only their bots'
);
select is(
  (select count(*)::integer from public.packs),
  0,
  'an owner cannot see another user packs'
);
select is(
  (select count(*)::integer from public.pack_bots),
  0,
  'an owner cannot see another user pack relations'
);

do $$
begin
  perform set_config(
    'test.created_pack_id',
    public.create_pack_with_bots(
      '  Release crew  ',
      array[
        '10000000-0000-0000-0000-000000000002'::uuid,
        '10000000-0000-0000-0000-000000000001'::uuid
      ]
    )::text,
    true
  );
end;
$$;

select is(
  (select name from public.packs where id = current_setting('test.created_pack_id')::uuid),
  'Release crew',
  'pack creation trims its name'
);
select is(
  (
    select count(*)::integer
    from public.pack_bots
    where pack_id = current_setting('test.created_pack_id')::uuid
  ),
  2,
  'pack creation inserts every selected bot'
);
select is(
  (
    select array_agg(bot_id order by sort_order)
    from public.pack_bots
    where pack_id = current_setting('test.created_pack_id')::uuid
  ),
  array[
    '10000000-0000-0000-0000-000000000002'::uuid,
    '10000000-0000-0000-0000-000000000001'::uuid
  ],
  'pack creation preserves the selected bot order'
);
select throws_ok(
  $$
    select public.create_pack_with_bots(
      '   ',
      array[
        '10000000-0000-0000-0000-000000000001'::uuid,
        '10000000-0000-0000-0000-000000000002'::uuid
      ]
    )
  $$,
  '22023',
  null,
  'pack creation rejects a blank name'
);
select throws_ok(
  $$
    select public.create_pack_with_bots(
      'Single bot',
      array['10000000-0000-0000-0000-000000000001'::uuid]
    )
  $$,
  '22023',
  null,
  'pack creation requires at least two bots'
);
select throws_ok(
  $$
    select public.create_pack_with_bots(
      'Repeated bot',
      array[
        '10000000-0000-0000-0000-000000000001'::uuid,
        '10000000-0000-0000-0000-000000000001'::uuid
      ]
    )
  $$,
  '22023',
  null,
  'pack creation rejects repeated bots'
);
select is(
  (
    select count(*)::integer
    from public.bots
    where id = '10000000-0000-0000-0000-000000000003'
  ),
  0,
  'an owner cannot read another users bot'
);
select throws_ok(
  $$
    update public.bots
    set user_id = '00000000-0000-0000-0000-000000000002'
    where id = '10000000-0000-0000-0000-000000000001'
  $$,
  '42501',
  null,
  'an owner cannot transfer a bot to another user'
);
do $$
declare
  deleted_count integer;
begin
  delete from public.bots
  where id = '10000000-0000-0000-0000-000000000003';
  get diagnostics deleted_count = row_count;
  perform set_config('test.deleted_foreign_bot_count', deleted_count::text, true);
end;
$$;

select is(
  current_setting('test.deleted_foreign_bot_count')::integer,
  0,
  'an owner cannot delete another users bot'
);
select throws_ok(
  $$
    select public.create_pack_with_bots(
      'Invalid cross-owner pack',
      array[
        '10000000-0000-0000-0000-000000000001'::uuid,
        '10000000-0000-0000-0000-000000000003'::uuid
      ]
    )
  $$,
  '23503',
  null,
  'pack creation rejects bots owned by another user'
);
select is(
  (select count(*)::integer from public.packs),
  1,
  'a failed cross-owner pack creation leaves no partial pack'
);

reset role;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
set local role authenticated;

select is(
  (select count(*)::integer from public.bots),
  1,
  'a second owner sees only their own bot'
);
select is(
  (select count(*)::integer from public.packs),
  0,
  'a second owner cannot see the first owners pack'
);
select is(
  (select count(*)::integer from public.pack_bots),
  0,
  'a second owner cannot see the first owners pack relations'
);
select throws_ok(
  $$
    select public.create_pack_with_bots(
      'Invalid reverse cross-owner pack',
      array[
        '10000000-0000-0000-0000-000000000003'::uuid,
        '10000000-0000-0000-0000-000000000001'::uuid
      ]
    )
  $$,
  '23503',
  null,
  'the second owner cannot create a pack with another users bot'
);
select is(
  (select count(*)::integer from public.packs),
  0,
  'the second owners failed pack creation leaves no visible pack'
);

reset role;
set local request.jwt.claim.sub = '';
set local role anon;

select is(
  (select count(*)::integer from public.bots),
  0,
  'anonymous users cannot read private bots'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.create_pack_with_bots(text,uuid[])',
    'EXECUTE'
  ),
  'anonymous users cannot execute pack creation'
);

select * from finish();
rollback;
