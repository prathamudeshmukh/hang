import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inflateSync } from 'node:zlib';
import { greyPng } from './greyPng.ts';

const PNG_SIGNATURE = '89504e470d0a1a0a';
const GREYSCALE = 0;

describe('greyPng', () => {
  it('writes an 8-bit greyscale PNG of the given size', () => {
    const png = greyPng(new Uint8Array(2 * 2 * 4), 2);
    assert.equal(png.subarray(0, 8).toString('hex'), PNG_SIGNATURE);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [2, 2, 8, GREYSCALE]);
  });

  it('keeps each pixel\'s red channel, one filter byte per row', () => {
    const rgba = new Uint8Array([10, 0, 0, 255, 20, 0, 0, 255, 30, 0, 0, 255, 40, 0, 0, 255]);
    const png = greyPng(rgba, 2);
    const idatLength = png.readUInt32BE(33);
    assert.deepEqual([...inflateSync(png.subarray(41, 41 + idatLength))], [0, 10, 20, 0, 30, 40]);
  });
});
