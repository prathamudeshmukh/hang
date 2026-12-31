-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

delete from public.picture_queue;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'a@test.local');
create temp table baseline as select coalesce(max(id), 0) as last_id from net.http_request_queue;
create temp view asked as
  select right(convert_from(q.body, 'utf8')::jsonb ->> 'picture_id', 2) as picture
    from net.http_request_queue q, baseline b
   where q.id > b.last_id and convert_from(q.body, 'utf8')::jsonb ? 'picture_id'
   order by q.id;
delete from vault.secrets where name in ('media_url', 'extract_secret');
select vault.create_secret('http://functions.test/media', 'media_url');
select vault.create_secret('pgtap-secret', 'extract_secret');

-- As extract does: the pictures first, then the item turns ready with its lead's address.
insert into public.items (id, user_id, source_url, status, created_at) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'https://a.example/', 'extracting', now() - interval '1 hour');
insert into public.item_pictures (id, item_id, user_id, position, image_url)
select ('50000000-0000-0000-0000-0000000000' || n)::uuid, '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', n - 10, 'https://cdn.example/' || n
  from generate_series(11, 14) n;
select is_empty('select * from asked', 'nothing is asked for while the item is extracting');
update public.items set status = 'ready', image_url = 'https://cdn.example/lead' where id = '40000000-0000-0000-0000-000000000001';
select is_empty('select * from asked', 'nor while its lead is being made');
update public.items set thumb_path = 'a/lead.webp' where id = '40000000-0000-0000-0000-000000000001';
select results_eq('select picture from asked', array['11'], 'the lead done, the first picture is asked for, alone');

select public.send_next_picture();
select is((select count(*) from asked), 1::bigint, 'one at a time');
update public.item_pictures set thumb_path = 'a/11.webp' where position = 1;
select results_eq('select picture from asked', array['11', '12'], 'a finished picture sends the next');
update public.item_pictures set image_url = null where position = 2;
select results_eq('select picture from asked', array['11', '12', '13'], 'so does an unusable one');

-- The run for 13 dies without a word.
update public.picture_queue set asked_at = now() - interval '31 seconds' where asked_at is not null;
select public.send_next_picture();
select results_eq('select picture from asked', array['11', '12', '13', '14'], 'a dead run does not hold up the rest');
update public.item_pictures set thumb_path = 'a/14.webp' where position = 4;
select is((select picture from asked offset 4), '13', 'and is asked for again');

-- A newer save goes ahead of older waiting ones.
insert into public.items (id, user_id, source_url, status) values
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'https://b.example/', 'ready');
insert into public.item_pictures (id, item_id, user_id, position, image_url) values
  ('50000000-0000-0000-0000-000000000015', '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 5, 'https://cdn.example/15'),
  ('50000000-0000-0000-0000-000000000021', '40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 1, 'https://cdn.example/21');
update public.item_pictures set thumb_path = 'a/13.webp' where position = 3;
select is((select picture from asked offset 5), '21', 'the newest post’s pictures go first');

update public.picture_queue set asks = 5, asked_at = now() - interval '1 minute' where picture_id = '50000000-0000-0000-0000-000000000021';
select public.send_next_picture();
select is_empty($$ select 1 from public.picture_queue where picture_id = '50000000-0000-0000-0000-000000000021' $$, 'after five tries it is given up on');
select public.queue_pictures(array['50000000-0000-0000-0000-000000000021', '50000000-0000-0000-0000-000000000011']::uuid[]);
select results_eq($$ select right(picture_id::text, 2) from public.picture_queue order by 1 $$, array['15', '21'], 'asking again takes only pictures without a thumbnail');

-- Deleting a post while its pictures wait: none of the others is sent on the way.
delete from public.picture_queue;
insert into public.items (id, user_id, source_url, status) values
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'https://c.example/', 'ready');
insert into public.item_pictures (id, item_id, user_id, position, image_url)
select ('50000000-0000-0000-0000-0000000000' || n)::uuid, '40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', n - 30, 'https://cdn.example/' || n
  from generate_series(31, 35) n;
update public.items set deleted_at = now() where id = '40000000-0000-0000-0000-000000000003';
select results_eq($$ select picture from asked where picture like '3%' $$, array['31'], 'a deleted post sends none of its waiting pictures');
select is_empty('select 1 from public.picture_queue', 'and leaves nothing in the queue');

select ok(
  not has_function_privilege('authenticated', 'public.queue_pictures(uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.send_next_picture()', 'execute')
  and not has_table_privilege('authenticated', 'public.picture_queue', 'select'),
  'clients cannot reach the queue');
select is((select count(*) from cron.job where jobname = 'send-next-picture'), 1::bigint, 'a minute’s check restarts it');

select * from finish();
rollback;
