/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shownPicks } from './shownPicks.ts';

const picks = [
  { itemId: 'open', opened: true },
  { itemId: 'still', opened: false },
];
const ids = (shown: readonly { readonly itemId: string }[]) => shown.map(({ itemId }) => itemId);

describe('shownPicks', () => {
  it('holds an opened pick that was on screen while Home is away', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: true, lastShown: new Set(['open', 'still']) })), ['open', 'still']);
  });

  it('lets it go once Home is seen again', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: false, lastShown: new Set(['open', 'still']) })), ['still']);
  });

  it('never brings back a pick opened elsewhere', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: true, lastShown: new Set(['still']) })), ['still']);
  });
});
