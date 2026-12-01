/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateRecede, greetingRecede, pictureShift, tileDrift } from './recede.ts';

describe('greetingRecede', () => {
  it('leaves the greeting as it is at the top of Home', () => {
    assert.deepEqual(greetingRecede(0), { translateY: 0, opacity: 1, scale: 1 });
  });

  it('falls back at 0.65 of the page, half faded and half shrunk halfway', () => {
    const { translateY, opacity, scale } = greetingRecede(70);
    assert.equal(translateY, 70 * 0.35);
    assert.equal(opacity, 0.5);
    assert.equal(scale, 0.97);
  });

  it('is gone at 94% once Home has scrolled 140dp, and stays put past it', () => {
    assert.deepEqual(greetingRecede(400), greetingRecede(140));
    assert.deepEqual(greetingRecede(140), { translateY: 140 * 0.35, opacity: 0, scale: 0.94 });
  });

  it('does not move while the page is pulled past its top', () => {
    assert.deepEqual(greetingRecede(-30), greetingRecede(0));
  });
});

describe('dateRecede', () => {
  it('fades the date over the first 70dp', () => {
    assert.equal(dateRecede(0), 1);
    assert.equal(dateRecede(35), 0.5);
    assert.equal(dateRecede(70), 0);
  });

  it('stays gone further down and whole above the top', () => {
    assert.equal(dateRecede(500), 0);
    assert.equal(dateRecede(-20), 1);
  });
});

describe('tileDrift', () => {
  const screen = { size: 200, viewport: 800 };

  it('is still for a tile centred on screen', () => {
    assert.equal(tileDrift({ ...screen, top: 300, offset: 0 }), 0);
  });

  it('runs from -1 at the top edge to 1 at the bottom edge, and no further', () => {
    assert.equal(tileDrift({ ...screen, top: -100, offset: 0 }), -1);
    assert.equal(tileDrift({ ...screen, top: 700, offset: 0 }), 1);
    assert.equal(tileDrift({ ...screen, top: 2000, offset: 0 }), 1);
  });

  it('follows the scroll: a tile further down the page comes to the middle as Home scrolls to it', () => {
    assert.equal(tileDrift({ ...screen, top: 1500, offset: 1200 }), 0);
    assert.equal(tileDrift({ ...screen, top: 1500, offset: 800 }), 1);
  });
});

describe('pictureShift', () => {
  it('lifts a picture 8% of its cell low on the screen and lowers it high up', () => {
    assert.equal(pictureShift(1, 200), -16);
    assert.equal(pictureShift(-1, 100), 8);
  });

  it('leaves a picture where it hangs in the middle', () => {
    assert.equal(Math.abs(pictureShift(0, 200)), 0);
  });
});
