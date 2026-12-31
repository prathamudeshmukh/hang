import { expect } from '@std/expect';
import { beforeEach, describe, it } from '@std/testing/bdd';
import type { ExtractionResult } from '../_shared/extraction/registry.ts';
import { makeExtractHandler } from './handler.ts';
import type { ClaimedItem, ContentRow, ExtractErrorCode, ItemPatch, ItemStore, LogFields, Logger, PictureRow } from './types.ts';

const SECRET = 'test-secret-value';
const ITEM_ID = '0192f0a1-2b3c-7d4e-8f90-123456789abc';
const CLAIMED: ClaimedItem = { id: ITEM_ID, userId: 'u1', sourceUrl: 'https://blocked.test/p', sharedTitle: 'Shared headline' };

interface Recorder {
  readonly completed: Array<{ id: string; patch: ItemPatch }>;
  readonly contents: ContentRow[];
  readonly pictures: PictureRow[];
  readonly steps: string[];
  readonly failed: Array<{ id: string; code: ExtractErrorCode }>;
  readonly logs: Array<{ level: string; event: string; fields: LogFields }>;
}

interface StoreErrors {
  readonly completeError?: Error;
  readonly picturesError?: Error;
}

function fakeStore(rec: Recorder, claimed: ClaimedItem | null, { completeError, picturesError }: StoreErrors): ItemStore {
  return {
    claim: () => Promise.resolve(claimed),
    saveContent: (content) => {
      rec.contents.push(content);
      return Promise.resolve();
    },
    savePictures: (pictures) => {
      if (picturesError) return Promise.reject(picturesError);
      rec.pictures.push(...pictures);
      rec.steps.push('pictures');
      return Promise.resolve();
    },
    complete: (id, patch) => {
      if (completeError) return Promise.reject(completeError);
      rec.steps.push('ready');
      rec.completed.push({ id, patch });
      return Promise.resolve();
    },
    fail: (id, code) => {
      rec.failed.push({ id, code });
      return Promise.resolve();
    },
  };
}

function fakeLogger(rec: Recorder): Logger {
  const at = (level: string) => (event: string, fields: LogFields) => rec.logs.push({ level, event, fields });
  return { info: at('info'), warn: at('warn'), error: at('error') };
}

const blockedResult: ExtractionResult = {
  extracted: { kind: 'link', adapter: 'generic', url: 'https://blocked.test/p', title: 'Shared headline', siteName: 'blocked.test' },
  errors: [{ adapter: 'article', message: 'HTTP 403' }],
};

const articleResult = {
  kind: 'article', adapter: 'article', url: 'https://mag.test/a', title: 'Hello', contentHtml: '<p>Hello there.</p>', contentText: 'Hello there.',
} as const;

const postResult: ExtractionResult = {
  extracted: {
    kind: 'post', adapter: 'xPost', url: 'https://x.test/alex/status/1', imageUrl: 'https://pbs.test/0.jpg',
    post: { authorName: 'Alex', handle: 'alex', text: 'Two.', mediaUrls: ['https://pbs.test/0.jpg', 'https://pbs.test/1.jpg'] },
  },
  errors: [],
};

function request(body: unknown, secret = SECRET): Request {
  return new Request('http://fn.test/extract', {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('extract handler', () => {
  let rec: Recorder;
  beforeEach(() => {
    rec = { completed: [], contents: [], pictures: [], steps: [], failed: [], logs: [] };
  });

  const handler = (claimed: ClaimedItem | null = CLAIMED, opts: StoreErrors & { result?: ExtractionResult } = {}) =>
    makeExtractHandler({
      secret: SECRET,
      store: fakeStore(rec, claimed, opts),
      extractItem: () => Promise.resolve(opts.result ?? blockedResult),
      log: fakeLogger(rec),
    });

  it('rejects a call without the shared secret', async () => {
    const res = await handler()(request({ item_id: ITEM_ID }, 'wrong-secret'));
    expect(res.status).toBe(401);
    expect(rec.completed).toEqual([]);
  });

  it('rejects a body without a valid item id', async () => {
    const res = await handler()(request({ item_id: 'not-a-uuid' }));
    expect(res.status).toBe(400);
  });

  it('rejects methods other than POST', async () => {
    const res = await handler()(new Request('http://fn.test/extract', { method: 'GET', headers: { authorization: `Bearer ${SECRET}` } }));
    expect(res.status).toBe(405);
  });

  it('does nothing when the item was already claimed, finished or deleted', async () => {
    const res = await handler(null)(request({ item_id: ITEM_ID }));
    expect(res.status).toBe(200);
    expect([rec.completed, rec.failed]).toEqual([[], []]);
  });

  it('completes a claimed item as ready, even when the page was blocked', async () => {
    const res = await handler()(request({ item_id: ITEM_ID }));
    expect(res.status).toBe(200);
    expect(rec.completed[0]?.patch).toMatchObject({ status: 'ready', kind: 'link', title: 'Shared headline' });
  });

  it("saves an article's reader text with the item (#61)", async () => {
    const result: ExtractionResult = { extracted: { ...articleResult }, errors: [] };
    await handler(CLAIMED, { result })(request({ item_id: ITEM_ID }));
    expect(rec.contents).toEqual([{ item_id: ITEM_ID, user_id: 'u1', html: '<p>Hello there.</p>', text: 'Hello there.', word_count: 2 }]);
    expect(rec.completed[0]?.patch.kind).toBe('article');
  });

  it('saves no reader text for a link', async () => {
    await handler()(request({ item_id: ITEM_ID }));
    expect(rec.contents).toEqual([]);
  });

  it("saves a post's pictures after the lead, before it turns ready (#64)", async () => {
    await handler(CLAIMED, { result: postResult })(request({ item_id: ITEM_ID }));
    expect(rec.pictures).toEqual([{ item_id: ITEM_ID, user_id: 'u1', position: 1, image_url: 'https://pbs.test/1.jpg' }]);
    expect(rec.steps).toEqual(['pictures', 'ready']);
  });

  it('never turns a post ready when its pictures could not be saved', async () => {
    await handler(CLAIMED, { result: postResult, picturesError: new Error('db down') })(request({ item_id: ITEM_ID }));
    expect([rec.completed, rec.failed]).toEqual([[], [{ id: ITEM_ID, code: 'internal' }]]);
  });

  it('saves no pictures for a link', async () => {
    await handler()(request({ item_id: ITEM_ID }));
    expect(rec.steps).toEqual(['ready']);
  });

  it('logs adapter errors with the item id and never the url', async () => {
    await handler()(request({ item_id: ITEM_ID }));
    const logged = JSON.stringify(rec.logs);
    expect(logged).toContain(ITEM_ID);
    expect(logged).not.toContain('blocked.test');
  });

  it('marks the item failed with a short code when its own code breaks', async () => {
    const res = await handler(CLAIMED, { completeError: new Error('db down for https://blocked.test/p') })(request({ item_id: ITEM_ID }));
    expect(res.status).toBe(500);
    expect(rec.failed).toEqual([{ id: ITEM_ID, code: 'internal' }]);
    expect(JSON.stringify(rec.logs)).not.toContain('blocked.test');
  });
});
