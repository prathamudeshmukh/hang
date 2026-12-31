-- #64: a post's further pictures finish after its lead, with no change to `items` to say so. The app syncs on theirs too
-- (RLS applies).
alter publication supabase_realtime add table public.item_pictures;
