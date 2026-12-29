/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createCollectionsRepository } from './collectionsRepository.ts';
import { createItemsRepository } from './itemsRepository.ts';
import { createOutboxRepository } from './outboxRepository.ts';
import { createSqliteSyncStore } from './sqliteSyncStore.ts';
import { createTestDeps, T0 } from './testing/testDb.ts';

const NOW = new Date(T0).toISOString();
const URL = 'https://aeon.co/essays/on-boredom';
const A_SECOND_LATER = new Date(T0 + 1000).toISOString();
/** Up next's day, starting at the first test save: an item opened after it was opened today. */
const UP_NEXT_DAY = { day: '2026-11-09', openedBefore: '2026-11-09T10:00:00.000Z' };

function setup() {
  const deps = createTestDeps();
  return {
    clock: deps.clock,
    collections: createCollectionsRepository(deps),
    items: createItemsRepository(deps),
    outbox: createOutboxRepository(deps),
    syncStore: createSqliteSyncStore(deps),
  };
}

describe('collections repository', () => {
  let repo: ReturnType<typeof setup>;
  beforeEach(() => {
    repo = setup();
  });

  it('creates a collection at the end of the list and queues an upsert', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    const created = repo.collections.create({ id: 'c2', name: '  Watch later ' });
    assert.deepEqual(created, { id: 'c2', name: 'Watch later', position: 1, createdAt: NOW });
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { id: 'c2', name: 'Watch later', position: 1, created_at: NOW });
  });

  it('lists collections by position', () => {
    repo.collections.create({ id: 'c1', name: 'B' });
    repo.collections.create({ id: 'c2', name: 'A' });
    assert.deepEqual(repo.collections.list().map((c) => c.id), ['c1', 'c2']);
  });

  it('rejects a blank or too-long name without writing anything', () => {
    assert.throws(() => repo.collections.create({ id: 'c1', name: '   ' }), /name/i);
    assert.throws(() => repo.collections.create({ id: 'c1', name: 'x'.repeat(81) }), /name/i);
    assert.equal(repo.outbox.list().length, 0);
  });

  it('refuses a name already in use, ignoring case and spaces', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    assert.throws(() => repo.collections.create({ id: 'c2', name: ' reading ' }), /already have “Reading”/);
    assert.equal(repo.collections.list().length, 1);
  });

  it('treats composed and decomposed accents as the same name', () => {
    repo.collections.create({ id: 'c1', name: 'Caf\u00e9' });
    assert.throws(() => repo.collections.create({ id: 'c2', name: 'Cafe\u0301' }), /already have/);
  });
});

