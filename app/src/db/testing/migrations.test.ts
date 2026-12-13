/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sql } from 'drizzle-orm';
import { createTestDb } from './testDb.ts';

describe('local migrations', () => {
  it('create the three mirrored tables plus outbox, sync_state, first_pull, device_owner, thumb_files, room_colours, up_next_picks, evening_notes and evening_prefs', () => {
    const db = createTestDb();
    const rows = db.all<{ name: string }>(
      sql`select name from sqlite_master where type = 'table' order by name`,
    );
    const appTables = rows.map((row) => row.name).filter((name) => !name.startsWith('__') && !name.startsWith('sqlite_'));
    assert.deepEqual(
      appTables,
      ['collections', 'device_owner', 'evening_notes', 'evening_prefs', 'first_pull', 'item_content', 'items', 'outbox', 'room_colours', 'sync_state', 'thumb_files', 'up_next_picks'],
    );
  });
});
