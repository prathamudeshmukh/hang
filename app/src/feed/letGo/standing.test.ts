/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { menuChoices, standingNote, type Standing } from './standing.ts';

const NOW = new Date(2026, 11, 10, 21, 0);
const ROOMS = [{ id: 'ai', name: 'AI' }];
const ON_WALL: Standing = { archivedAt: null, notNowUntil: null, collectionId: 'ai' };
const LET_GO_TODAY: Standing = { ...ON_WALL, archivedAt: new Date(2026, 11, 10, 20).toISOString() };

const noteFor = (before: Standing, now: Standing) => standingNote({ before, now }, { collections: ROOMS, now: NOW });

describe('standingNote: what a page says after a no (#133)', () => {
  it('says nothing for a page left as it was', () => {
    assert.equal(noteFor(ON_WALL, ON_WALL), null);
  });

  it('says when it was let go, whether here or earlier', () => {
    const earlier = { ...ON_WALL, archivedAt: new Date(2026, 11, 7, 9).toISOString() };
    assert.deepEqual([noteFor(ON_WALL, LET_GO_TODAY), noteFor(earlier, earlier)], ['let go · today', 'let go · 3 days ago']);
  });

  it('says where a brought-back item hangs again', () => {
    assert.equal(noteFor(LET_GO_TODAY, ON_WALL), 'back in AI');
  });

  it('says the Inbox, or only back, when it has no room or the room is gone', () => {
    const inbox = noteFor({ ...LET_GO_TODAY, collectionId: null }, { ...ON_WALL, collectionId: null });
    const gone = noteFor({ ...LET_GO_TODAY, collectionId: 'gone' }, { ...ON_WALL, collectionId: 'gone' });
    assert.deepEqual([inbox, gone], ['back in the Inbox', 'back']);
  });

  it('says not now once it was put off here', () => {
    assert.equal(noteFor(ON_WALL, { ...ON_WALL, notNowUntil: '2026-12-24' }), 'not now · back in two weeks');
  });

  it('says nothing about a not now set before the feed opened', () => {
    const putOff = { ...ON_WALL, notNowUntil: '2026-12-20' };
    assert.equal(noteFor(putOff, putOff), null);
  });
});

describe('menuChoices: what the ⋯ sheet offers (#133, #101)', () => {
  it('offers Rename, then Let go, with Not now before it when the feed came from Up next', () => {
    assert.deepEqual(
      [menuChoices({ letGo: false, fromUpNext: false }), menuChoices({ letGo: false, fromUpNext: true })],
      [['rename', 'letGo'], ['rename', 'notNow', 'letGo']],
    );
  });

  it('offers Rename and Bring back on something let go, even from Up next', () => {
    assert.deepEqual(menuChoices({ letGo: true, fromUpNext: true }), ['rename', 'bringBack']);
  });
});
