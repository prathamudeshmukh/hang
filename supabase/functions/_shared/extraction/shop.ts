import { parseDocument } from './dom.ts';

/**
 * A page that sells one thing (#93). Readability finds a body on product listings, but they aren't reads: Hang
 * keeps them as links, with no reading time and no opening lines.
 */

const PRODUCT_OG_TYPES = new Set(['product', 'product.item', 'og:product']);
const PRICE_META = 'meta[property="product:price:amount"], meta[name="product:price:amount"], meta[property="og:price:amount"], meta[name="og:price:amount"]';
const OG_TYPE = 'meta[property="og:type"], meta[name="og:type"]';
const JSON_LD = 'script[type="application/ld+json"]';

type JsonNode = Record<string, unknown>;

const isNode = (value: unknown): value is JsonNode => typeof value === 'object' && value !== null && !Array.isArray(value);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The top-level nodes of a JSON-LD block: the block itself, the items of a list, or the members of an `@graph`. */
function topLevelNodes(value: unknown): readonly JsonNode[] {
  if (Array.isArray(value)) return value.flatMap(topLevelNodes);
  if (!isNode(value)) return [];
  return Array.isArray(value['@graph']) ? value['@graph'].filter(isNode) : [value];
}

const typesOf = (node: JsonNode) => [node['@type']].flat();
/** A review's `itemReviewed` is nested, so only a Product that is itself the page's subject counts. */
const isProductOnOffer = (node: JsonNode) => typesOf(node).includes('Product') && node.offers !== undefined;

function hasProductOnOffer(doc: Document): boolean {
  return [...doc.querySelectorAll(JSON_LD)].some((script) => topLevelNodes(parseJson(script.textContent ?? '')).some(isProductOnOffer));
}

function hasProductOgType(doc: Document): boolean {
  const ogType = doc.querySelector(OG_TYPE)?.getAttribute('content')?.trim().toLowerCase() ?? '';
  return PRODUCT_OG_TYPES.has(ogType);
}

export function isShopPage(html: string): boolean {
  const doc = parseDocument(html);
  return hasProductOgType(doc) || doc.querySelector(PRICE_META) !== null || hasProductOnOffer(doc);
}
