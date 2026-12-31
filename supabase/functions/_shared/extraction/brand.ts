import { parseDocument } from './dom.ts';
import { hasType, isNode, jsonLdNodes } from './jsonLd.ts';

/** Who makes what a shop page sells (#149), for search: listings often leave it out of the title. */

const BRAND_META_KEYS = ['product:brand', 'og:brand'] as const;
/** A product sold in sizes or colours is a ProductGroup, with the brand on the group. */
const PRODUCT_TYPES = ['Product', 'ProductGroup'] as const;

function nonBlank(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

const isFound = (value: string | undefined): value is string => value !== undefined;

function metaBrand(doc: Document): string | undefined {
  return BRAND_META_KEYS.map((key) => nonBlank(doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content'))).find(isFound);
}

/** schema.org allows a plain name, a Brand or Organization node, or a list of either; the first one named wins. */
function brandName(brand: unknown): string | undefined {
  return [brand].flat().map((entry) => nonBlank(isNode(entry) ? entry.name : entry)).find(isFound);
}

function jsonLdBrand(doc: Document): string | undefined {
  return jsonLdNodes(doc).filter((node) => hasType(node, PRODUCT_TYPES)).map(({ brand }) => brandName(brand)).find(isFound);
}

export function readBrand(html: string): string | undefined {
  const doc = parseDocument(html);
  return metaBrand(doc) ?? jsonLdBrand(doc);
}
