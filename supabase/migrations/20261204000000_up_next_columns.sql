-- #131 (Up next, #122): what the person said about an item, all set from the phone.
-- archived_at: "Let go". Off the wall, still found, cleared by "Bring back".
-- not_now_until: "Not now". Up next skips the item until this local day.
-- carry_on: "Not yet" after opening (#123). First in Fits now.
alter table public.items
  add column archived_at   timestamptz,
  add column not_now_until date,
  add column carry_on      boolean not null default false;
