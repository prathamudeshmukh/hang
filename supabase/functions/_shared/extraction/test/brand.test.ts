import { expect } from '@std/expect';
import { describe, it } from '@std/testing/bdd';
import { readBrand } from '../brand.ts';

const page = (...tags: string[]) => `<html><head>${tags.join('')}</head><body><p>Hello.</p></body></html>`;
const meta = (key: string, content: string) => `<meta property="${key}" content="${content}">`;
const jsonLd = (value: unknown) => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
const product = (brand: unknown) => ({ '@type': 'Product', name: 'Lamp', brand });

describe('readBrand', () => {
  it('reads the brand from open graph tags, product:brand first', () => {
    const brands = [
      page(meta('product:brand', ' IKEA ')),
      page(meta('og:brand', 'Hay')),
      page(meta('og:brand', 'Hay'), meta('product:brand', 'IKEA')),
    ].map(readBrand);
    expect(brands).toEqual(['IKEA', 'Hay', 'IKEA']);
  });

  it('reads a JSON-LD brand written as a name, a node or a list', () => {
    const brands = ['IKEA', { '@type': 'Brand', name: 'IKEA' }, [{ name: 'IKEA' }, { name: 'Hay' }]].map((brand) => readBrand(page(jsonLd(product(brand)))));
    expect(brands).toEqual(['IKEA', 'IKEA', 'IKEA']);
  });

  it('finds the product among other nodes, whether it comes in sizes or not', () => {
    const graph = { '@graph': [{ '@type': 'Organization', name: 'Shop' }, { ...product('IKEA'), '@type': 'ProductGroup' }] };
    expect(readBrand(page(jsonLd(graph)))).toBe('IKEA');
  });

  it('prefers the meta tag to JSON-LD', () => {
    expect(readBrand(page(jsonLd(product('Hay')), meta('product:brand', 'IKEA')))).toBe('IKEA');
  });

  it('ignores a brand on something that is not the product', () => {
    expect(readBrand(page(jsonLd({ '@type': 'Organization', brand: 'IKEA' })))).toBeUndefined();
  });

  it('gives nothing for a blank, malformed or missing brand', () => {
    const pages = [page(meta('product:brand', '  ')), page(jsonLd(product({ name: 7 }))), page('<script type="application/ld+json">{ not json</script>'), page()];
    expect(pages.map(readBrand)).toEqual([undefined, undefined, undefined, undefined]);
  });
});
