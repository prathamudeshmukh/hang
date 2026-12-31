import { expect } from '@std/expect';
import { beforeEach, describe, it } from '@std/testing/bdd';
import type { PictureRow } from '../../extract/types.ts';
import { BATCH, type PicturedPost, runBackfill, savedMedia } from './backfill.ts';

const post = (id: string, count: number, stored: readonly number[] = []): PicturedPost => ({
  item: { id, userId: 'u1', sourceUrl: `https://x.test/alex/status/${id}`, sharedTitle: null },
  media: Array.from({ length: count }, (_, i) => `https://pbs.twimg.com/${id}-${i}.jpg`),
  storedPositions: stored,
});

describe('runBackfill (item pictures, #64)', () => {
  let saved: PictureRow[][];
  let lines: string[];
  let pauses: number;
  let waiting: string[];
  let asked: string[];
  beforeEach(() => {
    waiting = [];
    asked = [];
    saved = [];
    lines = [];
    pauses = 0;
  });

  const run = (posts: readonly PicturedPost[], apply: boolean) =>
    runBackfill({
      store: {
        listPosts: () => Promise.resolve(posts),
        listWaiting: () => Promise.resolve(waiting),
        askAgain: (ids) => (asked.push(...ids), Promise.resolve()),
        addPictures: (rows) => (saved.push([...rows]), Promise.resolve()),
      },
      pause: () => (pauses += 1, Promise.resolve()),
      apply,
      print: (line) => lines.push(line),
    });

  it('adds the pictures each post is missing', async () => {
    await run([post('a', 3), post('b', 1), post('c', 3, [1])], true);
    expect(saved.flat().map((row) => `${row.item_id}${row.position}`)).toEqual(['a1', 'a2', 'c2']);
  });

  it('writes nothing on a dry run but says what it would add, without addresses', async () => {
    await run([post('a', 3), post('b', 1)], false);
    expect(saved).toEqual([]);
    expect(lines).toEqual(['a: 2 to add', '2 posts with pictures: 2 pictures to add to 1 post (dry run: nothing changed)']);
  });

  it('adds a batch at a time, pausing between them so the media step is not flooded', async () => {
    await run([post('a', BATCH + 2), post('b', BATCH + 1)], true);
    expect(saved.map((rows) => rows.length)).toEqual([BATCH, BATCH, 1]);
    expect(pauses).toBe(2);
  });

  it('leaves out an address that is not one of X’s pictures', async () => {
    const planted = { ...post('a', 1), media: ['https://pbs.twimg.com/a.jpg', 'https://elsewhere.test/b.jpg', 'https://pbs.twimg.com/c.jpg'] };
    await run([planted], true);
    expect(saved.flat().map(({ position }) => position)).toEqual([2]);
  });

  it('reads no pictures from a post of another shape', () => {
    expect([savedMedia({ media: ['a'] }), savedMedia({ media: 'abc' }), savedMedia(null)]).toEqual([['a'], [], []]);
  });

  it('asks again for pictures still without a thumbnail, only when applied', async () => {
    waiting = ['p1', 'p2'];
    await run([], false);
    expect([asked, lines[0]]).toEqual([[], '2 pictures without a thumbnail to ask for again']);
    await run([], true);
    expect(asked).toEqual(['p1', 'p2']);
  });

  it('changes nothing when run again', async () => {
    await run([post('a', 3, [1, 2])], true);
    expect([saved, lines.at(-1)]).toEqual([[], '1 post with pictures: 0 pictures added to 0 posts']);
  });
});
