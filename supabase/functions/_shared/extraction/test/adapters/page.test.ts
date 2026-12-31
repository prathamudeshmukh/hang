import { expect } from '@std/expect';
import { describe, it } from '@std/testing/bdd';
import { article } from '../../adapters/article.ts';
import { directImage } from '../../adapters/directImage.ts';
import { imagePage } from '../../adapters/imagePage.ts';
import { generic } from '../../adapters/generic.ts';
import { shopPage } from '../../adapters/shopPage.ts';
import { fixture, htmlPage, makeContext } from '../helpers.ts';

describe('article adapter', () => {
  it('extracts readable content with reading time and og metadata', async () => {
    const ctx = makeContext('https://mag.test/essays/hyperlink', { page: htmlPage(fixture('article.html'), 'https://mag.test/essays/hyperlink') });
    const result = await article.extract(ctx);
    expect(result).toMatchObject({ kind: 'article', title: 'The Slow Death of the Hyperlink', siteName: 'Example Magazine' });
    expect(result?.readingMinutes).toBeGreaterThanOrEqual(1);
    expect(result?.contentHtml).not.toContain('<nav');
  });

  it('keeps the running text as paragraphs, without the title or byline (#61)', async () => {
    const ctx = makeContext('https://mag.test/essays/hyperlink', { page: htmlPage(fixture('article.html'), 'https://mag.test/essays/hyperlink') });
    const text = (await article.extract(ctx))?.contentText ?? '';
    expect(text.startsWith('There was a time when the web pointed outward.')).toBe(true);
    expect(text.split('\n\n')).toHaveLength(5);
  });

  it('opens a README on its first sentence, past the tagline and contents (#93)', async () => {
    const url = 'https://github.com/nexu-io/openmotion';
    const text = (await article.extract(makeContext(url, { page: htmlPage(fixture('readme-github.html'), url) })))?.contentText ?? '';
    expect(text.startsWith('OpenMotion is a full-stack agentic video studio')).toBe(true);
  });

  it('declines short marketing pages', async () => {
    const ctx = makeContext('https://acme.test/', { page: htmlPage(fixture('landing.html')) });
    expect(await article.extract(ctx)).toBeNull();
  });

  it('parses pages without html/body tags', async () => {
    const ctx = makeContext('https://bare.test/post', { page: htmlPage(fixture('article-bare.html'), 'https://bare.test/post') });
    const result = await article.extract(ctx);
    expect(result?.kind).toBe('article');
  });

  it('uses the first image in the article when there is no og:image', async () => {
    const ctx = makeContext('https://bare.test/post', { page: htmlPage(fixture('article-bare.html'), 'https://bare.test/post') });
    const result = await article.extract(ctx);
    expect(result?.imageUrl).toBe('https://bare.test/img/doorway.jpg');
  });

  it('declines link-heavy list pages', async () => {
    const ctx = makeContext('https://news.test/', { page: htmlPage(fixture('link-list.html'), 'https://news.test/') });
    expect(await article.extract(ctx)).toBeNull();
  });

  it('declines non-html responses', async () => {
    const ctx = makeContext('https://a.test/x', { page: { finalUrl: 'https://a.test/x', status: 200, contentType: 'application/pdf', body: '' } });
    expect(await article.extract(ctx)).toBeNull();
  });
});

describe('directImage adapter', () => {
  it('turns an image response into an image card titled by file name', async () => {
    const ctx = makeContext('https://img.test/posters/swiss.jpg', {
      page: { finalUrl: 'https://img.test/posters/swiss.jpg', status: 200, contentType: 'image/jpeg', body: '' },
    });
    expect(await directImage.extract(ctx)).toMatchObject({ kind: 'image', imageUrl: 'https://img.test/posters/swiss.jpg', title: 'swiss.jpg' });
  });

  it('declines html responses', async () => {
    const ctx = makeContext('https://img.test/', { page: htmlPage('<p>hi</p>') });
    expect(await directImage.extract(ctx)).toBeNull();
  });
});

