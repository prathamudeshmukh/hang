-- #64: a post's pictures after its lead. The lead stays on `items` (`image_url`, `thumb_*`), so lists never read this
-- table. `extract` writes the rows; each new `image_url` asks `media` for that one picture's thumbnail.

create table public.item_pictures (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  -- Place in the post; 0 is the lead.
  position   int  not null check (position > 0),
  -- Cleared when unusable: no address and no thumbnail means the picture is lost.
  image_url  text check (image_url ~* '^https?://' and length(image_url) <= 4096),
  thumb_path text,
  thumb_w    int,
  thumb_h    int,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (item_id, position)
);

create index item_pictures_user_updated on public.item_pictures (user_id, updated_at);

create trigger item_pictures_touch before insert or update on public.item_pictures
  for each row execute function public.touch_updated_at();

-- Clients only read. With no client writes, nobody can make the server fetch an address of their choosing.
alter table public.item_pictures enable row level security;
create policy item_pictures_owner on public.item_pictures
  for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.item_pictures from anon, authenticated;
grant select on public.item_pictures to authenticated;
grant select, insert, update, delete on public.item_pictures to service_role;

-- Security definer, unlike item_content's: the owner deletes the item but can't write this table.
create function public.tombstone_item_pictures() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.item_pictures
     set deleted_at = new.deleted_at
   where item_id = new.id and deleted_at is null;
  return new;
end;
$$;

revoke all on function public.tombstone_item_pictures() from public, anon, authenticated;

create trigger items_tombstone_pictures after update of deleted_at on public.items
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.tombstone_item_pictures();

-- An item deleted while it was extracting has already run the trigger above, so its late pictures arrive deleted.
-- The lock makes a delete in flight finish first, or wait and tombstone them itself.
create function public.inherit_item_deletion() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select i.deleted_at into new.deleted_at from public.items i where i.id = new.item_id for share;
  return new;
end;
$$;

create trigger item_pictures_inherit_deletion before insert on public.item_pictures
  for each row execute function public.inherit_item_deletion();

-- The sender now takes any body, so a picture can be named by its own id; still ids only (SPEC §7).
create function public.post_to_function(url_secret text, body jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  function_url text;
  function_secret text;
begin
  select decrypted_secret into function_url from vault.decrypted_secrets where name = url_secret;
  select decrypted_secret into function_secret from vault.decrypted_secrets where name = 'extract_secret';
  if function_url is null or function_secret is null then
    raise warning '% is not configured in vault; % is not sent', url_secret, body;
    return;
  end if;

  -- pg_net is asynchronous, so the long timeout never holds up the write.
  perform net.http_post(
    url := function_url,
    body := body,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'authorization', 'Bearer ' || function_secret
    ),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function public.post_to_function(text, jsonb) from public, anon, authenticated;
-- The backfill script asks again for pictures whose media run died.
grant execute on function public.post_to_function(text, jsonb) to service_role;

create or replace function public.post_item_to_function(url_secret text, item_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.post_to_function(url_secret, jsonb_build_object('item_id', item_id));
end;
$$;

create function public.enqueue_picture() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.post_to_function('media_url', jsonb_build_object('picture_id', new.id));
  return new;
end;
$$;

revoke all on function public.enqueue_picture() from public, anon, authenticated;

create trigger item_pictures_enqueue_insert
  after insert on public.item_pictures
  for each row
  when (new.image_url is not null and new.deleted_at is null)
  execute function public.enqueue_picture();

create trigger item_pictures_enqueue_update
  after update of image_url on public.item_pictures
  for each row
  when (new.image_url is not null and new.image_url is distinct from old.image_url and new.deleted_at is null)
  execute function public.enqueue_picture();
