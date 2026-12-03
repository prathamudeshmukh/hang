/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tileWords, wordsLines } from './tileWords.ts';

/** `title` and `note` line heights (rounded) at a font scale of 1, and the room above the thumbnails on a 186dp tile. */
const LINES = { nameLine: 29, countLine: 18 };
const ROOM = 186 - 2 * 12 - 50 - 12;

describe('tileWords (#117)', () => {
  it('gives the name two lines and its count at the usual text size', () => {
    assert.deepEqual(tileWords({ ...LINES, room: ROOM }), { nameLines: 2, showCount: true, spare: ROOM - 2 * 29 - 18 });
  });

  it('gives the name one line when two would not fit above the thumbnails', () => {
    assert.deepEqual(tileWords({ nameLine: 29 * 1.5, countLine: 18 * 1.5, room: ROOM }), { nameLines: 1, showCount: true, spare: ROOM - 1.5 * (29 + 18) });
  });

  it('hides the count before the name', () => {
    assert.deepEqual(tileWords({ nameLine: 29 * 2.5, countLine: 18 * 2.5, room: ROOM }), { nameLines: 1, showCount: false, spare: ROOM - 2.5 * 29 });
  });
});

describe('wordsLines (#117)', () => {
  it('sets a room of words\' title in up to three lines where the thumbnails go', () => {
    assert.equal(wordsLines({ band: 50, noteLine: 18 }), 2);
    assert.equal(wordsLines({ band: 90, noteLine: 18 }), 3);
  });

  it('keeps one line however large the text', () => {
    assert.equal(wordsLines({ band: 50, noteLine: 60 }), 1);
  });
});
