import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { once } from './once.ts';

describe('once', () => {
  it('runs the action on the first call only', () => {
    const calls: string[] = [];
    const leave = once(() => calls.push('left'));
    leave();
    leave();
    assert.deepEqual(calls, ['left']);
  });

  it('does nothing until it is called', () => {
    const calls: string[] = [];
    once(() => calls.push('left'));
    assert.deepEqual(calls, []);
  });

  it('does not run again after the action throws', () => {
    let attempts = 0;
    const leave = once(() => {
      attempts += 1;
      throw new Error('no');
    });
    assert.throws(leave, /no/);
    assert.doesNotThrow(leave);
    assert.equal(attempts, 1);
  });
});
