/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { closesOnRelease, heldRect, PULL, pullScale, roomLeft } from './viewerMotion.ts';

const PAGE = { width: 400, height: 800 };

describe('heldRect (#64)', () => {
  it('draws a picture whole in the middle of the page', () => {
    assert.deepEqual(heldRect({ page: PAGE, ratio: 0.5, pull: 0 }), { x: 0, y: 300, width: 400, height: 200 });
  });

  it('fits a tall one by its height', () => {
    assert.deepEqual(heldRect({ page: PAGE, ratio: 4, pull: 0 }), { x: 100, y: 0, width: 200, height: 800 });
  });

  it('follows the finger down, shrinking about its middle', () => {
    const { x, y, width, height } = heldRect({ page: PAGE, ratio: 0.5, pull: 400 });
    assert.deepEqual([x + width / 2, y + height / 2, width / 400], [200, 800, pullScale(400, PAGE.height)]);
  });
});

describe('pulling a picture down', () => {
  it('shrinks it and clears the room, never past their ends', () => {
    assert.deepEqual([pullScale(0, 800), pullScale(9000, 800)], [1, PULL.shrinkTo]);
    assert.deepEqual([roomLeft(0, 800), roomLeft(800 * PULL.clearsAt, 800), roomLeft(9000, 800)], [1, 0, 0]);
  });

  it('closes on a long pull or a quick flick', () => {
    assert.deepEqual([closesOnRelease(PULL.closeDp + 1, 0), closesOnRelease(20, PULL.flingDpPerSec + 1)], [true, true]);
  });

  it('stays after a small pull, or a flick that ended back where it began', () => {
    assert.deepEqual([closesOnRelease(20, 100), closesOnRelease(0, 5000)], [false, false]);
  });

  it('holds still on a page not laid out yet', () => {
    assert.deepEqual([pullScale(50, 0), roomLeft(50, 0)], [1, 1]);
  });
});
