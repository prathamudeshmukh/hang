/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFeedNo, type FeedNoPorts } from './feedNo.ts';

const UNDO = { itemId: 'i1', snapshot: null };

function setup(overrides: Partial<FeedNoPorts> = {}) {
  const calls: string[] = [];
  const ports: FeedNoPorts = {
    letGo: (id) => {
      calls.push(`letGo ${id}`);
      return UNDO;
    },
    bringBack: (id) => {
      calls.push(`bringBack ${id}`);
      return true;
    },
    notNow: (id) => {
      calls.push(`notNow ${id}`);
      return true;
    },
    announce: (words) => calls.push(`announce ${words}`),
    tellUser: (choice) => calls.push(`tell ${choice}`),
    screenReader: () => false,
    pending: { start: () => calls.push('start'), cancel: () => calls.push('cancel') },
    ...overrides,
  };
  return { calls, no: createFeedNo(ports) };
}

const PAGE = { id: 'i1', backTo: 'Recipes' };

describe('createFeedNo (#133)', () => {
  it('lets go, hands back the Undo, and moves on after the pause', () => {
    const { calls, no } = setup();
    assert.equal(no.choose(PAGE, 'letGo'), UNDO);
    assert.deepEqual(calls, ['letGo i1', 'start']);
  });

  it('brings back and puts off the same way, with no Undo', () => {
    const { calls, no } = setup();
    const undos = [no.choose(PAGE, 'bringBack'), no.choose(PAGE, 'notNow')];
    assert.deepEqual([undos, calls], [[null, null], ['bringBack i1', 'start', 'notNow i1', 'start']]);
  });

  it('with TalkBack on, says what happened and stays', () => {
    const { calls, no } = setup({ screenReader: () => true });
    no.choose(PAGE, 'bringBack');
    assert.deepEqual(calls, ['bringBack i1', 'announce Back in Recipes']);
  });

  it('says so and stays when it could not be let go', () => {
    const { calls, no } = setup({ letGo: () => null });
    assert.equal(no.choose(PAGE, 'letGo'), null);
    assert.deepEqual(calls, ['tell letGo']);
  });

  it('stays when it could not be brought back', () => {
    const { calls, no } = setup({ bringBack: () => false });
    no.choose(PAGE, 'bringBack');
    assert.deepEqual(calls, ['tell bringBack']);
  });
});
