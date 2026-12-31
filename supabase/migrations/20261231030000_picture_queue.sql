-- #64: a post's pictures are made one at a time. Asked for all at once, ten `media` runs died together on the
-- function's compute limit, the lead's with them. A picture waits here until its thumbnail is made; each one that
-- finishes sends the next, and a run that died is noticed by the minute's check.

create extension if not exists pg_cron;

-- Apart from item_pictures, so asking doesn't touch `updated_at` and send the phone rows that didn't change.
create table public.picture_queue (
  picture_id uuid primary key references public.item_pictures on delete cascade,
  asks       int not null default 0,
  asked_at   timestamptz
);

alter table public.picture_queue enable row level security;
revoke all on public.picture_queue from anon, authenticated;

-- One further picture in flight across every post, and none while its own post's lead is being made.
create function public.send_next_picture() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- A run takes a few seconds; silent for longer than this, it died.
  run_limit constant interval := '30 seconds';
  max_asks constant int := 5;
  next_id uuid;
begin
  if not exists (select 1 from public.picture_queue) then
    return;
  end if;
  -- Two pictures finishing together must not both send one. Never waited for: callers already hold rows of the queue,
  -- so waiting could deadlock. Whoever has it sends; at worst the minute's check does.
  if not pg_try_advisory_xact_lock(hashtext('picture_queue')) then
    return;
  end if;
  if exists (select 1 from public.picture_queue where asked_at > now() - run_limit) then
    return;
  end if;
  -- Given up on: it keeps its address, and queue_pictures can ask again.
  delete from public.picture_queue where asks >= max_asks;

  select q.picture_id into next_id
    from public.picture_queue q
    join public.item_pictures p on p.id = q.picture_id
    join public.items i on i.id = p.item_id
   where i.status = 'ready'
     -- A post being deleted finishes its pictures row by row: the rest must not be sent meanwhile.
     and p.deleted_at is null and i.deleted_at is null and p.image_url is not null
     and not (i.image_url is not null and i.thumb_path is null and i.updated_at > now() - run_limit)
   order by q.asks, least(i.created_at, now()) desc, p.position
   limit 1;
  if next_id is null then
    return;
  end if;

  update public.picture_queue set asks = asks + 1, asked_at = now() where picture_id = next_id;
  perform public.post_to_function('media_url', jsonb_build_object('picture_id', next_id));
end;
$$;

revoke all on function public.send_next_picture() from public, anon, authenticated;

-- For the backfill script: ask (again) for pictures that have an address and no thumbnail.
create function public.queue_pictures(picture_ids uuid[]) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.picture_queue (picture_id)
  select p.id from public.item_pictures p
   where p.id = any (picture_ids) and p.image_url is not null and p.thumb_path is null and p.deleted_at is null
  on conflict (picture_id) do update set asks = 0;
  perform public.send_next_picture();
end;
$$;

revoke all on function public.queue_pictures(uuid[]) from public, anon, authenticated;
grant execute on function public.queue_pictures(uuid[]) to service_role;
revoke execute on function public.post_to_function(text, jsonb) from service_role;

-- The insert and new-address triggers of 20261231010000 now queue instead of sending. A new address starts over.
create or replace function public.enqueue_picture() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.picture_queue (picture_id) values (new.id)
  on conflict (picture_id) do update set asks = 0, asked_at = null;
  perform public.send_next_picture();
  return new;
end;
$$;

create function public.finish_picture() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.picture_queue where picture_id = new.id;
  perform public.send_next_picture();
  return new;
end;
$$;

revoke all on function public.finish_picture() from public, anon, authenticated;

-- Made, unusable, or deleted.
create trigger item_pictures_finish
  after update of thumb_path, image_url, deleted_at on public.item_pictures
  for each row
  when (
    (new.thumb_path is not null and new.thumb_path is distinct from old.thumb_path)
    or (new.image_url is null and old.image_url is not null)
    or (new.deleted_at is not null and old.deleted_at is null)
  )
  execute function public.finish_picture();

create function public.start_pictures() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.send_next_picture();
  return new;
end;
$$;

revoke all on function public.start_pictures() from public, anon, authenticated;

-- The item turned ready, or its lead is made or unusable: its further pictures can start.
create trigger items_start_pictures
  after update of status, thumb_path, image_url on public.items
  for each row
  when (new.status = 'ready' and (new.image_url is null or new.thumb_path is not null))
  execute function public.start_pictures();

select cron.schedule('send-next-picture', '* * * * *', 'select public.send_next_picture()');
-- pg_cron keeps a row per run for ever.
select cron.schedule('trim-cron-history', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

-- Posts saved while everything was asked for at once: the newest's lead, then the pictures left waiting. Only two leads,
-- as these do go together.
select public.post_item_to_function('media_url', i.id)
  from public.items i
 where i.status = 'ready' and i.deleted_at is null and i.image_url is not null and i.thumb_path is null
   and exists (select 1 from public.item_pictures p where p.item_id = i.id)
 order by i.created_at desc
 limit 2;
insert into public.picture_queue (picture_id)
select id from public.item_pictures where image_url is not null and thumb_path is null and deleted_at is null;
