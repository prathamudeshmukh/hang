/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { roomEdge } from './roomEdge.ts';

describe('roomEdge (#117)', () => {
  it('casts the dark wall\'s deeper two-layer shadow', () => {
    assert.equal(roomEdge({ scheme: 'dark', painted: true }).shadow, '0px 3px 9px 0px rgba(0,0,0,0.30), 0px 15px 33px 0px rgba(0,0,0,0.22)');
  });

  it('soft-lights the grain at full strength on a room\'s colour', () => {
    assert.deepEqual(roomEdge({ scheme: 'light', painted: true }).grain, { blend: 'soft-light', opacity: 1 });
  });

  it('keeps the grain faint on plain paper: multiplied in light, screened in dark', () => {
    assert.deepEqual(roomEdge({ scheme: 'light', painted: false }).grain, { blend: 'multiply', opacity: 0.1 });
    assert.deepEqual(roomEdge({ scheme: 'dark', painted: false }).grain, { blend: 'screen', opacity: 0.06 });
  });
});
