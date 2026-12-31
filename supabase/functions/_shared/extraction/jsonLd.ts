const JSON_LD = 'script[type="application/ld+json"]';

export type JsonNode = Readonly<Record<string, unknown>>;

export const isNode = (value: unknown): value is JsonNode => typeof value === 'object' && value !== null && !Array.isArray(value);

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

/** Every top-level node on the page, in order; a block that isn't valid JSON adds none. */
export function jsonLdNodes(doc: Document): readonly JsonNode[] {
  return [...doc.querySelectorAll(JSON_LD)].flatMap((script) => topLevelNodes(parseJson(script.textContent ?? '')));
}

export function hasType(node: JsonNode, types: readonly string[]): boolean {
  return [node['@type']].flat().some((type) => typeof type === 'string' && types.includes(type));
}
