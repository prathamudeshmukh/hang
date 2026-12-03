/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPendingAdvance } from './pendingAdvance.ts';

function setup() {
  const calls: string[] = [];
  const timers: { ms: number; run: () => void; cancelled: boolean }[] = [];
  const pending = createPendingAdvance({
    wait: (ms, run) => {
      const timer = { ms, run, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    advance: () => calls.push('advance'),
    pauseMs: 400,
  });
  const fire = () => timers.filter(({ cancelled }) => !cancelled).forEach(({ run }) => run());
  return { calls, timers, pending, fire };
}

describe('createPendingAdvance (#91)', () => {
  it('moves on once the pause is over', () => {
    const { calls, timers, pending, fire } = setup();
    pending.start();
    fire();
    assert.deepEqual([timers[0]?.ms, calls], [400, ['advance']]);
  });

  it('does not move on when cancelled during the pause (a swipe)', () => {
    const { calls, pending, fire } = setup();
    pending.start();
    pending.cancel();
    fire();
    assert.deepEqual(calls, []);
  });

  it('restarts the pause when filed again, and moves on once', () => {
    const { calls, pending, fire } = setup();
    pending.start();
    pending.start();
    fire();
    assert.deepEqual(calls, ['advance']);
  });
});
