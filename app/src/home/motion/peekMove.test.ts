/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RoomPeek } from '../roomPeek.ts';
import { mostlyOnScreen, peekMove, type TileLook } from './peekMove.ts';

const pictures = (...uris: string[]): RoomPeek => ({ kind: 'pictures', uris });
const look = (peek: RoomPeek, fill: string | null = 'green'): TileLook => ({ peek, fill });

describe('peekMove (#117)', () => {
  it('has nothing to play the first time a tile is seen', () => {
    assert.equal(peekMove(null, look(pictures('a'))), null);
  });

  it('has nothing to play when the tile is as it was', () => {
    assert.equal(peekMove(look(pictures('a', 'b')), look(pictures('a', 'b'))), null);
  });

  it('drops a new newest picture into slot one, slides the others right and lets the third leave', () => {
    const move = peekMove(look(pictures('a', 'b', 'c')), look(pictures('n', 'a', 'b')));
    assert.deepEqual(move?.peek, {
      kind: 'slots',
      stays: [{ uri: 'a', from: 0, to: 1 }, { uri: 'b', from: 1, to: 2 }],
      arrives: [{ uri: 'n', at: 0 }],
      leaves: [{ uri: 'c', from: 2 }],
    });
  });

  it('drops a card into the slot its rank gives it, after the photos', () => {
    const move = peekMove(look(pictures('photo', 'card')), look(pictures('photo', 'newCard', 'card')));
    assert.deepEqual(move?.peek, {
      kind: 'slots',
      stays: [{ uri: 'photo', from: 0, to: 0 }, { uri: 'card', from: 1, to: 2 }],
      arrives: [{ uri: 'newCard', at: 1 }],
      leaves: [],
    });
  });

  it('slides the others left when a picture leaves', () => {
    const move = peekMove(look(pictures('a', 'b', 'c')), look(pictures('b', 'c')));
    assert.deepEqual(move?.peek, { kind: 'slots', stays: [{ uri: 'b', from: 1, to: 0 }, { uri: 'c', from: 2, to: 1 }], arrives: [], leaves: [{ uri: 'a', from: 0 }] });
  });

  it('cross-fades between words and pictures', () => {
    const move = peekMove(look({ kind: 'words', text: 'On boredom' }, null), look(pictures('a'), null));
    assert.deepEqual(move, { fill: false, peek: { kind: 'fade' } });
  });

  it('cross-fades only the fill when the room\'s colour changes and its pictures stay', () => {
    assert.deepEqual(peekMove(look(pictures('a'), 'green'), look(pictures('a'), 'red')), { fill: true, peek: null });
  });
});

describe('mostlyOnScreen', () => {
  const viewport = { top: 0, bottom: 800 };

  it('counts a tile at least half inside the viewport', () => {
    assert.equal(mostlyOnScreen({ y: 700, height: 160 }, viewport), true);
  });

  it('does not count a tile that only peeks in', () => {
    assert.equal(mostlyOnScreen({ y: 760, height: 160 }, viewport), false);
  });

  it('does not count a tile scrolled away above', () => {
    assert.equal(mostlyOnScreen({ y: -150, height: 160 }, viewport), false);
  });
});
