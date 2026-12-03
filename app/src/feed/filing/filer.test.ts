/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CreateOutcome } from '../../collections/createCollection.ts';
import { createFiler, type FilerPorts } from './filer.ts';

function setup(overrides: Partial<FilerPorts> = {}) {
  const calls: string[] = [];
  const ports: FilerPorts = {
    move: ({ to }) => {
      calls.push(`move ${to}`);
      return true;
    },
    announce: (to) => calls.push(`announce ${to}`),
    screenReader: () => false,
    pending: { start: () => calls.push('start'), cancel: () => calls.push('cancel') },
    createCollection: (name): CreateOutcome => ({ kind: 'created', choice: { id: 'new', name } }),
    syncNow: () => calls.push('sync'),
    ...overrides,
  };
  return { calls, filer: createFiler(ports) };
}

const loose = { id: 'i1', placeId: null };
const hung = { id: 'i1', placeId: 'c1' };

describe('createFiler (#91)', () => {
  it('files, then starts the pause before the next page', () => {
    const { calls, filer } = setup();
    filer.file(loose, 'c1');
    assert.deepEqual(calls, ['move c1', 'start']);
  });

  it('un-files and stays, cancelling a pause a tap before started', () => {
    const { calls, filer } = setup();
    filer.file(hung, null);
    assert.deepEqual(calls, ['move null', 'cancel']);
  });

  it('with TalkBack on, says where it went and stays', () => {
    const { calls, filer } = setup({ screenReader: () => true });
    filer.file(loose, 'c1');
    assert.deepEqual(calls, ['move c1', 'announce c1', 'cancel']);
  });

  it('does not move on when the move failed', () => {
    const { calls, filer } = setup({ move: () => false });
    filer.file(loose, 'c1');
    assert.deepEqual(calls, []);
  });

  it('does nothing on the chip it already hangs on', () => {
    const { calls, filer } = setup();
    filer.file(hung, 'c1');
    assert.deepEqual(calls, []);
  });

  it('+ New creates, files into it and syncs', () => {
    const { calls, filer } = setup();
    const outcome = filer.create(loose, 'Furniture');
    assert.deepEqual([outcome.kind, calls], ['created', ['move new', 'start', 'sync']]);
  });

  it('+ New with a refused name files nothing', () => {
    const { calls, filer } = setup({ createCollection: () => ({ kind: 'invalid', message: 'taken' }) });
    const outcome = filer.create(loose, 'Furniture');
    assert.deepEqual([outcome.kind, calls], ['invalid', []]);
  });
});
