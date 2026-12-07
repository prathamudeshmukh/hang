-- Run with: supabase test db
-- #131: Up next's per-item state. Let go archives (off the wall, undoable); Not now hides an item from Up
-- next until a day; Carry on (#123) puts an item first in Fits now.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select has_column('public', 'items', 'archived_at', 'items has archived_at');
select col_type_is('public', 'items', 'archived_at', 'timestamp with time zone', 'archived_at is a timestamptz');
select has_column('public', 'items', 'not_now_until', 'items has not_now_until');
select col_type_is('public', 'items', 'not_now_until', 'date', 'not_now_until is a date');
select col_type_is('public', 'items', 'carry_on', 'boolean', 'carry_on is a boolean');
select col_not_null('public', 'items', 'carry_on', 'carry_on is never null');
select col_default_is('public', 'items', 'carry_on', 'false', 'carry_on starts false');

select * from finish();
rollback;
