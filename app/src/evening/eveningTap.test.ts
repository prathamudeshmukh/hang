/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTapInbox, tapStep, TAP_FRESH_MS } from './eveningTap.ts';

describe('tapStep', () => {
  const tap = { itemId: 'b', at: 1_000 };
  const ready = { shownIds: ['a', 'b'], away: false, arrived: true, now: 2_000 };

  it('opens the named card once Home is on screen and has arrived', () => {
    assert.equal(tapStep(tap, ready), 'open');
  });

  it('waits while Home is covered or still arriving', () => {
    assert.deepEqual([tapStep(tap, { ...ready, away: true }), tapStep(tap, { ...ready, arrived: false })], ['wait', 'wait']);
  });

  it('lets the tap go, leaving you on Home, when the item is no longer up next', () => {
    assert.equal(tapStep({ ...tap, itemId: 'gone' }, ready), 'drop');
  });

  it('lets a stale tap go, so a later visit to Home never flies off on its own', () => {
    assert.equal(tapStep(tap, { ...ready, away: true, now: tap.at + TAP_FRESH_MS + 1 }), 'drop');
  });

  it('does nothing without a tap', () => {
    assert.equal(tapStep(null, ready), 'idle');
  });
});

describe('createTapInbox', () => {
  it('holds the latest tap until it is taken', () => {
    const inbox = createTapInbox(() => 5);
    inbox.put('a');
    inbox.put('b');
    assert.deepEqual([inbox.take(), inbox.take()], [{ itemId: 'b', at: 5 }, null]);
  });

  it('tells its listeners about a tap', () => {
    const inbox = createTapInbox(() => 5);
    const heard: (string | undefined)[] = [];
    inbox.subscribe(() => heard.push(inbox.peek()?.itemId));
    inbox.put('a');
    assert.deepEqual(heard, ['a']);
  });
});
