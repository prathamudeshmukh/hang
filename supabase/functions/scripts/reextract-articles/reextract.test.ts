import { expect } from '@std/expect';
import { beforeEach, describe, it } from '@std/testing/bdd';
import type { Extracted } from '../../_shared/extraction/types.ts';
import { type ArticleItem, type Change, judge, runReextract } from './reextract.ts';

const articleItem = (id: string, currentText: string | null = 'It makes videos.'): ArticleItem => ({
  id,
  userId: 'u1',
  sourceUrl: `https://mag.test/${id}`,
  sharedTitle: null,
  currentText,
});
const ARTICLE: Extracted = { kind: 'article', adapter: 'article', url: 'https://mag.test/a', contentText: 'Whatever the page says today.' };
const SHOP: Extracted = { kind: 'link', adapter: 'shopPage', url: 'https://shop.test/bed' };
const FAILED_FETCH: Extracted = { kind: 'link', adapter: 'generic', url: 'https://mag.test/a' };
const TOC_FIRST = 'An open-source studio\n\nInstall · Agents · Community\n\nIt makes videos.\n\nSetup';

describe('judge (#93)', () => {
  it('turns an article that is now a shop page into a link', () => {
    expect(judge(articleItem('a'), SHOP)).toEqual({ kind: 'toLink', itemId: 'a' });
  });

  it('trims the stored opening, never taking the text the page has today', () => {
    expect(judge(articleItem('a', TOC_FIRST), ARTICLE)).toEqual({ kind: 'trimText', itemId: 'a', text: 'It makes videos.\n\nSetup', wordCount: 4 });
  });

  it('still trims the stored opening when the page could not be fetched', () => {
    expect(judge(articleItem('a', TOC_FIRST), FAILED_FETCH)).toMatchObject({ kind: 'trimText', text: 'It makes videos.\n\nSetup' });
  });

  it('leaves an article whose opening is already a sentence', () => {
    expect(judge(articleItem('a', 'It makes videos.\n\nSetup'), ARTICLE)).toEqual({ kind: 'none', itemId: 'a' });
  });

  it('drops the content of an article with no prose', () => {
    expect(judge(articleItem('a', 'Looks Gallery\n\nShowing 6 of 12 images'), ARTICLE)).toEqual({ kind: 'dropContent', itemId: 'a' });
  });

  it('leaves an article that never had content', () => {
    expect(judge(articleItem('a', null), ARTICLE)).toEqual({ kind: 'none', itemId: 'a' });
  });
});

describe('runReextract (#93)', () => {
  let applied: Change[];
  let lines: string[];
  beforeEach(() => {
    applied = [];
    lines = [];
  });

  const items = [articleItem('shop'), articleItem('readme', TOC_FIRST), articleItem('fine'), articleItem('blocked'), articleItem('gone')];
  const extracts: Record<string, Extracted | Error> = {
    shop: SHOP,
    readme: ARTICLE,
    fine: ARTICLE,
    blocked: FAILED_FETCH,
    gone: new Error('HTTP 404 https://mag.test/gone'),
  };

  const run = (apply: boolean) =>
    runReextract({
      store: {
        listArticles: () => Promise.resolve(items),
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
    expect(applied.map((change) => `${change.kind} ${change.itemId}`)).toEqual(['toLink shop', 'trimText readme']);
  });

  it('writes nothing on a dry run and sums up what it would do', async () => {
    await run(false);
    expect(applied).toEqual([]);
    expect(lines.at(-1)).toBe('5 articles: 1 now link, 1 opening trimmed, 0 no opening, 3 unchanged; 2 not reached (dry run: nothing changed)');
  });

  it('names the items it could not reach by id and reason, never their address', async () => {
    await run(false);
    expect(lines).toEqual(expect.arrayContaining(['not reached blocked: generic', 'not reached gone: Error']));
    expect(lines.join('\n')).not.toContain('https://');
  });
});
