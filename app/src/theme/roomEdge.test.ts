/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { grainTiles, roomEdge } from './roomEdge.ts';

describe('roomEdge (#117)', () => {
  it('casts the dark wall\'s deeper two-layer shadow', () => {
    assert.equal(roomEdge({ scheme: 'dark', painted: true }).shadow, '0px 3px 9px 0px rgba(0,0,0,0.30), 0px 15px 33px 0px rgba(0,0,0,0.22)');
  });

  it('soft-lights the grain at about half strength on a room\'s colour', () => {
    assert.deepEqual(roomEdge({ scheme: 'light', painted: true }).grain, { blend: 'soft-light', opacity: 0.525 });
  });

  it('keeps the grain faint on plain paper: multiplied in light, screened in dark', () => {
    assert.deepEqual(roomEdge({ scheme: 'light', painted: false }).grain, { blend: 'multiply', opacity: 0.0525 });
    assert.deepEqual(roomEdge({ scheme: 'dark', painted: false }).grain, { blend: 'screen', opacity: 0.0315 });
  });
});

describe('grainTiles (#117)', () => {
  it('covers a square with whole noise tiles, row by row', () => {
    assert.deepEqual(grainTiles(150, 80), [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 0, y: 80 }, { x: 80, y: 80 }]);
  });

  it('needs one tile for a square no larger than it', () => {
    assert.deepEqual(grainTiles(80, 80), [{ x: 0, y: 0 }]);
  });
});
