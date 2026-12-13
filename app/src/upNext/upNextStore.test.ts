/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { eveningNotes, items, upNextPicks, type Item } from '../db/schema.ts';
import { createTestDeps } from '../db/testing/testDb.ts';
import { createUpNextStore } from './upNextStore.ts';

const MORNING = new Date(2026, 11, 7, 9);
const daysAgo = (days: number) => new Date(2026, 11, 7 - days, 9).toISOString();

function setup() {
  const deps = createTestDeps();
  const repo = createItemsRepository(deps);
  const store = createUpNextStore(deps.db, repo);
  const add = (id: string, changes: Partial<Item>) => {
    repo.save({ id, sourceUrl: `https://example.com/${id}` });
    deps.db.update(items).set(changes).where(eq(items.id, id)).run();
  };
  return { deps, repo, store, add };
}

describe('upNextStore', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('keeps the day\'s picks: a second read picks nothing new', () => {
    s.add('warm', { createdAt: daysAgo(2) });
    s.store.settle(MORNING);
    const again = s.store.settle(MORNING);
    assert.deepEqual(again.map(({ itemId, fresh }) => [itemId, fresh]), [['warm', false]]);
  });

  it("hangs the item tonight's evening note names (#124)", () => {
    s.add('warmer', { createdAt: daysAgo(5) });
    s.add('warm', { createdAt: daysAgo(2) });
    s.deps.db.insert(eveningNotes).values({ night: '2026-12-07', itemId: 'warm', slot: 'warm', fireAt: new Date(2026, 11, 7, 20, 30).toISOString() }).run();
    assert.equal(s.store.settle(MORNING)[0]?.itemId, 'warm');
  });

  it('stamps a From the back pick with Up next\'s day', () => {
    s.add('old', { createdAt: daysAgo(200) });
    s.store.settle(MORNING);
    assert.equal(s.repo.getById('old')?.rediscoveredOn, '2026-12-07');
  });

  it('leaves out what was put off with Not now', () => {
    s.add('warm', { createdAt: daysAgo(2) });
    s.repo.notNow('warm', '2026-12-21');
    assert.deepEqual(s.store.settle(MORNING), []);
  });

  it('leaves out what was let go', () => {
    s.add('warm', { createdAt: daysAgo(2) });
    s.repo.archive('warm');
    assert.deepEqual(s.store.settle(MORNING), []);
  });

  it('refills a slot after a Let go, and Undo puts the original back', () => {
    s.add('first', { createdAt: daysAgo(6) });
    s.add('second', { createdAt: daysAgo(2) });
    s.store.settle(MORNING);
    const snapshot = s.store.snapshot(MORNING, 'first');
    s.repo.archive('first');
    assert.equal(s.store.settle(MORNING)[0].itemId, 'second');

    s.repo.bringBack('first');
    if (snapshot) s.store.restore(snapshot);
    assert.equal(s.store.settle(MORNING)[0].itemId, 'first');
  });

  it('gives a From the back refill its old stamp back on Undo', () => {
    s.add('a', { createdAt: daysAgo(200), rediscoveredOn: '2026-01-01' });
    s.add('b', { createdAt: daysAgo(300), rediscoveredOn: '2026-02-01' });
    const [picked] = s.store.settle(MORNING);
    const snapshot = s.store.snapshot(MORNING, picked.itemId);
    s.repo.archive(picked.itemId);
    const [refill] = s.store.settle(MORNING);

    s.repo.bringBack(picked.itemId);
    if (snapshot) s.store.restore(snapshot);
    assert.equal(s.repo.getById(refill.itemId)?.rediscoveredOn, refill.itemId === 'a' ? '2026-01-01' : '2026-02-01');
  });

  it('forgets yesterday\'s picks', () => {
    s.add('warm', { createdAt: daysAgo(2) });
    s.store.settle(MORNING);
    s.store.settle(new Date(2026, 11, 8, 9));
    assert.deepEqual(s.deps.db.select({ day: upNextPicks.day }).from(upNextPicks).all(), [{ day: '2026-12-08' }]);
  });

  it('has nothing to snapshot for an item that isn\'t today\'s pick', () => {
    s.add('warm', { createdAt: daysAgo(2) });
    s.store.settle(MORNING);
    assert.equal(s.store.snapshot(MORNING, 'elsewhere'), null);
  });
});
