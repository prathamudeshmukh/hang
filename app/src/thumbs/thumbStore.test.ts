/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { itemPictures, items, thumbFiles, type ItemKind, type ItemStatus } from '../db/schema.ts';
import { createTestDeps } from '../db/testing/testDb.ts';
import type { HangDb } from '../db/types.ts';
import { createThumbStore, type ThumbStore } from './thumbStore.ts';

interface Seed {
  readonly id: string;
  readonly createdAt: string;
  readonly status?: ItemStatus;
  readonly thumbPath?: string | null;
  readonly deletedAt?: string | null;
  readonly collectionId?: string | null;
  readonly kind?: ItemKind | null;
  readonly imageUrl?: string | null;
  readonly archivedAt?: string | null;
}

function seed(db: HangDb, { id, createdAt, status = 'ready', thumbPath = `u/thumbs/${id}.webp`, deletedAt = null, collectionId = null, kind = null, imageUrl = `https://a.test/${id}.jpg`, archivedAt = null }: Seed): void {
  db.insert(items).values({ id, sourceUrl: `https://a.test/${id}`, status, thumbPath, createdAt, deletedAt, collectionId, kind, imageUrl, archivedAt }).run();
}

const recordFile = (store: ThumbStore, itemId: string, thumbPath = `u/thumbs/${itemId}.webp`) =>
  store.record({ itemId, fileUri: `file:///thumbs/${itemId}.webp`, thumbPath });

