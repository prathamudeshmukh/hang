import { expect } from '@std/expect';
import { beforeEach, describe, it } from '@std/testing/bdd';
import type { ClaimedItem } from '../../extract/types.ts';
import { type ItemBrand, runBackfill } from './backfill.ts';

const shopItem = (id: string): ClaimedItem => ({ id, userId: 'u1', sourceUrl: `https://shop.test/${id}`, sharedTitle: null });

function readBrand({ id }: ClaimedItem): Promise<string | null> {
  if (id === 'gone') return Promise.reject(new Error('HTTP 404 https://shop.test/gone'));
  return Promise.resolve(id === 'plain' ? null : 'IKEA');
}

describe('runBackfill (brand, #149)', () => {
  let saved: ItemBrand[];
  let lines: string[];
  beforeEach(() => {
    saved = [];
    lines = [];
  });

  const run = (ids: readonly string[], apply: boolean) =>
    runBackfill({
      store: {
        listShopPagesWithoutBrand: () => Promise.resolve(ids.map(shopItem)),
        saveBrand: (brand) => {
          saved.push(brand);
          return Promise.resolve();
        },
      },
      readBrand,
      apply,
      print: (line) => lines.push(line),
    });

  it('saves the brands it finds when applied', async () => {
    await run(['a', 'plain'], true);
    expect(saved).toEqual([{ itemId: 'a', brand: 'IKEA' }]);
  });

  it('writes nothing on a dry run but says what it would save', async () => {
    await run(['a', 'plain'], false);
    expect(saved).toEqual([]);
    expect(lines.at(-1)).toBe('2 shop pages without a brand: 1 found, 1 without (dry run: nothing changed)');
  });

  it('skips a page that fails, printing its id and never its address', async () => {
    await run(['gone', 'a'], true);
    expect(saved.map(({ itemId }) => itemId)).toEqual(['a']);
    expect(lines).toContain('skipped gone: Error');
    expect(lines.join('\n')).not.toContain('shop.test');
  });
});
