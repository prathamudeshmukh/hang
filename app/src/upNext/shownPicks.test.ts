/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shownPicks } from './shownPicks.ts';

const OPEN = { itemId: 'open', opened: true };
const STILL = { itemId: 'still', opened: false };
const picks = [OPEN, STILL];
const ids = (shown: readonly { readonly itemId: string }[]) => shown.map(({ itemId }) => itemId);

describe('shownPicks', () => {
  it('holds an opened pick that was on screen while Home is away', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: true, lastShown: [OPEN, STILL] })), ['open', 'still']);
  });

  it('lets it go once Home is seen again', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: false, lastShown: [OPEN, STILL] })), ['still']);
  });

  it('never brings back a pick opened elsewhere', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: true, lastShown: [STILL] })), ['still']);
  });

  it('holds a pick said no to in the feed, and its refill waits, until Home is seen (#133)', () => {
    const refilled = [{ itemId: 'refill', opened: false }, STILL];
    assert.deepEqual(ids(shownPicks(refilled, { away: true, lastShown: [{ itemId: 'gone', opened: false }, STILL] })), ['gone', 'still']);
  });

  it('draws the picks as they are now, when nothing was on screen yet', () => {
    assert.deepEqual(ids(shownPicks(picks, { away: true, lastShown: [] })), ['still']);
  });
});