describe('thumb store', () => {
  let db: HangDb;
  let store: ThumbStore;
  beforeEach(() => {
    db = createTestDeps().db;
    store = createThumbStore(db);
  });

  it('lists ready, live items with a thumbnail and no file yet, newest first', () => {
    seed(db, { id: 'old', createdAt: '2026-11-01T00:00:00Z' });
    seed(db, { id: 'new', createdAt: '2026-11-10T00:00:00Z' });
    seed(db, { id: 'done', createdAt: '2026-11-05T00:00:00Z' });
    [{ id: 'pending', status: 'pending' as const }, { id: 'noThumb', thumbPath: null }, { id: 'gone', deletedAt: '2026-11-11T00:00:00Z' }]
      .forEach((extra) => seed(db, { createdAt: '2026-11-12T00:00:00Z', ...extra }));
    recordFile(store, 'done');
    assert.deepEqual(store.missing(), [
      { itemId: 'new', thumbPath: 'u/thumbs/new.webp', fileUri: null },
      { itemId: 'old', thumbPath: 'u/thumbs/old.webp', fileUri: null },
    ]);
  });

  it('lists an item again when the server made it a new thumbnail, with the file it replaces (#107)', () => {
    seed(db, { id: 'same', createdAt: '2026-11-01T00:00:00Z' });
    seed(db, { id: 'replaced', createdAt: '2026-11-02T00:00:00Z', thumbPath: 'u/thumbs/replaced-abc.webp' });
    ['same', 'replaced'].forEach((id) => recordFile(store, id));
    assert.deepEqual(store.missing(), [
      { itemId: 'replaced', thumbPath: 'u/thumbs/replaced-abc.webp', fileUri: 'file:///thumbs/replaced.webp' },
    ]);
  });

  it('lists a file recorded before paths were kept, so it is fetched once more', () => {
    seed(db, { id: 'a', createdAt: '2026-11-01T00:00:00Z' });
    db.insert(thumbFiles).values({ itemId: 'a', fileUri: 'file:///thumbs/a.webp', thumbPath: null }).run();
    assert.deepEqual(store.missing().map(({ itemId }) => itemId), ['a']);
  });

  it('gives the lists the file of each live item that has one', () => {
    seed(db, { id: 'a', createdAt: '2026-11-01T00:00:00Z' });
    recordFile(store, 'a');
    assert.deepEqual([...store.fileUris()], [['a', 'file:///thumbs/a.webp']]);
  });

  it('gives each collection its newest live pictures, newest first, up to the limit (#106)', () => {
    seed(db, { id: 'oldest', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1' });
    seed(db, { id: 'older', createdAt: '2026-11-02T00:00:00Z', collectionId: 'c1' });
    seed(db, { id: 'newer', createdAt: '2026-11-05T00:00:00Z', collectionId: 'c1' });
    seed(db, { id: 'newestNoFile', createdAt: '2026-11-09T00:00:00Z', collectionId: 'c1' });
    seed(db, { id: 'gone', createdAt: '2026-11-10T00:00:00Z', collectionId: 'c1', deletedAt: '2026-11-11T00:00:00Z' });
    ['oldest', 'older', 'newer', 'gone'].forEach((id) => recordFile(store, id));
    assert.deepEqual([...store.picturesByCollection(2)], [['c1', ['file:///thumbs/newer.webp', 'file:///thumbs/older.webp']]]);
  });

  it('gives photos, videos and posts before cards, newest first within each (#117)', () => {
    seed(db, { id: 'oldPhoto', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1', kind: 'image' });
    seed(db, { id: 'video', createdAt: '2026-11-02T00:00:00Z', collectionId: 'c1', kind: 'video' });
    seed(db, { id: 'newCard', createdAt: '2026-11-09T00:00:00Z', collectionId: 'c1', kind: 'article' });
    seed(db, { id: 'olderCard', createdAt: '2026-11-03T00:00:00Z', collectionId: 'c1', kind: 'link' });
    ['oldPhoto', 'video', 'newCard', 'olderCard'].forEach((id) => recordFile(store, id));
    assert.deepEqual(store.picturesByCollection(3).get('c1'), ['file:///thumbs/video.webp', 'file:///thumbs/oldPhoto.webp', 'file:///thumbs/newCard.webp']);
  });

  it('gives the same picture saved twice once, from its newest item (#117)', () => {
    seed(db, { id: 'first', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1', imageUrl: 'https://a.test/card.png' });
    seed(db, { id: 'again', createdAt: '2026-11-02T00:00:00Z', collectionId: 'c1', imageUrl: 'https://a.test/card.png' });
    seed(db, { id: 'other', createdAt: '2026-10-01T00:00:00Z', collectionId: 'c1' });
    ['first', 'again', 'other'].forEach((id) => recordFile(store, id));
    assert.deepEqual(store.picturesByCollection(3).get('c1'), ['file:///thumbs/again.webp', 'file:///thumbs/other.webp']);
  });

  it('keeps a picture saved as a photo and again as a card in the photo\'s rank (#117)', () => {
    seed(db, { id: 'photo', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1', kind: 'image', imageUrl: 'https://a.test/p.jpg' });
    seed(db, { id: 'card', createdAt: '2026-11-02T00:00:00Z', collectionId: 'c1', kind: 'link' });
    seed(db, { id: 'asCard', createdAt: '2026-11-03T00:00:00Z', collectionId: 'c1', kind: 'link', imageUrl: 'https://a.test/p.jpg' });
    ['photo', 'card', 'asCard'].forEach((id) => recordFile(store, id));
    assert.deepEqual(store.picturesByCollection(3).get('c1'), ['file:///thumbs/photo.webp', 'file:///thumbs/card.webp']);
  });

  it('keeps fetching and keeping the thumbnails of items let go, for the way back (#131)', () => {
    seed(db, { id: 'fetched', createdAt: '2026-11-01T00:00:00Z', archivedAt: '2026-11-11T00:00:00Z' });
    seed(db, { id: 'unfetched', createdAt: '2026-11-02T00:00:00Z', archivedAt: '2026-11-11T00:00:00Z' });
    recordFile(store, 'fetched');
    assert.deepEqual(store.missing().map(({ itemId }) => itemId), ['unfetched']);
    assert.deepEqual(store.stale(), []);
  });

  it('leaves items let go out of a room\'s pictures (#131)', () => {
    seed(db, { id: 'kept', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1' });
    seed(db, { id: 'letGo', createdAt: '2026-11-02T00:00:00Z', collectionId: 'c1', archivedAt: '2026-11-11T00:00:00Z' });
    ['kept', 'letGo'].forEach((id) => recordFile(store, id));
    assert.deepEqual(store.picturesByCollection(3).get('c1'), ['file:///thumbs/kept.webp']);
  });

  describe('a post’s further pictures (#64)', () => {
    const addPicture = (id: string, itemId: string, position: number, thumbPath: string | null = `u/thumbs/${id}.webp`) =>
      db.insert(itemPictures).values({ id, itemId, position, thumbPath }).run();

    it('are listed after every lead, newest post first, in posting order', () => {
      seed(db, { id: 'old', createdAt: '2026-11-01T00:00:00Z' });
      seed(db, { id: 'new', createdAt: '2026-11-10T00:00:00Z' });
      addPicture('old1', 'old', 1);
      addPicture('new2', 'new', 2);
      addPicture('new1', 'new', 1);
      addPicture('unmade', 'new', 3, null);
      assert.deepEqual(store.missing().map(({ itemId }) => itemId), ['new', 'old', 'new1', 'new2', 'old1']);
    });

    it('are kept while their row is, never listed again, and stale once it goes', () => {
      seed(db, { id: 'post', createdAt: '2026-11-01T00:00:00Z' });
      addPicture('p1', 'post', 1);
      ['post', 'p1'].forEach((id) => recordFile(store, id));
      assert.deepEqual([store.missing(), store.stale()], [[], []]);
      db.delete(itemPictures).run();
      assert.deepEqual(store.stale().map(({ itemId }) => itemId), ['p1']);
    });

    it('are not downloaded once their post is deleted, and never stand for it in a room', () => {
      seed(db, { id: 'gone', createdAt: '2026-11-01T00:00:00Z', deletedAt: '2026-11-02T00:00:00Z' });
      seed(db, { id: 'post', createdAt: '2026-11-01T00:00:00Z', collectionId: 'c1' });
      addPicture('g1', 'gone', 1);
      addPicture('p1', 'post', 1);
      ['post', 'p1'].forEach((id) => recordFile(store, id));
      assert.deepEqual(store.missing(), []);
      assert.deepEqual(store.picturesByCollection(3).get('c1'), ['file:///thumbs/post.webp']);
    });
  });

  it('gives Inbox items no pictures', () => {
    seed(db, { id: 'a', createdAt: '2026-11-01T00:00:00Z' });
    recordFile(store, 'a');
    assert.equal(store.picturesByCollection(3).size, 0);
  });

  it('finds files whose item was deleted or purged, and forgets them', () => {
    seed(db, { id: 'kept', createdAt: '2026-11-01T00:00:00Z' });
    seed(db, { id: 'tombstoned', createdAt: '2026-11-01T00:00:00Z', deletedAt: '2026-11-11T00:00:00Z' });
    ['kept', 'tombstoned', 'purged'].forEach((id) => recordFile(store, id));
    const stale = store.stale();
    store.forget(stale.map(({ itemId }) => itemId));
    assert.deepEqual(stale.map(({ itemId }) => itemId).sort(), ['purged', 'tombstoned']);
    assert.deepEqual(store.all().map(({ itemId }) => itemId), ['kept']);
  });
});
