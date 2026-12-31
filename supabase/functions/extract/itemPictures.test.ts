import { expect } from '@std/expect';
import { describe, it } from '@std/testing/bdd';
import { MAX_PICTURES, toItemPictures } from './itemPictures.ts';
import type { ClaimedItem } from './types.ts';

const ITEM: ClaimedItem = { id: 'i1', userId: 'u1', sourceUrl: 'https://x.test/alex/status/1', sharedTitle: null };
const pictures = (count: number) => Array.from({ length: count }, (_, i) => `https://pbs.test/${i}.jpg`);

describe('toItemPictures (#64)', () => {
  it('gives every picture after the lead a row, at its place in the post', () => {
    expect(toItemPictures(ITEM, pictures(3))).toEqual([
      { item_id: 'i1', user_id: 'u1', position: 1, image_url: 'https://pbs.test/1.jpg' },
      { item_id: 'i1', user_id: 'u1', position: 2, image_url: 'https://pbs.test/2.jpg' },
    ]);
  });

  it('gives none to a post with one picture, or none', () => {
    expect([toItemPictures(ITEM, pictures(1)), toItemPictures(ITEM, [])]).toEqual([[], []]);
  });

  it('stops at the limit, the lead included', () => {
    expect(toItemPictures(ITEM, pictures(MAX_PICTURES + 5)).at(-1)?.position).toBe(MAX_PICTURES - 1);
  });

  it('skips an address the server would refuse, keeping the others in their places', () => {
    const rows = toItemPictures(ITEM, ['https://pbs.test/0.jpg', 'javascript:alert(1)', 'https://pbs.test/2.jpg']);
    expect(rows.map(({ position }) => position)).toEqual([2]);
  });
});
