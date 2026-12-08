/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arrivalCue, arrivalFor } from './arrival.ts';

describe('arrivalFor', () => {
  it('plays the first time Home is shown for an account in this app process', () => {
    assert.equal(arrivalFor({ playedFor: null, account: 'u1', reduceMotion: false }), 'play');
  });

  it('stays still when Home is drawn again for the same account (a font-size change remounts it)', () => {
    assert.equal(arrivalFor({ playedFor: 'u1', account: 'u1', reduceMotion: false }), 'still');
  });

  it('plays again for another account signed in', () => {
    assert.equal(arrivalFor({ playedFor: 'u1', account: 'u2', reduceMotion: false }), 'play');
  });

  it('cross-fades the whole page in under reduce motion', () => {
    assert.equal(arrivalFor({ playedFor: null, account: 'u1', reduceMotion: true }), 'fade');
  });
});

describe('arrivalCue', () => {
  it('fades the date in first, without moving it', () => {
    assert.deepEqual(arrivalCue('date'), { delayMs: 0, durationMs: 340, fromY: 0 });
  });

  it('raises the greeting 8dp, slowly, just behind the date', () => {
    assert.deepEqual(arrivalCue('greeting'), { delayMs: 60, durationMs: 600, fromY: 8 });
  });

  it('drops the strip prints onto their nails one after another', () => {
    assert.deepEqual([0, 1, 2].map((order) => arrivalCue('print', order).delayMs), [540, 585, 630]);
    assert.equal(arrivalCue('print', 0).fromY, -6);
  });

  it('brings the rooms up last, 60ms apart', () => {
    assert.deepEqual([0, 1].map((order) => arrivalCue('room', order)), [
      { delayMs: 600, durationMs: 340, fromY: 6 },
      { delayMs: 660, durationMs: 340, fromY: 6 },
    ]);
  });

  it('shows Up next before Recently saved, under its name (#132)', () => {
    assert.ok(arrivalCue('upNext').delayMs < arrivalCue('print', 0).delayMs);
  });
});
