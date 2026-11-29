/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shadeStops } from './shadeStops.ts';

describe('shadeStops', () => {
  it('holds the full strength at the bottom edge, then fades to clear above it', () => {
    const stops = shadeStops({ edge: 'bottom', hold: 0.6, opacity: 0.85 });

    assert.deepEqual(stops, [
      { offset: 0, opacity: 0 },
      { offset: 0.4, opacity: 0.85 },
      { offset: 1, opacity: 0.85 },
    ]);
  });

  it('holds at the top edge, then fades to clear below it', () => {
    const stops = shadeStops({ edge: 'top', hold: 0.6, opacity: 0.85 });

    assert.deepEqual(stops, [
      { offset: 0, opacity: 0.85 },
      { offset: 0.6, opacity: 0.85 },
      { offset: 1, opacity: 0 },
    ]);
  });

  it('fades over the whole height with no hold, as the feed has always drawn it', () => {
    const stops = shadeStops({ edge: 'top', hold: 0, opacity: 0.55 });

    assert.deepEqual(stops.map(({ offset }) => offset), [0, 0, 1]);
  });

  it('keeps a hold outside 0..1 inside the shade', () => {
    const stops = shadeStops({ edge: 'bottom', hold: 1.4, opacity: 0.85 });

    assert.equal(stops[1]?.offset, 0);
  });
});
