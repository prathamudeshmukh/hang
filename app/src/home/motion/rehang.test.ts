/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MosaicCell, RoomMosaic } from '../roomMosaic.ts';
import { mosaicFrames, mostlyOnScreen, tileChange } from './rehang.ts';

const picture = (uri: string): MosaicCell => ({ kind: 'picture', uri });
const shade = (at: 0 | 1 | 2): MosaicCell => ({ kind: 'shade', at });
const mosaic = (...cells: [MosaicCell, MosaicCell, MosaicCell]): RoomMosaic => cells;

describe('tileChange', () => {
  it('has nothing to play the first time a tile is seen', () => {
    assert.equal(tileChange(null, mosaic(picture('a'), picture('b'), picture('c'))), null);
  });

  it('has nothing to play when the tile is as it was', () => {
    assert.equal(tileChange(mosaic(picture('a'), shade(1), shade(2)), mosaic(picture('a'), shade(1), shade(2))), null);
  });

  it('rehangs when a new picture becomes the newest and the others move along', () => {
    assert.equal(tileChange(mosaic(picture('a'), picture('b'), picture('c')), mosaic(picture('n'), picture('a'), picture('b'))), 'rehang');
  });

  it('rehangs a room that had one picture and its shades', () => {
    assert.equal(tileChange(mosaic(picture('a'), shade(1), shade(2)), mosaic(picture('n'), picture('a'), shade(2))), 'rehang');
  });

  it('fills a shade in when a picture already there finishes downloading', () => {
    assert.equal(tileChange(mosaic(picture('a'), shade(1), shade(2)), mosaic(picture('a'), picture('b'), shade(2))), 'fillIn');
  });

  it('cross-fades when a picture leaves', () => {
    assert.equal(tileChange(mosaic(picture('a'), picture('b'), picture('c')), mosaic(picture('b'), picture('c'), shade(2))), 'crossfade');
  });

  it('cross-fades when two new pictures arrive at once, since none of the old ones is in its next place', () => {
    assert.equal(tileChange(mosaic(picture('a'), picture('b'), picture('c')), mosaic(picture('n'), picture('m'), picture('a'))), 'crossfade');
  });

  it('cross-fades a room of words whose newest title changed', () => {
    const words = (text: string): MosaicCell => ({ kind: 'words', text });
    const blank: MosaicCell = { kind: 'blank' };
    assert.equal(tileChange(mosaic(words('Old'), blank, blank), mosaic(words('New'), blank, blank)), 'crossfade');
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

describe('mosaicFrames', () => {
  it('gives the big cell two thirds and stacks the two small ones beside it, with gaps between', () => {
    const { big, top, bottom } = mosaicFrames(151, 1);
    assert.deepEqual(big, { x: 0, y: 0, width: 100, height: 151 });
    assert.deepEqual(top, { x: 101, y: 0, width: 50, height: 75 });
    assert.deepEqual(bottom, { x: 101, y: 76, width: 50, height: 75 });
  });
});
