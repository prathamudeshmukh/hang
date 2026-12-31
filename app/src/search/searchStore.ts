import { and, desc, eq, gte, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { liveItem } from '../db/onWall.ts';
import { itemContent, items, type ItemKind } from '../db/schema.ts';
import type { HangDb } from '../db/types.ts';
import { hasFilter, whenRange, type Filters, type When } from './filters.ts';
import { joinsText, queryWords } from './words.ts';

export interface SearchRequest {
  readonly text: string;
  readonly filters: Filters;
}

/** One result as found; the list keeps this order while its rows' contents stay live (#141). */
export interface SearchHit {
  readonly id: string;
  /** Some word was found only in the article's text. */
  readonly inText: boolean;
  /** Let go when it was found: these come last. */
  readonly letGo: boolean;
}

interface Match {
  readonly id: string;
  readonly createdAt: string;
  readonly archivedAt: string | null;
  /** bm25: the lower, the better. */
  readonly score: number;
}

const FIRST_TIER = '{title site author brand}';
/** bm25 weights in `items_fts` column order: title, site, author, brand, description, summary, tags, post. */
const ITEM_SCORE = sql<number>`bm25(items_fts, 10.0, 4.0, 4.0, 4.0, 1.0, 1.0, 1.0, 1.0)`;
const TEXT_SCORE = sql<number>`bm25(item_text_fts)`;
const NO_SCORE = sql<number>`0`;
/** Where `tiersOf` puts what only the article's text matched. */
const TEXT_TIER = 2;

const matchColumns = (score: SQL<number>) => ({ id: items.id, createdAt: items.createdAt, archivedAt: items.archivedAt, score });

/** Quoted, so whatever was typed is a word to find, never FTS5 syntax; `*` matches the start of a word. */
const prefixOf = (word: string) => `"${word.replaceAll('"', '""')}"*`;
const allOf = (words: readonly string[]) => words.map(prefixOf).join(' AND ');

function savedIn(when: When, now: Date): SQL | undefined {
  const { from, before } = whenRange(when, now);
  const saved = sql`julianday(${items.createdAt})`;
  return and(gte(saved, sql`julianday(${from.toISOString()})`), before ? lt(saved, sql`julianday(${before.toISOString()})`) : undefined);
}

/** A kind as its card is drawn: a failed item is a link, and one still fetching has none yet. */
function ofKind(kind: ItemKind): SQL | undefined {
  const ready = eq(items.status, 'ready');
  if (kind !== 'link') return and(ready, eq(items.kind, kind));
  return or(eq(items.status, 'failed'), and(ready, or(eq(items.kind, 'link'), isNull(items.kind))));
}

function byBest(a: Match, b: Match): number {
  if (a.score !== b.score) return a.score - b.score;
  return a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt);
}

/** A word's matches in an item's own words and its article, as one: the scores add up. */
function combined(matches: readonly Match[]): ReadonlyMap<string, Match> {
  return matches.reduce((all, match) => all.set(match.id, { ...match, score: match.score + (all.get(match.id)?.score ?? 0) }), new Map<string, Match>());
}

/** Items every word was found in. */
function inEvery([first, ...rest]: readonly ReadonlyMap<string, Match>[]): readonly Match[] {
  return [...first.values()]
    .filter(({ id }) => rest.every((found) => found.has(id)))
    .map((match) => rest.reduce((sum, found) => ({ ...sum, score: sum.score + (found.get(match.id)?.score ?? 0) }), match));
}

/** Search over the on-device index (#141, migration 0013). */
export function createSearchStore(db: HangDb) {
  const inItems = (expression: string, where: SQL | undefined): readonly Match[] =>
    db
      .select(matchColumns(ITEM_SCORE))
      .from(items)
      .innerJoin(sql`items_fts`, sql`items_fts.rowid = ${items}.rowid`)
      .where(and(sql`items_fts MATCH ${expression}`, where))
      .all();

  const inTexts = (word: string, where: SQL | undefined): readonly Match[] =>
    db
      .select(matchColumns(TEXT_SCORE))
      .from(itemContent)
      .innerJoin(sql`item_text_fts`, sql`item_text_fts.rowid = ${itemContent}.rowid`)
      .innerJoin(items, eq(items.id, itemContent.itemId))
      .where(and(sql`item_text_fts MATCH ${prefixOf(word)}`, where))
      .all();

  const anywhere = (word: string, where: SQL | undefined) =>
    combined([...inItems(prefixOf(word), where), ...(joinsText(word) ? inTexts(word, where) : [])]);

  /** Strict tiers: names first, then an item's other words, then its article's text. An item stays in its first. */
  function tiersOf(words: readonly string[], where: SQL | undefined): readonly (readonly Match[])[] {
    const named = inItems(`${FIRST_TIER} : (${allOf(words)})`, where);
    const described = inItems(allOf(words), where);
    const read = words.some(joinsText) ? inEvery(words.map((word) => anywhere(word, where))) : [];
    const seen = [new Set<string>(), new Set(named.map(({ id }) => id)), new Set([...named, ...described].map(({ id }) => id))];
    // Sorts a fresh array; Hermes has no `toSorted`.
    return [named, described, read].map((tier, at) => [...tier.filter(({ id }) => !seen[at].has(id))].sort(byBest));
  }

  const listed = (where: SQL | undefined): readonly Match[] =>
    db.select(matchColumns(NO_SCORE)).from(items).where(where).orderBy(desc(items.createdAt), desc(items.id)).all();

  return {
    find({ text, filters }: SearchRequest, now: Date): readonly SearchHit[] {
      const words = queryWords(text);
      if (words.length === 0 && !hasFilter(filters)) return [];
      const where = and(liveItem, filters.when ? savedIn(filters.when, now) : undefined, filters.kind ? ofKind(filters.kind) : undefined);
      const tiers = words.length === 0 ? [listed(where)] : tiersOf(words, where);
      const hits = tiers.flatMap((tier, at) => tier.map(({ id, archivedAt }): SearchHit => ({ id, inText: at === TEXT_TIER, letGo: archivedAt !== null })));
      return [...hits.filter(({ letGo }) => !letGo), ...hits.filter(({ letGo }) => letGo)];
    },
  };
}

export type SearchStore = ReturnType<typeof createSearchStore>;
