/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pictureStrip, STRIP_MIN_HEIGHT, stripOffsets } from './pictureStrip.ts';

const WIDTH = 320;
const strip = (ratios: readonly number[], maxHeight = 300) => pictureStrip({ width: WIDTH, ratios, maxHeight });

describe('pictureStrip (#64)', () => {
  it('leaves a single picture as it was: the whole measure, at its own shape', () => {
    assert.deepEqual(strip([0.5]), { height: 160, widths: [320] });
  });

  it('leaves room beside the first picture, so the next one shows', () => {
    assert.deepEqual(strip([0.5, 0.5]), { height: 136, widths: [272, 272] });
  });

  it('sets every picture at the first one’s height, at its own shape', () => {
    assert.deepEqual(strip([1, 2]), { height: 272, widths: [272, 136] });
  });

  it('keeps to the cap when the first picture is tall', () => {
    assert.deepEqual(strip([2, 1.5]), { height: 300, widths: [150, 200] });
  });

  it('keeps a strip led by a very wide picture tall enough to see, cropping its sides', () => {
    assert.deepEqual(strip([0.2, 1]), { height: STRIP_MIN_HEIGHT, widths: [272, STRIP_MIN_HEIGHT] });
  });

  it('never goes over the cap to reach that height', () => {
    assert.equal(strip([0.2, 1], 80)?.height, 80);
  });

  it('never draws a later picture wider than the measure', () => {
    assert.deepEqual(strip([1.5, 0.25])?.widths, [200, WIDTH]);
  });

  it('is nothing without a picture, or room for one', () => {
    assert.deepEqual([strip([]), strip([1, 1], 0), strip([Number.NaN])], [null, null, null]);
  });
});

describe('stripOffsets', () => {
  it('says where each picture starts, a gap after the last', () => {
    assert.deepEqual(stripOffsets([100, 50, 80], 10), [0, 110, 170]);
  });
});