describe('items repository', () => {
  let repo: ReturnType<typeof setup>;
  beforeEach(() => {
    repo = setup();
  });

  it('saves a share as a pending Inbox item and queues an upsert', () => {
    const item = repo.items.save({ id: 'i1', sourceUrl: URL, sharedTitle: 'On boredom' });
    assert.equal(item.status, 'pending');
    assert.equal(item.collectionId, null);
    assert.deepEqual(repo.outbox.list()[0], {
      ...repo.outbox.list()[0],
      tableName: 'items',
      op: 'upsert',
      payload: { id: 'i1', source_url: URL, shared_title: 'On boredom', collection_id: null, created_at: NOW },
    });
  });

  it('rejects a non-http URL', () => {
    assert.throws(() => repo.items.save({ id: 'i1', sourceUrl: 'javascript:alert(1)' }), /http/);
    assert.equal(repo.outbox.list().length, 0);
  });

  it('files an item into a collection and queues only that field', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.items.file('i1', 'c1');
    assert.equal(repo.items.getById('i1')?.collectionId, 'c1');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { collection_id: 'c1' });
  });

  it('refuses to file into a collection that does not exist', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    assert.throws(() => repo.items.file('i1', 'nope'), /collection nope not found/);
  });

  it('refuses to change an item that does not exist', () => {
    assert.throws(() => repo.items.markRead('nope'), /item nope not found/);
    assert.equal(repo.outbox.list().length, 0);
  });

  it('marks an item read with the current time', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.clock.advance(60_000);
    repo.items.markRead('i1');
    assert.equal(repo.items.getById('i1')?.readAt, '2026-11-09T10:01:00.000Z');
  });

  it('soft-deletes an item: hidden from lists, tombstone queued', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.items.remove('i1');
    assert.deepEqual(repo.items.listInbox(), []);
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { deleted_at: NOW });
  });

  it('lists the Inbox and each collection newest first', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.clock.advance(1000);
    repo.items.save({ id: 'i2', sourceUrl: URL });
    repo.clock.advance(1000);
    repo.items.save({ id: 'i3', sourceUrl: URL, collectionId: 'c1' });
    assert.deepEqual(repo.items.listInbox().map((i) => i.id), ['i2', 'i1']);
    assert.deepEqual(repo.items.listInCollection('c1').map((i) => i.id), ['i3']);
  });

  it('lists the most recent live items across the Inbox and collections', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    ['i1', 'i2', 'i3'].forEach((id) => {
      repo.items.save({ id, sourceUrl: URL, collectionId: id === 'i2' ? 'c1' : null });
      repo.clock.advance(1000);
    });
    repo.items.remove('i3');
    assert.deepEqual(repo.items.listRecent(5).map((i) => i.id), ['i2', 'i1']);
    assert.deepEqual(repo.items.listRecent(1).map((i) => i.id), ['i2']);
  });

  it('reads many live items by id in one go, skipping deleted and unknown ones', () => {
    ['i1', 'i2', 'i3'].forEach((id) => repo.items.save({ id, sourceUrl: URL }));
    repo.items.remove('i2');
    assert.deepEqual(repo.items.listByIds(['i3', 'i2', 'nope', 'i1']).map((i) => i.id).sort(), ['i1', 'i3']);
  });

  it('reads more ids than SQLite takes in one statement', () => {
    const ids = Array.from({ length: 1200 }, (_, n) => `i${n}`);
    ids.forEach((id) => repo.items.save({ id, sourceUrl: URL }));
    assert.equal(repo.items.listByIds(ids).length, 1200);
  });

  it('counts live items per collection, with the Inbox under null', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    ['i1', 'i2', 'i3', 'i4'].forEach((id, n) => repo.items.save({ id, sourceUrl: URL, collectionId: n < 2 ? 'c1' : null }));
    repo.items.remove('i4');
    assert.deepEqual(repo.items.countByCollection(), new Map([[null, 1], ['c1', 2]]));
  });

  it('gives each collection its newest live item, leaving out the Inbox (#106)', () => {
    repo.collections.create({ id: 'c1', name: 'Reading' });
    repo.items.save({ id: 'older', sourceUrl: URL, sharedTitle: 'Older', collectionId: 'c1' });
    repo.clock.advance(1000);
    repo.items.save({ id: 'newer', sourceUrl: URL, sharedTitle: 'Newer', collectionId: 'c1' });
    repo.clock.advance(1000);
    repo.items.save({ id: 'removed', sourceUrl: URL, collectionId: 'c1' });
    repo.items.save({ id: 'unsorted', sourceUrl: URL });
    repo.items.remove('removed');
    const newest = repo.items.newestByCollection();
    assert.deepEqual([...newest.keys()], ['c1']);
    assert.equal(newest.get('c1')?.sharedTitle, 'Newer');
  });

  it('has no counts on a new device', () => {
    assert.equal(repo.items.countByCollection().size, 0);
  });

  it('breaks same-millisecond ties by the time-ordered id, newest first', () => {
    repo.items.save({ id: '01a1-a', sourceUrl: URL });
    repo.items.save({ id: '01a1-b', sourceUrl: URL });
    assert.deepEqual(repo.items.listRecent(5).map((i) => i.id), ['01a1-b', '01a1-a']);
  });

  it('records when an item was opened and queues only that field', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.clock.advance(60_000);
    repo.items.markOpened('i1');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { last_opened_at: '2026-11-09T10:01:00.000Z' });
  });

  it('stamps the day an item was rediscovered', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.items.markRediscovered('i1', '2026-11-12');
    assert.equal(repo.items.getById('i1')?.rediscoveredOn, '2026-11-12');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { rediscovered_on: '2026-11-12' });
  });

  it('refuses a malformed rediscovered day without writing anything', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    assert.throws(() => repo.items.markRediscovered('i1', '12/11/2026'), /not a day/);
    assert.equal(repo.outbox.list().length, 1);
  });

  it('lists only live items Up next may show today (#132)', () => {
    ['candidate', 'gone', 'opened', 'notNow', 'notNowOver'].forEach((id) => repo.items.save({ id, sourceUrl: URL }));
    repo.items.remove('gone');
    repo.clock.advance(60_000);
    repo.items.markOpened('opened');
    repo.items.notNow('notNow', '2026-11-10');
    repo.items.notNow('notNowOver', '2026-11-09');
    assert.deepEqual(repo.items.listUpNextCandidates(UP_NEXT_DAY).map((i) => i.id).sort(), ['candidate', 'notNowOver']);
  });

  it('lists what an evening note may name up to its last night, with the day Not now ends (#124)', () => {
    ['candidate', 'opened', 'notNowLater', 'notNowTooLong'].forEach((id) => repo.items.save({ id, sourceUrl: URL }));
    repo.clock.advance(60_000);
    repo.items.markOpened('opened');
    repo.items.notNow('notNowLater', '2026-11-12');
    repo.items.notNow('notNowTooLong', '2026-11-30');
    const listed = repo.items.listEveningCandidates({ until: '2026-11-16', openedBefore: UP_NEXT_DAY.openedBefore });
    assert.deepEqual(listed.map(({ id, notNowUntil }) => [id, notNowUntil]).sort(), [['candidate', null], ['notNowLater', '2026-11-12']]);
  });

  it('counts a server timestamp opened before the day as not opened today', () => {
    repo.items.save({ id: 'yesterday', sourceUrl: URL });
    repo.clock.advance(60_000);
    repo.items.markOpened('yesterday');
    const later = { day: '2026-11-10', openedBefore: '2026-11-10T04:00:00.000000+00:00' };
    assert.deepEqual(repo.items.listUpNextCandidates(later).map((i) => i.id), ['yesterday']);
  });

  it('puts a refill\'s old stamp back, or clears it', () => {
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.items.markRediscovered('i1', '2026-11-12');
    repo.items.restoreRediscovered('i1', null);
    assert.equal(repo.items.getById('i1')?.rediscoveredOn, null);
  });
});

