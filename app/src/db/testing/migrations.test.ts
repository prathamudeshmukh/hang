/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sql } from 'drizzle-orm';
import { createTestDb } from './testDb.ts';

const INDEX_TABLES = ['items_fts', 'item_text_fts'];

describe('local migrations', () => {
  it('create the four mirrored tables plus outbox, sync_state, first_pull, device_owner, thumb_files, room_colours, up_next_picks, evening_notes and evening_prefs', () => {
    const db = createTestDb();
    const rows = db.all<{ name: string }>(
      sql`select name from sqlite_master where type = 'table' order by name`,
    );
    const appTables = rows.map((row) => row.name).filter((name) => !name.startsWith('__') && !name.startsWith('sqlite_') && !name.includes('_fts'));
    assert.deepEqual(
      appTables,
      ['collections', 'device_owner', 'evening_notes', 'evening_prefs', 'first_pull', 'item_content', 'item_pictures', 'items', 'outbox', 'room_colours', 'sync_state', 'thumb_files', 'up_next_picks'],
    );
  });

  it('create the search index and nothing that stores its text twice (#141)', () => {
    const names = createTestDb().all<{ name: string }>(sql`select name from sqlite_master where name like '%\\_fts%' escape '\\'`).map(({ name }) => name);
    assert.deepEqual(INDEX_TABLES.filter((table) => !names.includes(table)), []);
    assert.deepEqual(names.filter((name) => name.endsWith('_content')), []);
  });
});
