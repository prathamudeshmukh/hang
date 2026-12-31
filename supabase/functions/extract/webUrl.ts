const MAX_URL_LENGTH = 4096;
const WEB_PROTOCOLS = new Set(['http:', 'https:']);

/** An absolute http(s) address the DB check accepts, or null. Relative ones resolve against the page. */
export function webUrl(value: string | undefined, base: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    const href = url.toString();
    return WEB_PROTOCOLS.has(url.protocol) && href.length <= MAX_URL_LENGTH ? href : null;
  } catch {
    return null;
  }
}
