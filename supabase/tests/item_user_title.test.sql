-- Run with: supabase test db
-- #101: items keep the person's own name for them, beside the extracted title.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select has_column('public', 'items', 'user_title', 'items has a user_title');
select col_type_is('public', 'items', 'user_title', 'text', 'user_title is text');
select col_has_check('public', 'items', 'user_title', 'user_title is length-checked');

select * from finish();
rollback;
