/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateRecede, greetingRecede } from './recede.ts';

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
