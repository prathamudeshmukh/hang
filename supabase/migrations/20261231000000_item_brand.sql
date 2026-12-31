-- #149: who makes what a shop page sells, read from its product data by `extract`. Search reads it (#141); nothing
-- else shows it. Null when the page names none, and on every other kind of item. Capped like extract's brand.
alter table public.items
  add column brand text check (length(brand) <= 200);
