-- #141: search's index, local only. Drizzle doesn't know these tables, the view or the triggers: a later migration that
-- rebuilds `items` or `item_content` drops their triggers and renumbers their rowids, so it must rebuild all of this too.
-- Contentless: the words are kept, not a second copy of the text.
CREATE VIRTUAL TABLE `items_fts` USING fts5(
  title, site, author, brand, description, summary, tags, post,
  content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
-- Apart from items_fts, so a change to an item doesn't index its article again.
CREATE VIRTUAL TABLE `item_text_fts` USING fts5(
  body, content='', contentless_delete=1, tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
-- One flat select, so a trigger's look-up by rowid reads one row. An address counts from after `://` (and `www.`) to the
-- first `/`, `?` or `#`: both the shared one and where it led, since a short link hides the site.
CREATE VIEW `item_words` AS
SELECT
  item_rowid,
  concat_ws(' ', user_title, coalesce(title, shared_title)) AS title,
  concat_ws(' ', site_name, substr(source_rest, 1, instr(source_rest, '/') - 1), substr(canonical_rest, 1, instr(canonical_rest, '/') - 1)) AS site,
  concat_ws(' ', author, json_extract(post, '$.author'), json_extract(post, '$.handle')) AS author,
  brand, description, summary, tags,
  json_extract(post, '$.text') AS post
FROM (
  SELECT
    rowid AS item_rowid, user_title, title, shared_title, site_name, author, brand, description, summary, tags, post,
    replace(replace(substr(replace(source_url, '://www.', '://'), instr(source_url, '://') + 3), '?', '/'), '#', '/') || '/' AS source_rest,
    replace(replace(substr(replace(canonical_url, '://www.', '://'), instr(canonical_url, '://') + 3), '?', '/'), '#', '/') || '/' AS canonical_rest
  FROM items
);
--> statement-breakpoint
CREATE TRIGGER `items_fts_insert` AFTER INSERT ON `items` BEGIN
  INSERT INTO items_fts(rowid, title, site, author, brand, description, summary, tags, post)
  SELECT * FROM item_words WHERE item_rowid = new.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER `items_fts_update` AFTER UPDATE OF user_title, title, shared_title, source_url, canonical_url, site_name, author, brand, description, summary, tags, post ON `items` BEGIN
  DELETE FROM items_fts WHERE rowid = old.rowid;
  INSERT INTO items_fts(rowid, title, site, author, brand, description, summary, tags, post)
  SELECT * FROM item_words WHERE item_rowid = new.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER `items_fts_delete` AFTER DELETE ON `items` BEGIN
  DELETE FROM items_fts WHERE rowid = old.rowid;
END;
--> statement-breakpoint
CREATE TRIGGER `item_text_fts_insert` AFTER INSERT ON `item_content` WHEN new.text IS NOT NULL AND new.deleted_at IS NULL BEGIN
  INSERT INTO item_text_fts(rowid, body) VALUES (new.rowid, new.text);
END;
--> statement-breakpoint
CREATE TRIGGER `item_text_fts_update` AFTER UPDATE OF text, deleted_at ON `item_content` BEGIN
  DELETE FROM item_text_fts WHERE rowid = old.rowid;
  INSERT INTO item_text_fts(rowid, body) SELECT new.rowid, new.text WHERE new.text IS NOT NULL AND new.deleted_at IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER `item_text_fts_delete` AFTER DELETE ON `item_content` BEGIN
  DELETE FROM item_text_fts WHERE rowid = old.rowid;
END;
--> statement-breakpoint
INSERT INTO items_fts(rowid, title, site, author, brand, description, summary, tags, post) SELECT * FROM item_words;
--> statement-breakpoint
INSERT INTO item_text_fts(rowid, body) SELECT rowid, text FROM item_content WHERE text IS NOT NULL AND deleted_at IS NULL;
