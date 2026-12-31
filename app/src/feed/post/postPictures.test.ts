/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StoredPicture } from '../../db/picturesRepository.ts';
import { postPictures, samePictures } from './postPictures.ts';

const NOW = new Date('2026-12-31T10:00:00Z');
const JUST_NOW = '2026-12-31T09:59:30Z';
const LONG_AGO = '2026-12-30T10:00:00Z';
const LEAD = { ratio: 1.25, naturalRatio: 1.25, uri: 'file:///lead.webp' };
const stored = (id: string, overrides: Partial<StoredPicture> = {}): StoredPicture =>
  ({ id, itemId: 'i1', imageUrl: `https://pbs.test/${id}.jpg`, thumbW: 1000, thumbH: 500, fileUri: `file:///${id}.webp`, updatedAt: LONG_AGO, ...overrides });
const read = (further: readonly StoredPicture[], media: typeof LEAD | null = LEAD) =>
  postPictures({ id: 'i1', media, original: 'https://pbs.test/lead.jpg' }, further, NOW);

describe('postPictures (#64)', () => {
  it('puts the lead first, then the others in posting order, each at its own shape', () => {
    assert.deepEqual(read([stored('p1'), stored('p2', { thumbH: 1500 })]).map(({ id, ratio }) => [id, ratio]), [['i1', 1.25], ['p1', 0.5], ['p2', 1.5]]);
  });

  it('keeps a place for one still being made, in the lead’s shape', () => {
    const [, coming] = read([stored('p1', { thumbW: null, thumbH: null, fileUri: null, updatedAt: JUST_NOW })]);
    assert.deepEqual([coming?.ratio, coming?.uri], [1.25, null]);
  });

  it('keeps a place for one made but not downloaded yet, however long ago', () => {
    assert.deepEqual(read([stored('p1', { fileUri: null })]).map(({ uri }) => uri), [LEAD.uri, null]);
  });

  it('leaves out one that was dropped, and one that never came', () => {
    const lost = { thumbW: null, thumbH: null, fileUri: null };
    assert.deepEqual(read([stored('dropped', { ...lost, imageUrl: null, updatedAt: JUST_NOW }), stored('never', lost), stored('p3')]).map(({ id }) => id), ['i1', 'p3']);
  });

  it('starts with the next picture when the lead was lost', () => {
    assert.deepEqual(read([stored('p1')], null).map(({ id }) => id), ['p1']);
  });

  it('knows each one’s original, to zoom into', () => {
    assert.deepEqual(read([stored('p1')]).map(({ original }) => original), ['https://pbs.test/lead.jpg', 'https://pbs.test/p1.jpg']);
  });

  it('sees a picture arrive, and nothing else as a change', () => {
    const before = read([stored('p1', { fileUri: null })]);
    assert.deepEqual([samePictures(before, read([stored('p1')])), samePictures(before, [...before])], [false, true]);
  });
});
