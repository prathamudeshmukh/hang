/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { itemPictures, items } from '../db/schema.ts';
import { createTestDeps } from '../db/testing/testDb.ts';
import type { HangDb } from '../db/types.ts';
import { createThumbStore, type ThumbStore } from './thumbStore.ts';
import { createThumbSync, type ThumbFilesPort, type ThumbSigner, type ThumbSyncDeps } from './thumbSync.ts';

const uriFor = (thumbPath: string) => `file:///thumbs/${thumbPath.split('/').at(-1)}`;
const pathOf = (id: string) => `u/thumbs/${id}.webp`;
const fileOf = (id: string) => uriFor(pathOf(id));

interface FakeFiles extends ThumbFilesPort {
  readonly onDisk: Set<string>;
  readonly downloads: string[];
  inFlight: number;
  maxInFlight: number;
}

function fakeFiles(failFor: ReadonlySet<string> = new Set()): FakeFiles {
  const files: FakeFiles = {
    onDisk: new Set(),
    downloads: [],
    inFlight: 0,
    maxInFlight: 0,
    uriFor,
    list: () => Promise.resolve([...files.onDisk]),
    download: async (url, uri) => {
      files.inFlight += 1;
      files.maxInFlight = Math.max(files.maxInFlight, files.inFlight);
      await new Promise((resolve) => setTimeout(resolve, 1));
      files.inFlight -= 1;
      if ([...failFor].some((id) => url.includes(id))) throw new Error(`download failed: ${url}`);
      files.downloads.push(uri);
      files.onDisk.add(uri);
    },
    remove: (uri) => (files.onDisk.delete(uri), Promise.resolve()),
  };
  return files;
}

const signer: ThumbSigner = { sign: (paths) => Promise.resolve(new Map(paths.map((path) => [path, `https://signed.test/${path}?token=t`]))) };

function seedReady(db: HangDb, ids: readonly string[]): void {
  ids.forEach((id, i) =>
    db.insert(items).values({ id, sourceUrl: `https://a.test/${id}`, status: 'ready', thumbPath: pathOf(id), createdAt: `2026-11-${10 + i}T00:00:00Z` }).run());
}

