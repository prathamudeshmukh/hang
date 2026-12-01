/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateRecede, pictureShift, recedeSpan, tileDrift, titleRecede } from './recede.ts';

describe('titleRecede', () => {
  const span = 180;

  it('leaves the title as it is at the top of the page', () => {
    assert.deepEqual(titleRecede(0, span), { translateY: 0, opacity: 1, scale: 1 });
  });

  it('falls back at 0.65 of the page, half faded and half shrunk halfway', () => {
    const { translateY, opacity, scale } = titleRecede(90, span);
    assert.equal(translateY, 90 * 0.35);
    assert.equal(opacity, 0.5);
    assert.equal(scale, 0.97);
  });

  it('is gone at 94% once the page has scrolled its span, and stays put past it', () => {
    assert.deepEqual(titleRecede(600, span), titleRecede(span, span));
    assert.deepEqual(titleRecede(span, span), { translateY: span * 0.35, opacity: 0, scale: 0.94 });
  });

  it('does not move while the page is pulled past its top', () => {
    assert.deepEqual(titleRecede(-30, span), titleRecede(0, span));
  });
});

describe('recedeSpan', () => {
  it('fades a one-line title over 180dp, counting its margin or underline as part of the line', () => {
    assert.equal(recedeSpan({ height: 56 + 14, lineHeight: 56 }), 180);
  });

  it('stretches by each line a long title wraps to, so the second line has as long to go', () => {
    assert.equal(recedeSpan({ height: 2 * 56 + 14, lineHeight: 56 }), 180 + 56);
    assert.equal(recedeSpan({ height: 3 * 73 + 8, lineHeight: 73 }), 180 + 2 * 73);
  });

  it('uses the one-line span before the title has been measured', () => {
    assert.equal(recedeSpan({ height: 0, lineHeight: 56 }), 180);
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
