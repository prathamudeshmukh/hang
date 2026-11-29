/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DROP_DP, hangDelayMs, hangStart, hangStep, printEntry, stripHang } from './stripHang.ts';

describe('stripHang', () => {
  it('has nothing to play the first time the strip is shown', () => {
    assert.equal(stripHang(null, ['a', 'b']), null);
  });

  it('has nothing to play when the strip is as it was', () => {
    assert.equal(stripHang(['a', 'b'], ['a', 'b']), null);
  });

  it('has nothing to play when prints only left', () => {
    assert.equal(stripHang(['a', 'b', 'c'], ['a', 'c']), null);
  });

  it('drops a new print in at the front and moves the others along one place', () => {
    const plan = stripHang(['a', 'b'], ['n', 'a', 'b']);
    assert.deepEqual(printEntry(plan, 'n'), { kind: 'drop', order: 0 });
    assert.deepEqual(printEntry(plan, 'a'), { kind: 'slide', places: -1 });
    assert.deepEqual(printEntry(plan, 'b'), { kind: 'slide', places: -1 });
  });

  it('drops several new prints in turn, front first, and moves the others along once', () => {
    const plan = stripHang(['a'], ['n', 'm', 'a']);
    assert.deepEqual(printEntry(plan, 'm'), { kind: 'drop', order: 1 });
    assert.deepEqual(printEntry(plan, 'a'), { kind: 'slide', places: -2 });
  });

  it('leaves a print that kept its place still', () => {
    const plan = stripHang(['a', 'b', 'c'], ['a', 'n', 'c']);
    assert.equal(printEntry(plan, 'a'), null);
    assert.equal(printEntry(plan, 'c'), null);
  });

  it('has no entry for any print when there is no plan', () => {
    assert.equal(printEntry(null, 'a'), null);
  });
});

describe('hangStart', () => {
  it('starts a new print above its place and unseen', () => {
    assert.deepEqual(hangStart({ kind: 'drop', order: 0 }, 84), { x: 0, y: -DROP_DP, opacity: 0 });
  });

  it('starts a moving print where it hung before', () => {
    assert.deepEqual(hangStart({ kind: 'slide', places: -2 }, 84), { x: -168, y: 0, opacity: 1 });
  });
});

describe('hangDelayMs', () => {
  it('drops new prints in turn, just after the others start moving', () => {
    assert.deepEqual([0, 1, 2].map((order) => hangDelayMs({ kind: 'drop', order })), [80, 125, 170]);
  });

  it('moves the others straight away', () => {
    assert.equal(hangDelayMs({ kind: 'slide', places: -1 }), 0);
  });
});

describe('hangStep', () => {
  const entry = { kind: 'drop', order: 0 } as const;

  it('plays an entry Home can see that has not played yet', () => {
    assert.equal(hangStep({ entry, played: null, play: true }), 'play');
  });

  it('holds a print at its start while Home is out of sight', () => {
    assert.equal(hangStep({ entry, played: null, play: false }), 'wait');
  });

  it('does not play an entry twice when Home comes back into view', () => {
    assert.equal(hangStep({ entry, played: entry, play: true }), 'rest');
  });

  it('puts a print back when its plan went away before anyone saw it', () => {
    assert.equal(hangStep({ entry: null, played: null, play: true, waiting: true }), 'reset');
  });

  it('leaves a print alone when there is nothing to play', () => {
    assert.equal(hangStep({ entry: null, played: null, play: true }), 'rest');
  });
});
