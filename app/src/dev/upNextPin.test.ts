/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { outbox } from '../db/schema.ts';
import { createTestDeps, T0 } from '../db/testing/testDb.ts';
import { createUpNextStore } from '../upNext/upNextStore.ts';
import { pinStillWarm } from './upNextPin.ts';

function setup() {
  const deps = createTestDeps();
  const repo = createItemsRepository(deps);
  const share = (id: string) => {
    repo.save({ id, sourceUrl: `https://example.com/${id}` });
    deps.clock.advance(1000);
  };
  return { deps, repo, share, store: createUpNextStore(deps.db, repo) };
}

describe('pinStillWarm', () => {
  it('makes the newest item today\'s Still warm pick, even once opened', () => {
    const { deps, repo, share, store } = setup();
    share('older');
    share('run');
    repo.markOpened('run');
    const now = new Date(T0 + 5000);

    assert.equal(pinStillWarm(deps.db, now), 'run');
    assert.deepEqual(store.settle(now).map(({ slot, itemId }) => [slot, itemId])[0], ['warm', 'run']);
  });

  it('stays on this device: nothing is queued for the server', () => {
    const { deps, share } = setup();
    share('run');
    const queued = deps.db.select().from(outbox).all().length;
    pinStillWarm(deps.db, new Date(T0));
    assert.equal(deps.db.select().from(outbox).all().length, queued);
  });

  it('does nothing on an empty wall', () => {
    assert.equal(pinStillWarm(setup().deps.db, new Date(T0)), null);
  });
});