describe('thumb sync', () => {
  let db: HangDb;
  let store: ThumbStore;
  let logs: string[];
  const deps = (files: ThumbFilesPort, overrides: Partial<ThumbSyncDeps> = {}): ThumbSyncDeps =>
    ({ store, files, signer, log: (message) => logs.push(message), ...overrides });

  beforeEach(() => {
    db = createTestDeps().db;
    store = createThumbStore(db);
    logs = [];
  });

  it('downloads every missing thumbnail, newest first, at most three at a time', async () => {
    seedReady(db, ['a', 'b', 'c', 'd', 'e']);
    const files = fakeFiles();
    const report = await createThumbSync(deps(files)).run();
    assert.deepEqual(report, { downloaded: 5, failed: 0, removed: 0 });
    assert.deepEqual([files.maxInFlight, files.downloads[0]], [3, fileOf('e')]);
    assert.deepEqual([...store.fileUris().keys()].sort(), ['a', 'b', 'c', 'd', 'e']);
  });

  it('takes a link saved during a long run before the rest of the backlog (#64)', async () => {
    seedReady(db, ['post']);
    const backlog = Array.from({ length: 120 }, (_, i) => `p${i}`);
    backlog.forEach((id, i) => db.insert(itemPictures).values({ id, itemId: 'post', position: i + 1, thumbPath: pathOf(id) }).run());
    const base = fakeFiles();
    let saved = false;
    const files: FakeFiles = {
      ...base,
      download: async (url, uri) => {
        if (!saved) seedReady(db, ['late']);
        saved = true;
        await base.download(url, uri);
      },
    };
    const report = await createThumbSync(deps(files)).run();
    assert.equal(report.downloaded, 122);
    assert.ok(base.downloads.indexOf(fileOf('late')) < 60);
  });

  it('skips a failed download, keeps going, and tries it again next run without logging the url', async () => {
    seedReady(db, ['ok', 'flaky']);
    const first = await createThumbSync(deps(fakeFiles(new Set(['flaky'])))).run();
    const second = await createThumbSync(deps(fakeFiles())).run();
    assert.deepEqual([first, second], [{ downloaded: 1, failed: 1, removed: 0 }, { downloaded: 1, failed: 0, removed: 0 }]);
    assert.equal(logs.some((line) => line.includes('signed.test') || line.includes('a.test')), false);
  });

  it('counts paths the server would not sign as failed', async () => {
    seedReady(db, ['a', 'b']);
    const partial: ThumbSigner = { sign: (paths) => Promise.resolve(new Map(paths.slice(0, 1).map((p) => [p, `https://signed.test/${p}`]))) };
    const report = await createThumbSync(deps(fakeFiles(), { signer: partial })).run();
    assert.deepEqual(report, { downloaded: 1, failed: 1, removed: 0 });
  });

  it('removes files of deleted items and stray files nobody recorded', async () => {
    seedReady(db, ['kept']);
    const files = fakeFiles();
    ['kept', 'purged'].forEach((id) => (store.record({ itemId: id, fileUri: fileOf(id), thumbPath: pathOf(id) }), files.onDisk.add(fileOf(id))));
    files.onDisk.add(fileOf('from-another-account'));
    const report = await createThumbSync(deps(files)).run();
    assert.deepEqual([...files.onDisk], [fileOf('kept')]);
    assert.deepEqual(report, { downloaded: 0, failed: 0, removed: 2 });
  });

  it('fetches a replaced thumbnail into a new file and then removes the old one (#107)', async () => {
    seedReady(db, ['v']);
    const files = fakeFiles();
    store.record({ itemId: 'v', fileUri: fileOf('v'), thumbPath: pathOf('v') });
    files.onDisk.add(fileOf('v'));
    db.update(items).set({ thumbPath: 'u/thumbs/v-abc.webp' }).run();
    await createThumbSync(deps(files)).run();
    assert.deepEqual([...files.onDisk], ['file:///thumbs/v-abc.webp']);
    assert.deepEqual(store.fileUris().get('v'), 'file:///thumbs/v-abc.webp');
  });

  it('keeps showing the old thumbnail when its replacement fails to download', async () => {
    seedReady(db, ['v']);
    const files = fakeFiles(new Set(['v-abc']));
    store.record({ itemId: 'v', fileUri: fileOf('v'), thumbPath: pathOf('v') });
    files.onDisk.add(fileOf('v'));
    db.update(items).set({ thumbPath: 'u/thumbs/v-abc.webp' }).run();
    await createThumbSync(deps(files)).run();
    assert.deepEqual([[...files.onDisk], store.fileUris().get('v')], [[fileOf('v')], fileOf('v')]);
  });

  it('waits for a running download before clearing strays, so a file not yet recorded survives', async () => {
    seedReady(db, ['a']);
    const base = fakeFiles();
    const files: FakeFiles = {
      ...base,
      download: async (_url, uri) => {
        base.onDisk.add(uri);
        await new Promise((resolve) => setTimeout(resolve, 5));
      },
    };
    const thumbs = createThumbSync(deps(files));
    const running = thumbs.run();
    await new Promise((resolve) => setTimeout(resolve, 1));
    await Promise.all([running, thumbs.reconcile()]);
    assert.deepEqual([...files.onDisk], [fileOf('a')]);
  });

  it('runs once at a time; a call during a run gets one follow-up run', async () => {
    seedReady(db, ['a']);
    const files = fakeFiles();
    const thumbs = createThumbSync(deps(files));
    const first = thumbs.run();
    seedReady(db, ['b']);
    const [one, two, three] = await Promise.all([first, thumbs.run(), thumbs.run()]);
    assert.equal(files.downloads.length, 2);
    assert.equal(two, three);
    assert.deepEqual(one.downloaded + two.downloaded, 2);
  });
});
