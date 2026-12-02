/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateRecede, recedeSpan, titleRecede } from './recede.ts';

describe('titleRecede', () => {
  const span = 120;

  it('leaves the title as it is at the top of the page', () => {
    assert.deepEqual(titleRecede(0, span), { translateY: 0, opacity: 1, scale: 1 });
  });

  it('nearly holds still while the page slides over it: a quarter of the page, half faded and shrunk halfway', () => {
    const { translateY, opacity, scale } = titleRecede(60, span);
    assert.equal(translateY, 60 * 0.75);
    assert.equal(opacity, 0.5);
    assert.equal(scale, 0.97);
  });

  it('is gone at 94% once the page has scrolled its span, and stays put past it', () => {
    assert.deepEqual(titleRecede(600, span), titleRecede(span, span));
    assert.deepEqual(titleRecede(span, span), { translateY: span * 0.75, opacity: 0, scale: 0.94 });
  });

  it('does not move while the page is pulled past its top', () => {
    assert.deepEqual(titleRecede(-30, span), titleRecede(0, span));
  });
});

describe('recedeSpan', () => {
  const slid = (height: number) => recedeSpan(height) * (1 - 0.25);

  it('is gone once the page has slid the title and the 20dp under it over the title', () => {
    assert.ok(Math.abs(slid(70) - (70 + 20)) < 1e-9);
  });

  it('takes longer for a title that wraps, by its extra lines', () => {
    assert.ok(Math.abs(slid(126) - slid(70) - 56) < 1e-9);
  });

  it('still fades, over its clearance, before the title has been measured', () => {
    assert.ok(Math.abs(slid(0) - 20) < 1e-9);
  });

  it('lets the page slide over the title before its fade ends', () => {
    assert.ok(recedeSpan(70) > 70 + 20);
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