describe('imagePage adapter', () => {
  const PIN = '<meta property="og:title" content="Swiss poster"><meta property="og:image" content="https://i.pinimg.test/x.jpg">';

  it('matches known image hosts only', () => {
    expect(imagePage.matches(new URL('https://www.pinterest.com/pin/123/'))).toBe(true);
    expect(imagePage.matches(new URL('https://dribbble.com/shots/1-x'))).toBe(true);
    expect(imagePage.matches(new URL('https://mag.test/a'))).toBe(false);
  });

  it('uses the og:image as the picture', async () => {
    const ctx = makeContext('https://www.pinterest.com/pin/123/', { page: htmlPage(PIN) });
    expect(await imagePage.extract(ctx)).toMatchObject({ kind: 'image', title: 'Swiss poster', imageUrl: 'https://i.pinimg.test/x.jpg' });
  });

  it('declines when the page has no image', async () => {
    const ctx = makeContext('https://www.pinterest.com/pin/123/', { page: htmlPage('<title>x</title>') });
    expect(await imagePage.extract(ctx)).toBeNull();
  });
});

describe('shopPage adapter', () => {
  const BED = 'https://www.woodenstreet.com/product/calmora-bed';
  const bed = () => makeContext(BED, { page: htmlPage(fixture('shop-woodenstreet.html'), BED) });

  it('turns a shop listing into a link card with no reading time (#93)', async () => {
    const result = await shopPage.extract(bed());
    expect(result).toMatchObject({ kind: 'link', adapter: 'shopPage', siteName: 'WoodenStreet' });
    expect(result?.readingMinutes).toBeUndefined();
    expect(result?.contentText).toBeUndefined();
  });

  it('keeps the listing picture and description', async () => {
    const result = await shopPage.extract(bed());
    expect(result?.imageUrl).toBe('https://images.woodenstreet.de/image/cache/data/Calmora-Bed/Columbian-Walnut/King-Size/45664565465-750x650.jpg');
    expect(result?.description?.startsWith('Buy Calmora')).toBe(true);
  });

  it('keeps the brand from the listing (#149)', async () => {
    const html = '<meta property="og:type" content="product"><meta property="product:brand" content="IKEA"><title>Hektar floor lamp</title>';
    const ctx = makeContext('https://shop.test/hektar', { page: htmlPage(html, 'https://shop.test/hektar') });
    expect(await shopPage.extract(ctx)).toMatchObject({ title: 'Hektar floor lamp', brand: 'IKEA' });
  });

  it('declines pages that are not shops', async () => {
    const ctx = makeContext('https://mag.test/e', { page: htmlPage(fixture('article.html'), 'https://mag.test/e') });
    expect(await shopPage.extract(ctx)).toBeNull();
  });

  it('declines non-html responses', async () => {
    const ctx = makeContext('https://a.test/x.jpg', { page: { finalUrl: 'https://a.test/x.jpg', status: 200, contentType: 'image/jpeg', body: '' } });
    expect(await shopPage.extract(ctx)).toBeNull();
  });
});

describe('generic adapter', () => {
  it('builds a link card from open graph', async () => {
    const ctx = makeContext('https://acme.test/', { page: htmlPage(fixture('landing.html')) });
    expect(await generic.extract(ctx)).toMatchObject({ kind: 'link', title: 'Acme', imageUrl: 'https://cdn.acme.test/og.png' });
  });

  it('titles non-html files (pdfs) by their file name', async () => {
    const pdf = { finalUrl: 'https://fed.test/research/gordon-gekko-effect.pdf', status: 200, contentType: 'application/pdf', body: '' };
    const result = await generic.extract(makeContext('https://fed.test/research/gordon-gekko-effect.pdf', { page: pdf }));
    expect(result).toMatchObject({ kind: 'link', title: 'gordon-gekko-effect.pdf', siteName: 'fed.test' });
  });

  it('still returns a link card titled by hostname when the page cannot be fetched', async () => {
    const ctx = makeContext('https://www.blocked.test/some/path', { page: new Error('403') });
    expect(await generic.extract(ctx)).toEqual({ kind: 'link', adapter: 'generic', url: 'https://www.blocked.test/some/path', title: 'blocked.test', siteName: 'blocked.test' });
  });

  it('titles a blocked page with the shared title when the share carried one', async () => {
    const ctx = makeContext('https://www.blocked.test/p', { page: new Error('403'), sharedTitle: 'A Real Headline' });
    expect(await generic.extract(ctx)).toMatchObject({ title: 'A Real Headline', siteName: 'blocked.test' });
  });

  it('prefers the shared title over a bare file name', async () => {
    const pdf = { finalUrl: 'https://fed.test/r/x.pdf', status: 200, contentType: 'application/pdf', body: '' };
    const result = await generic.extract(makeContext('https://fed.test/r/x.pdf', { page: pdf, sharedTitle: 'The Gekko Effect' }));
    expect(result?.title).toBe('The Gekko Effect');
  });
});
