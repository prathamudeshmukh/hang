import { parseDocument } from './dom.ts';
import { hasType, type JsonNode, jsonLdNodes } from './jsonLd.ts';

/**
 * A page that sells one thing (#93). Readability finds a body on product listings, but they aren't reads: Hang
 * keeps them as links, with no reading time and no opening lines.
 */

const PRODUCT_OG_TYPES = new Set(['product', 'product.item', 'og:product']);
const PRICE_META = 'meta[property="product:price:amount"], meta[name="product:price:amount"], meta[property="og:price:amount"], meta[name="og:price:amount"]';
const OG_TYPE = 'meta[property="og:type"], meta[name="og:type"]';

/** A review's `itemReviewed` is nested, so only a Product that is itself the page's subject counts. */
const isProductOnOffer = (node: JsonNode) => hasType(node, ['Product']) && node.offers !== undefined;

function hasProductOgType(doc: Document): boolean {
  const ogType = doc.querySelector(OG_TYPE)?.getAttribute('content')?.trim().toLowerCase() ?? '';
  return PRODUCT_OG_TYPES.has(ogType);
}

export function isShopPage(html: string): boolean {
  const doc = parseDocument(html);
  return hasProductOgType(doc) || doc.querySelector(PRICE_META) !== null || jsonLdNodes(doc).some(isProductOnOffer);
}
