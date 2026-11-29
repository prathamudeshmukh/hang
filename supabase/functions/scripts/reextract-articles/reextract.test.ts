import { expect } from '@std/expect';
import { beforeEach, describe, it } from '@std/testing/bdd';
import type { Extracted } from '../../_shared/extraction/types.ts';
import { type ArticleItem, type Change, judge, runReextract } from './reextract.ts';

const articleItem = (id: string, currentText: string | null = 'Old opening.'): ArticleItem => ({
  id,
  userId: 'u1',
  sourceUrl: `https://mag.test/${id}`,
  sharedTitle: null,
  currentText,
});
const asArticle = (text: string): Extracted => ({ kind: 'article', adapter: 'article', url: 'https://mag.test/a', contentHtml: `<p>${text}</p>`, contentText: text });
const SHOP: Extracted = { kind: 'link', adapter: 'shopPage', url: 'https://shop.test/bed' };
const FAILED_FETCH: Extracted = { kind: 'link', adapter: 'generic', url: 'https://mag.test/a' };

describe('judge (#93)', () => {
  it('turns an article that is now a shop page into a link', () => {
    expect(judge(articleItem('a'), SHOP)).toEqual({ kind: 'toLink', itemId: 'a' });
  });

  it('skips an article that only fell back to a plain link, since that is a failed fetch', () => {
    expect(judge(articleItem('a'), FAILED_FETCH)).toEqual({ kind: 'skip', itemId: 'a' });
  });

  it('saves a new opening when the text changed', () => {
    const change = judge(articleItem('a'), asArticle('It makes videos.'));
    expect(change).toMatchObject({ kind: 'saveContent', content: { item_id: 'a', user_id: 'u1', text: 'It makes videos.', word_count: 3 } });
  });

  it('leaves an article whose text is the same', () => {
    expect(judge(articleItem('a', 'Old opening.'), asArticle('Old opening.'))).toEqual({ kind: 'none', itemId: 'a' });
  });

  it('drops the content of an article that has no prose left', () => {
    expect(judge(articleItem('a'), asArticle(''))).toEqual({ kind: 'dropContent', itemId: 'a' });
  });

  it('leaves an article with no prose that never had content', () => {
    expect(judge(articleItem('a', null), asArticle(''))).toEqual({ kind: 'none', itemId: 'a' });
  });
});

describe('runReextract (#93)', () => {
  let applied: Change[];
  let lines: string[];
  beforeEach(() => {
    applied = [];
    lines = [];
  });

  const extracts: Record<string, Extracted | Error> = {
    shop: SHOP,
    readme: asArticle('It makes videos.'),
    same: asArticle('Old opening.'),
    gone: new Error('HTTP 404 https://mag.test/gone'),
  };

  const run = (apply: boolean) =>
    runReextract({
      store: {
        listArticles: () => Promise.resolve(Object.keys(extracts).map((id) => articleItem(id))),
        apply: (change) => {
          applied.push(change);
          return Promise.resolve();
        },
      },
      reextract: (item) => {
        const result = extracts[item.id];
        return result instanceof Error ? Promise.reject(result) : Promise.resolve(result as Extracted);
      },
      apply,
      print: (line) => lines.push(line),
    });

  it('applies only the changes when run with apply', async () => {
    await run(true);
    expect(applied.map((change) => `${change.kind} ${change.itemId}`)).toEqual(['toLink shop', 'saveContent readme']);
  });

  it('writes nothing on a dry run and sums up what it would do', async () => {
    await run(false);
    expect(applied).toEqual([]);
    expect(lines.at(-1)).toBe('4 articles: 1 now link, 1 opening changed, 0 no opening, 1 unchanged, 1 skipped (dry run: nothing changed)');
  });

  it('names a failed item by id and error class, never its address', async () => {
    await run(false);
    expect(lines).toContain('skipped gone: Error');
    expect(lines.join('\n')).not.toContain('https://');
  });
});
