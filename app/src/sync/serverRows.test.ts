/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Palette } from '../db/schema.ts';
import { parseServerRow } from './serverRows.ts';

const ITEM = { id: 'i1', source_url: 'https://a.co', created_at: '2026-11-09T09:00:00+00:00', updated_at: '2026-11-09T09:00:00.1+00:00' };

describe('parseServerRow', () => {
  it('accepts a full item and drops columns we do not mirror', () => {
    const row = parseServerRow('items', { ...ITEM, user_id: 'u1', kind: 'video', tags: ['film'], palette: { dominant: '#111111', muted: '#222222', onDominant: '#ffffff' } });
    assert.equal(row.kind, 'video');
    assert.equal('user_id' in row, false);
  });

  it('keeps the palette\'s vibrant colour, and accepts a palette from before it existed', () => {
    const palette = { dominant: '#fafafa', muted: '#222222', onDominant: '#1b1a17' };
    const vibrantOf = (row: unknown) => (parseServerRow('items', { ...ITEM, palette: row }).palette as Palette).vibrant;
    assert.deepEqual([vibrantOf({ ...palette, vibrant: '#dc1e28' }), vibrantOf(palette)], ['#dc1e28', undefined]);
  });

  it('keeps what was said about an item: let go, not now, carry on (#131)', () => {
    const said = { archived_at: '2026-12-04T09:00:00+00:00', not_now_until: '2026-12-18', carry_on: true };
    const row = parseServerRow('items', { ...ITEM, ...said });
    assert.deepEqual([row.archived_at, row.not_now_until, row.carry_on], [said.archived_at, said.not_now_until, true]);
  });

  it('keeps a shop page\'s brand (#149)', () => {
    assert.equal(parseServerRow('items', { ...ITEM, brand: 'IKEA' }).brand, 'IKEA');
  });

  it('rejects a carry_on that is not a boolean', () => {
    assert.throws(() => parseServerRow('items', { ...ITEM, carry_on: 'yes' }), /malformed items row.*carry_on/i);
  });

  it('rejects an unknown card kind', () => {
    assert.throws(() => parseServerRow('items', { ...ITEM, kind: 'podcast' }), /malformed items row.*kind/i);
  });

  it('rejects a further picture without its place in the post (#64)', () => {
    const picture = { id: 'p1', item_id: 'i1', updated_at: '2026-11-09T10:00:00+00:00' };
    assert.throws(() => parseServerRow('item_pictures', picture), /malformed item_pictures row.*position/i);
  });

  it('rejects a row without updated_at', () => {
    assert.throws(() => parseServerRow('item_content', { item_id: 'i1' }), /malformed item_content row.*updated_at/i);
  });
});
