import type { Item } from '../db/schema.ts';
import { hostOf } from '../grid/host.ts';
import { RENAME_COPY } from '../rename/renameCopy.ts';
import { originalTitle } from '../rename/itemTitle.ts';
import { SEARCH_COPY } from './searchCopy.ts';
import { matchesWords } from './words.ts';

export interface MatchedRow {
  readonly item: Item;
  /** Everything the row already says. */
  readonly shown: string;
  readonly inText: boolean;
}

interface Hidden {
  readonly text: string | null;
  readonly note: string;
}

/** `post` is server JSON: read one string field without trusting the shape. */
function postField(item: Item, field: string): string | null {
  const value = item.post?.[field];
  return typeof value === 'string' ? value : null;
}

/** What the index reads that a row may not show, the most telling first. */
function hiddenWords(item: Item): readonly Hidden[] {
  const names = [item.brand, item.author, postField(item, 'author'), postField(item, 'handle')];
  const hosts = [item.sourceUrl, item.canonicalUrl].map((url) => (url === null ? null : hostOf(url)));
  const original = originalTitle(item);
  return [
    { text: item.userTitle === null ? null : original, note: RENAME_COPY.was(original ?? '') },
    ...names.map((name) => ({ text: name, note: SEARCH_COPY.by(name ?? '') })),
    ...hosts.map((host) => ({ text: host, note: host ?? '' })),
    { text: postField(item, 'text'), note: SEARCH_COPY.inPost },
    { text: item.description, note: SEARCH_COPY.inDescription },
    { text: item.summary, note: SEARCH_COPY.inDescription },
    { text: item.tags?.join(' ') ?? null, note: SEARCH_COPY.inTags },
  ];
}

/** Why a result is here, when a typed word isn't on its row (#141); null when the row says it itself. */
export function whyMatched({ item, shown, inText }: MatchedRow, words: readonly string[]): string | null {
  const unseen = words.filter((word) => !matchesWords(shown, [word]));
  if (unseen.length === 0) return null;
  if (inText) return SEARCH_COPY.inText;
  return hiddenWords(item).find(({ text }) => text !== null && matchesWords(text, unseen.slice(0, 1)))?.note ?? null;
}
