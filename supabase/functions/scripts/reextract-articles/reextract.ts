import { PARAGRAPH_BREAK } from '../../_shared/extraction/paragraphs.ts';
import { fromFirstProse } from '../../_shared/extraction/prose.ts';
import { countWords } from '../../_shared/extraction/text.ts';
import type { Extracted } from '../../_shared/extraction/types.ts';
import type { ClaimedItem } from '../../extract/types.ts';

/** A live, ready article and the reader text it has now (null when it has none). */
export interface ArticleItem extends ClaimedItem {
  readonly currentText: string | null;
}

export type Change =
  /** A shop page: `kind = link`, no reading time, its content tombstoned. */
  | { readonly kind: 'toLink'; readonly itemId: string }
  /** The stored text, from its first sentence on; the rest is the text as it was saved. */
  | { readonly kind: 'trimText'; readonly itemId: string; readonly text: string; readonly wordCount: number }
  /** No prose at all: the feed falls back to the description. */
  | { readonly kind: 'dropContent'; readonly itemId: string }
  | { readonly kind: 'none'; readonly itemId: string };

type Kind = Change['kind'];

const LABELS: Record<Kind, string> = { toLink: 'now link', trimText: 'opening trimmed', dropContent: 'no opening', none: 'unchanged' };
const SUMMARY_ORDER: readonly Kind[] = ['toLink', 'trimText', 'dropContent', 'none'];

function trimStored(item: ArticleItem): Change {
  if (item.currentText === null) return { kind: 'none', itemId: item.id };
  const text = fromFirstProse(item.currentText.split(PARAGRAPH_BREAK)).join(PARAGRAPH_BREAK);
  if (text === item.currentText) return { kind: 'none', itemId: item.id };
  return text === '' ? { kind: 'dropContent', itemId: item.id } : { kind: 'trimText', itemId: item.id, text, wordCount: countWords(text) };
}

/**
 * What #93 means for an article saved before it. The fresh extraction (null when it failed) only says whether the
 * page is a shop; the opening is trimmed from the stored text, so a page edited since never replaces what was saved.
 */
export function judge(item: ArticleItem, extracted: Extracted | null): Change {
  return extracted?.adapter === 'shopPage' ? { kind: 'toLink', itemId: item.id } : trimStored(item);
}

export interface ReextractStore {
  readonly listArticles: () => Promise<readonly ArticleItem[]>;
  readonly apply: (change: Change) => Promise<void>;
}

export interface ReextractRun {
  readonly store: ReextractStore;
  readonly reextract: (item: ArticleItem) => Promise<Extracted>;
  readonly apply: boolean;
  /** Ids and counts only: addresses can say what someone reads. */
  readonly print: (line: string) => void;
}

/** A fetch that fails still produces a `generic` link card, so that counts as not reached too. */
async function classify(run: ReextractRun, item: ArticleItem): Promise<{ readonly extracted: Extracted | null; readonly unreached?: string }> {
  try {
    const extracted = await run.reextract(item);
    return extracted.adapter === 'generic' ? { extracted: null, unreached: 'generic' } : { extracted };
  } catch (error) {
    return { extracted: null, unreached: error instanceof Error ? error.name : 'error' };
  }
}

function summary(changes: readonly Change[], unreached: number, apply: boolean): string {
  const counts = SUMMARY_ORDER.map((kind) => `${changes.filter((change) => change.kind === kind).length} ${LABELS[kind]}`);
  return `${changes.length} articles: ${counts.join(', ')}; ${unreached} not reached${apply ? '' : ' (dry run: nothing changed)'}`;
}

/** #93's one-off: shop pages saved as articles become links; stored openings start on a sentence. */
export async function runReextract(run: ReextractRun): Promise<readonly Change[]> {
  const items = await run.store.listArticles();
  const changes: Change[] = [];
  let unreachedCount = 0;
  for (const item of items) {
    const { extracted, unreached } = await classify(run, item);
    if (unreached) {
      unreachedCount += 1;
      run.print(`not reached ${item.id}: ${unreached}`);
    }
    const change = judge(item, extracted);
    changes.push(change);
    if (change.kind === 'none') continue;
    run.print(`${LABELS[change.kind]} ${change.itemId}`);
    if (run.apply) await run.store.apply(change);
  }
  run.print(summary(changes, unreachedCount, run.apply));
  return changes;
}
