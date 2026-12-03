import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GRAIN, grainSvg, renderGrain } from './buildGrain.ts';

// The IHDR chunk holds the width and height as big-endian 32-bit ints at bytes 16 and 20.
const sizeOf = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });

describe('grainSvg (#117)', () => {
  it('draws stitched, colourless fractal noise, so the tile repeats without a seam', () => {
    const svg = grainSvg(GRAIN);
    assert.match(svg, /type="fractalNoise"/);
    assert.match(svg, /stitchTiles="stitch"/);
    assert.match(svg, /type="saturate" values="0"/);
  });

  it('keeps the mock\'s grain size on screen: its frequency per dp divided by the pixels per dp', () => {
    assert.match(grainSvg({ ...GRAIN, perDp: 0.9, density: 3 }), /baseFrequency="0.3"/);
  });
});

describe('renderGrain', () => {
  it('renders a square PNG of the tile\'s size in pixels', () => {
    assert.deepEqual(sizeOf(renderGrain({ ...GRAIN, pixels: 48 })), { width: 48, height: 48 });
  });
});
