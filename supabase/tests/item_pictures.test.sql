-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@test.local');
insert into public.items (id, user_id, source_url, status) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'https://a.example/', 'ready'),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'https://b.example/', 'ready');

create temp table baseline as select coalesce(max(id), 0) as last_id from net.http_request_queue;
create temp view new_requests as
  select q.* from net.http_request_queue q, baseline b where q.id > b.last_id;

delete from vault.secrets where name in ('media_url', 'extract_secret');
select vault.create_secret('http://functions.test/media', 'media_url');
select vault.create_secret('pgtap-secret', 'extract_secret');

-- As the server, like extract's service-role write.
insert into public.item_pictures (id, item_id, user_id, position, image_url) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 1, 'https://cdn.example/private/2.jpg');
select is(
  (select convert_from(body, 'utf8')::jsonb from new_requests),
  '{"picture_id": "50000000-0000-0000-0000-000000000001"}'::jsonb,
  'a new picture asks media for its thumbnail, sending only its id');
select is((select url from new_requests), 'http://functions.test/media', 'the request goes to the media url');

update public.item_pictures set image_url = 'https://cdn.example/private/2.jpg', thumb_w = 1080 where position = 1;
update public.item_pictures set image_url = null where position = 1;
select is((select count(*) from new_requests), 1::bigint, 'an unchanged or cleared address sends nothing');
update public.item_pictures set image_url = 'https://cdn.example/private/2b.jpg' where position = 1;
select is((select count(*) from new_requests), 2::bigint, 'a changed address asks again');

select throws_ok(
  $$ insert into public.item_pictures (item_id, user_id, position) values
     ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 1) $$,
  '23505', null, 'one picture per place in the post');
select throws_ok(
  $$ insert into public.item_pictures (item_id, user_id, position) values
     ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 0) $$,
  '23514', null, 'place 0 is the lead, which lives on the item');

insert into public.item_pictures (item_id, user_id, position, image_url) values
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 1, 'https://cdn.example/b.jpg');

-- As the owner, through RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select results_eq('select count(*)::int from public.item_pictures', array[1], 'A sees only own pictures');
select throws_ok(
  $$ update public.item_pictures set image_url = 'http://169.254.169.254/latest' $$,
  '42501', null, 'clients cannot change a picture');
select throws_ok(
  $$ insert into public.item_pictures (item_id, user_id, position, image_url) values
     ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 2, 'http://169.254.169.254/latest') $$,
  '42501', null, 'clients cannot add a picture');
update public.items set deleted_at = now() where id = '40000000-0000-0000-0000-000000000001';
select isnt((select deleted_at from public.item_pictures), null, 'soft-deleting an item tombstones its pictures');

set local role anon;
select throws_ok('select count(*) from public.item_pictures', '42501', null, 'anon has no access');
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.item_pictures (item_id, user_id, position, image_url) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 2, 'https://cdn.example/late.jpg');
select isnt((select deleted_at from public.item_pictures where image_url = 'https://cdn.example/late.jpg'),
  null, 'a picture arriving after its item was deleted is deleted too');
select is((select count(*) from new_requests), 3::bigint, 'and is never fetched');
select is(
  (select deleted_at from public.item_pictures where item_id = '40000000-0000-0000-0000-000000000002'),
  null, 'other pictures are untouched');

select ok(
  not has_function_privilege('authenticated', 'public.post_to_function(text, jsonb)', 'execute'),
  'clients cannot call the sender');

select * from finish();
rollback;
