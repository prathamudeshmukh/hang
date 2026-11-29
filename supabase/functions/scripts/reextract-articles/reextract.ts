import type { Extracted } from '../../_shared/extraction/types.ts';
import { toItemContent } from '../../extract/itemContent.ts';
import type { ClaimedItem, ContentRow } from '../../extract/types.ts';

/** A live, ready article and the reader text it has now (null when it has none). */
export interface ArticleItem extends ClaimedItem {
  readonly currentText: string | null;
}

export type Change =
  /** A shop page (#93): `kind = link`, no reading time, its content tombstoned. */
  | { readonly kind: 'toLink'; readonly itemId: string }
  | { readonly kind: 'saveContent'; readonly itemId: string; readonly content: ContentRow }
  /** No prose left: the feed falls back to the description. */
  | { readonly kind: 'dropContent'; readonly itemId: string }
  | { readonly kind: 'none'; readonly itemId: string }
  /** Came back as neither an article nor a shop page: most likely a fetch that failed into `generic`. */
  | { readonly kind: 'skip'; readonly itemId: string };

type Kind = Change['kind'];

const LABELS: Record<Kind, string> = {
  toLink: 'now link',
  saveContent: 'opening changed',
  dropContent: 'no opening',
  none: 'unchanged',
  skip: 'skipped',
};
const SUMMARY_ORDER: readonly Kind[] = ['toLink', 'saveContent', 'dropContent', 'none', 'skip'];

function judgeArticle(item: ArticleItem, extracted: Extracted): Change {
  const content = toItemContent(item, extracted);
  if (content === null) return item.currentText === null ? { kind: 'none', itemId: item.id } : { kind: 'dropContent', itemId: item.id };
  return content.text === item.currentText ? { kind: 'none', itemId: item.id } : { kind: 'saveContent', itemId: item.id, content };
}

/** What a fresh extraction means for an article saved before #93. */
export function judge(item: ArticleItem, extracted: Extracted): Change {
  if (extracted.adapter === 'shopPage') return { kind: 'toLink', itemId: item.id };
  return extracted.kind === 'article' ? judgeArticle(item, extracted) : { kind: 'skip', itemId: item.id };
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

async function changeFor(run: ReextractRun, item: ArticleItem): Promise<Change> {
  try {
    return judge(item, await run.reextract(item));
  } catch (error) {
    run.print(`skipped ${item.id}: ${error instanceof Error ? error.name : 'error'}`);
    return { kind: 'skip', itemId: item.id };
  }
}

const needsWrite = (change: Change) => change.kind === 'toLink' || change.kind === 'saveContent' || change.kind === 'dropContent';

function summary(changes: readonly Change[], apply: boolean): string {
  const counts = SUMMARY_ORDER.map((kind) => `${changes.filter((change) => change.kind === kind).length} ${LABELS[kind]}`);
  return `${changes.length} articles: ${counts.join(', ')}${apply ? '' : ' (dry run: nothing changed)'}`;
}

/** #93's one-off: shop pages saved as articles become links; articles get openings that start on a sentence. */
export async function runReextract(run: ReextractRun): Promise<readonly Change[]> {
  const items = await run.store.listArticles();
  const changes: Change[] = [];
  for (const item of items) {
    const change = await changeFor(run, item);
    changes.push(change);
    if (needsWrite(change)) run.print(`${LABELS[change.kind]} ${change.itemId}`);
    if (run.apply && needsWrite(change)) await run.store.apply(change);
  }
  run.print(summary(changes, run.apply));
  return changes;
}