describe('letting go and not now (#131)', () => {
  let repo: ReturnType<typeof setup>;
  beforeEach(() => {
    repo = setup();
    repo.collections.create({ id: 'c1', name: 'Reading' });
    repo.items.save({ id: 'kept', sourceUrl: URL, collectionId: 'c1' });
    repo.clock.advance(1000);
    repo.items.save({ id: 'filed', sourceUrl: URL, collectionId: 'c1' });
    repo.items.save({ id: 'unsorted', sourceUrl: URL });
  });

  it('archives an item and queues only archived_at', () => {
    repo.items.archive('filed');
    assert.equal(repo.items.getById('filed')?.archivedAt, A_SECOND_LATER);
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { archived_at: A_SECOND_LATER });
  });

  it('keeps an archived item in its room, but off every wall list', () => {
    ['filed', 'unsorted'].forEach((id) => repo.items.archive(id));
    assert.equal(repo.items.getById('filed')?.collectionId, 'c1');
    assert.deepEqual(repo.items.listInCollection('c1').map((i) => i.id), ['kept']);
    assert.deepEqual(repo.items.listInbox(), []);
  });

  it('leaves archived items out of the strip, the counts and the newest per room', () => {
    repo.items.archive('filed');
    repo.items.archive('unsorted');
    assert.deepEqual(repo.items.listRecent(5).map((i) => i.id), ['kept']);
    assert.deepEqual(repo.items.countByCollection(), new Map([['c1', 1]]));
    assert.equal(repo.items.newestByCollection().get('c1')?.createdAt, NOW);
  });

  it('leaves an archived item out of Up next', () => {
    repo.items.archive('kept');
    assert.deepEqual(repo.items.listUpNextCandidates(UP_NEXT_DAY).map((i) => i.id).sort(), ['filed', 'unsorted']);
  });

  it('brings an archived item back where it was', () => {
    repo.items.archive('filed');
    repo.items.bringBack('filed');
    assert.equal(repo.items.listInCollection('c1').length, 2);
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { archived_at: null });
  });

  it('sets not now until a day and queues only that field', () => {
    repo.items.notNow('kept', '2026-11-23');
    assert.equal(repo.items.getById('kept')?.notNowUntil, '2026-11-23');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { not_now_until: '2026-11-23' });
  });

  it('refuses a malformed not-now day without writing anything', () => {
    const queued = repo.outbox.list().length;
    assert.throws(() => repo.items.notNow('kept', 'in two weeks'), /not a day/);
    assert.equal(repo.outbox.list().length, queued);
  });

  it('refuses to archive an item that does not exist', () => {
    assert.throws(() => repo.items.archive('nope'), /item nope not found/);
  });

  it('starts every item not carried on', () => {
    assert.equal(repo.items.getById('kept')?.carryOn, false);
  });

  it('reads carry_on pulled from the server as a boolean', () => {
    const row = { id: 'pulled', source_url: URL, created_at: NOW, updated_at: NOW, carry_on: true };
    repo.syncStore.applyPulled('items', { rows: [row], cursor: { updatedAt: NOW, id: 'pulled' } });
    assert.equal(repo.items.getById('pulled')?.carryOn, true);
  });

  it('lists what was let go, the latest let go first (#133)', () => {
    repo.items.archive('kept');
    repo.clock.advance(1000);
    repo.items.archive('unsorted');
    assert.deepEqual(repo.items.listLetGo().map((i) => i.id), ['unsorted', 'kept']);
  });

  it('counts what was let go, and nothing on the wall or deleted', () => {
    ['kept', 'filed'].forEach((id) => repo.items.archive(id));
    repo.items.remove('filed');
    assert.equal(repo.items.countLetGo(), 1);
  });

  it('brings an item back to the Inbox when its room is gone (#133)', () => {
    repo.items.archive('filed');
    const gone = { id: 'c1', name: 'Reading', position: 0, created_at: NOW, updated_at: NOW, deleted_at: NOW };
    repo.syncStore.applyPulled('collections', { rows: [gone], cursor: { updatedAt: NOW, id: 'c1' } });
    repo.items.bringBack('filed');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { archived_at: null, collection_id: null });
  });

  it('leaves an item that was never let go alone, queueing nothing', () => {
    const queued = repo.outbox.list().length;
    repo.items.bringBack('kept');
    assert.equal(repo.outbox.list().length, queued);
  });

  it('refuses to bring back an item that does not exist', () => {
    assert.throws(() => repo.items.bringBack('nope'), /item nope not found/);
  });

  it('still hands an item let go to the feed and to duplicate-share checks', () => {
    repo.items.archive('filed');
    assert.deepEqual(repo.items.listByIds(['filed']).map((i) => i.id), ['filed']);
    assert.ok(repo.items.listLinks().some((link) => link.id === 'filed'));
  });
});

