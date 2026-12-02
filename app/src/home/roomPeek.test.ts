/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { roomColours } from '../rooms/roomColours.ts';
import { roomPeek } from './roomPeek.ts';

const GREEN_ROOM = roomColours({ kind: 'family', family: 4, base: { h: 128, s: 0.6, l: 0.4 } })!;
const ROOM = { pictures: [], colours: null, newestWords: 'On boredom' } as const;

describe('roomPeek (#117)', () => {
  it('peeks at the room through its pictures, in the order they were ranked', () => {
    const peek = roomPeek({ ...ROOM, pictures: ['a', 'b', 'c'], colours: GREEN_ROOM });
    assert.deepEqual(peek, { kind: 'pictures', uris: ['a', 'b', 'c'] });
  });

  it('never shows more than three', () => {
    assert.deepEqual(roomPeek({ ...ROOM, pictures: ['a', 'b', 'c', 'd'] }), { kind: 'pictures', uris: ['a', 'b', 'c'] });
  });

  it('leaves the slots empty while a coloured room\'s pictures are still downloading', () => {
    assert.deepEqual(roomPeek({ ...ROOM, colours: GREEN_ROOM }), { kind: 'pictures', uris: [] });
  });

  it('says the newest title of a room with neither pictures nor colour', () => {
    assert.deepEqual(roomPeek(ROOM), { kind: 'words', text: 'On boredom' });
  });

  it('leaves a room of words with nothing to say empty', () => {
    assert.deepEqual(roomPeek({ ...ROOM, newestWords: null }), { kind: 'pictures', uris: [] });
  });
});
