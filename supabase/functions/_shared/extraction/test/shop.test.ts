import { expect } from '@std/expect';
import { describe, it } from '@std/testing/bdd';
import { isShopPage } from '../shop.ts';
import { fixture } from './helpers.ts';

const head = (...tags: string[]) => `<html><head>${tags.join('')}</head><body><p>Hello.</p></body></html>`;
const jsonLd = (value: unknown) => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
const OFFER = { '@type': 'Offer', price: '10.00', priceCurrency: 'EUR' };

describe('isShopPage', () => {
  it('knows a real shop listing (#93)', () => {
    expect(isShopPage(fixture('shop-woodenstreet.html'))).toBe(true);
  });

  it('knows a page whose open graph type is a product', () => {
    const types = ['product', 'product.item', 'og:product'].map((type) => isShopPage(head(`<meta property="og:type" content="${type}">`)));
    expect(types).toEqual([true, true, true]);
  });

  it('knows a page that carries a price', () => {
    const tags = ['product:price:amount', 'og:price:amount'].map((key) => isShopPage(head(`<meta property="${key}" content="9.99">`)));
    expect(tags).toEqual([true, true]);
  });

  it('knows a Product on offer in JSON-LD, alone, in a list or in a graph', () => {
    const product = { '@type': 'Product', name: 'Lamp', offers: OFFER };
    const shapes = [product, [product], { '@graph': [{ '@type': 'WebPage' }, product] }].map((value) => isShopPage(head(jsonLd(value))));
    expect(shapes).toEqual([true, true, true]);
  });

  it('leaves a review whose Product is only what it reviews', () => {
    const review = { '@type': 'Review', itemReviewed: { '@type': 'Product', name: 'Lamp', offers: OFFER } };
    expect(isShopPage(head(jsonLd(review)))).toBe(false);
  });

  it('leaves a Product with nothing on offer', () => {
    expect(isShopPage(head(jsonLd({ '@type': 'Product', name: 'Lamp' })))).toBe(false);
  });

  it('leaves articles and pages with broken JSON-LD', () => {
    const broken = '<script type="application/ld+json">{ not json</script>';
    expect([isShopPage(fixture('article.html')), isShopPage(head(broken))]).toEqual([false, false]);
  });
});
