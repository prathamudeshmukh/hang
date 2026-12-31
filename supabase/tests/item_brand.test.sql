-- Run with: supabase test db
-- #149: a shop page's brand, read by search only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select has_column('public', 'items', 'brand', 'items has a brand');
select col_type_is('public', 'items', 'brand', 'text', 'brand is text');
select col_is_null('public', 'items', 'brand', 'brand may be missing');
select col_has_check('public', 'items', 'brand', 'brand is length-checked');

select * from finish();
rollback;