describe('carry on (#123)', () => {
  let repo: ReturnType<typeof setup>;
  beforeEach(() => {
    repo = setup();
    repo.items.save({ id: 'i1', sourceUrl: URL });
    repo.clock.advance(1000);
  });

  it('carries an item on and queues only carry_on', () => {
    repo.items.carryOn('i1');
    assert.equal(repo.items.getById('i1')?.carryOn, true);
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { carry_on: true });
  });

  it('finishes an item: read now, no longer carried on', () => {
    repo.items.carryOn('i1');
    repo.items.finish('i1');
    assert.deepEqual([repo.items.getById('i1')?.readAt, repo.items.getById('i1')?.carryOn], [A_SECOND_LATER, false]);
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { read_at: A_SECOND_LATER, carry_on: false });
  });

  it('refuses to finish or carry on an item that does not exist', () => {
    assert.throws(() => repo.items.finish('nope'), /item nope not found/);
    assert.throws(() => repo.items.carryOn('nope'), /item nope not found/);
  });
});

describe('rename (#101)', () => {
  let repo: ReturnType<typeof setup>;
  beforeEach(() => {
    repo = setup();
    repo.items.save({ id: 'i1', sourceUrl: URL, sharedTitle: 'On boredom' });
  });

  it('stores the new name and queues only user_title', () => {
    repo.items.rename('i1', '  Boredom, by Aeon ');
    assert.equal(repo.items.getById('i1')?.userTitle, 'Boredom, by Aeon');
    assert.deepEqual(repo.outbox.list().at(-1)?.payload, { user_title: 'Boredom, by Aeon' });
  });

  it('goes back to the original when the name is cleared or matches it', () => {
    repo.items.rename('i1', 'Mine');
    repo.items.rename('i1', 'On boredom');
    assert.equal(repo.items.getById('i1')?.userTitle, null);
  });

  it('refuses to rename an item that does not exist', () => {
    assert.throws(() => repo.items.rename('nope', 'Name'), /item nope not found/);
  });
});
