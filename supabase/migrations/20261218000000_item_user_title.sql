-- #101: the person's own name for an item, set from the phone. Extraction, the scripts and AI never write it,
-- so re-extracting keeps it; null shows the extracted title. Capped like extract's title.
alter table public.items
  add column user_title text check (length(user_title) <= 500);
