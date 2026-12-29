import { and, count, desc, eq, inArray, isNotNull, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import type { EveningCandidate } from '../evening/planEvenings.ts';
import { originalTitle, userTitleFrom } from '../rename/itemTitle.ts';
import type { Candidate } from '../upNext/slots.ts';
import { chunksOf } from './chunks.ts';
import { liveItem, onWall } from './onWall.ts';
import { enqueue } from './outboxRepository.ts';
import { toServerShape } from './rowShape.ts';
import { collections, items, type Item } from './schema.ts';
import type { HangDb, RepositoryDeps } from './types.ts';
import { validDay, validSharedTitle, validSourceUrl } from './validation.ts';

export interface NewItem {
  readonly id: string;
  readonly sourceUrl: string;
  readonly sharedTitle?: string;
  readonly collectionId?: string | null;
}

/** The fields a user (or Home, on their behalf) can change on an item; everything else is the server's enrichment. */
type ItemUserFields = Partial<Pick<Item,
  'collectionId' | 'userTitle' | 'readAt' | 'progress' | 'lastOpenedAt' | 'rediscoveredOn' | 'archivedAt' | 'notNowUntil' | 'carryOn' | 'deletedAt'
>>;

/** What Up next reads of each item it might pick. */
const CANDIDATE_COLUMNS = {
  id: items.id,
  createdAt: items.createdAt,
  lastOpenedAt: items.lastOpenedAt,
  rediscoveredOn: items.rediscoveredOn,
  readAt: items.readAt,
  durationS: items.durationS,
  readingMin: items.readingMin,
  carryOn: items.carryOn,
};

/** On the wall, not put off past `until`, not opened since `openedBefore`. */
function candidatesWhere({ until, openedBefore }: { readonly until: string; readonly openedBefore: string }): SQL | undefined {
  return and(
    onWall,
    or(isNull(items.notNowUntil), lte(items.notNowUntil, until)),
    or(isNull(items.lastOpenedAt), sql`julianday(${items.lastOpenedAt}) < julianday(${openedBefore})`),
  );
}

/** What Home's tile reads of a room's newest item (#106). */
export type NewestItem = Pick<Item, 'createdAt' | 'userTitle' | 'title' | 'sharedTitle' | 'siteName' | 'sourceUrl'>;

const NEWEST_ITEM_COLUMNS = {
  createdAt: items.createdAt,
  userTitle: items.userTitle,
  title: items.title,
  sharedTitle: items.sharedTitle,
  siteName: items.siteName,
  sourceUrl: items.sourceUrl,
};

function collectionExists(tx: HangDb, collectionId: string): boolean {
  const found = tx.select({ id: collections.id }).from(collections)
    .where(and(eq(collections.id, collectionId), isNull(collections.deletedAt))).get();
  return found !== undefined;
}

function assertCollectionExists(tx: HangDb, collectionId: string): void {
  if (!collectionExists(tx, collectionId)) throw new Error(`collection ${collectionId} not found`);
}

/** Items let go (#131): live, off the wall. */
const letGoItem = and(liveItem, isNotNull(items.archivedAt));

export function createItemsRepository({ db, clock }: RepositoryDeps) {
  const nowIso = () => new Date(clock.now()).toISOString();

  /** Local update and its outbox patch in one transaction; the patch carries only the changed fields. */
  function patch(id: string, changes: ItemUserFields): void {
    db.transaction((tx) => {
      if (changes.collectionId) assertCollectionExists(tx, changes.collectionId);
      const updated = tx.update(items).set(changes).where(and(eq(items.id, id), liveItem)).returning({ id: items.id }).all();
      if (updated.length === 0) throw new Error(`item ${id} not found`);
      enqueue(tx, { tableName: 'items', rowId: id, op: 'patch', payload: toServerShape('items', changes) }, clock);
    });
  }

  function newestFirst(condition: SQL | undefined) {
    // Ids are UUIDv7, so they break same-millisecond ties in time order.
    return db.select().from(items).where(and(onWall, condition)).orderBy(desc(items.createdAt), desc(items.id));
  }

  function listWhere(condition: SQL | undefined): readonly Item[] {
    return newestFirst(condition).all();
  }

  return {
    /** Writes the shared link locally and queues it, before any network (SPEC §4, "Saving never waits"). */
    save(input: NewItem): Item {
      const created = {
        id: input.id,
        sourceUrl: validSourceUrl(input.sourceUrl),
        sharedTitle: validSharedTitle(input.sharedTitle),
        collectionId: input.collectionId ?? null,
        createdAt: nowIso(),
      };
      return db.transaction((tx) => {
        if (created.collectionId) assertCollectionExists(tx, created.collectionId);
        const [item] = tx.insert(items).values(created).returning().all();
        enqueue(tx, { tableName: 'items', rowId: created.id, op: 'upsert', payload: toServerShape('items', created) }, clock);
        return item;
      });
    },

    /** `null` moves it back to the Inbox. */
    file(id: string, collectionId: string | null): void {
      patch(id, { collectionId });
    },

    /** #101: a blank or unchanged name goes back to the original. */
    rename(id: string, entry: string): void {
      const item = db.select().from(items).where(and(eq(items.id, id), liveItem)).get();
      if (!item) throw new Error(`item ${id} not found`);
      patch(id, { userTitle: userTitleFrom(entry, originalTitle(item)) });
    },

    markRead(id: string): void {
      patch(id, { readAt: nowIso() });
    },

    /** *Finished?* after a Read/Watch (#123): read now, and no longer carried on. */
    finish(id: string): void {
      patch(id, { readAt: nowIso(), carryOn: false });
    },

    /** *Not yet* (#123): first in Fits now until it's finished. */
    carryOn(id: string): void {
      patch(id, { carryOn: true });
    },

    /** Feeds Rediscover's "not opened in 30 days" (SPEC §5). */
    markOpened(id: string): void {
      patch(id, { lastOpenedAt: nowIso() });
    },

    /** `day` is the local calendar date, `YYYY-MM-DD`. */
    markRediscovered(id: string, day: string): void {
      patch(id, { rediscoveredOn: validDay(day) });
    },

    /** Undoing a From the back refill (#132): its stamp goes back to what it was, or to none. */
    restoreRediscovered(id: string, previous: string | null): void {
      patch(id, { rediscoveredOn: previous === null ? null : validDay(previous) });
    },

    /** "Let go" (#131): off the wall, never deleted; `bringBack` undoes it. */
    archive(id: string): void {
      patch(id, { archivedAt: nowIso() });
    },

    /**
     * Back where it hung, or to the Inbox when that room is gone (#133): a deleted room is purged from the device. Nothing
     * happens to an item that isn't let go.
     */
    bringBack(id: string): void {
      const item = db.select({ archivedAt: items.archivedAt, collectionId: items.collectionId }).from(items).where(and(eq(items.id, id), liveItem)).get();
      if (!item) throw new Error(`item ${id} not found`);
      if (item.archivedAt === null) return;
      patch(id, item.collectionId !== null && !collectionExists(db, item.collectionId) ? { archivedAt: null, collectionId: null } : { archivedAt: null });
    },

    /** The way back (#133): everything let go, the latest let go first. */
    listLetGo(): readonly Item[] {
      return db.select().from(items).where(letGoItem).orderBy(desc(items.archivedAt), desc(items.id)).all();
    },

    countLetGo(): number {
      return db.select({ total: count() }).from(items).where(letGoItem).get()?.total ?? 0;
    },

    /** "Not now": Up next skips it until `day`, the local calendar date `YYYY-MM-DD`. */
    notNow(id: string, day: string): void {
      patch(id, { notNowUntil: validDay(day) });
    },

    remove(id: string): void {
      patch(id, { deletedAt: nowIso() });
    },

    getById(id: string): Item | undefined {
      return db.select().from(items).where(and(eq(items.id, id), liveItem)).get();
    },

    /**
     * Live items among `ids`, in no particular order; unknown and deleted ids are skipped. Items let go are kept: the
     * feed shows what it was handed, and the way back (#133) hands it only those.
     */
    listByIds(ids: readonly string[]): readonly Item[] {
      return chunksOf(ids).flatMap((chunk) => db.select().from(items).where(and(inArray(items.id, [...chunk]), liveItem)).all());
    },

    listInbox(): readonly Item[] {
      return listWhere(isNull(items.collectionId));
    },

    listInCollection(collectionId: string): readonly Item[] {
      return listWhere(eq(items.collectionId, collectionId));
    },

    /** Items on the wall per collection id; the Inbox counts under `null`. Collections with none are absent. */
    countByCollection(): ReadonlyMap<string | null, number> {
      const rows = db.select({ collectionId: items.collectionId, total: count() }).from(items).where(onWall).groupBy(items.collectionId).all();
      return new Map(rows.map(({ collectionId, total }) => [collectionId, total]));
    },

    /** Each collection's newest item on the wall, light: when it came and what it's called (Home's tiles, #106). */
    newestByCollection(): ReadonlyMap<string, NewestItem> {
      // Ranked in SQLite so Home, re-read on every sync write, reads one row a room, not the library.
      const ranked = db
        .select({
          collectionId: items.collectionId,
          ...NEWEST_ITEM_COLUMNS,
          rank: sql<number>`row_number() over (partition by ${items.collectionId} order by ${items.createdAt} desc, ${items.id} desc)`.as('rank'),
        })
        .from(items)
        .where(and(onWall, isNotNull(items.collectionId)))
        .as('ranked');
      const rows = db.select().from(ranked).where(eq(ranked.rank, 1)).all();
      return new Map(rows.flatMap(({ collectionId, rank: _rank, ...item }) => (collectionId ? [[collectionId, item] as const] : [])));
    },

    /**
     * Up next's candidates (SPEC §5, #132): on the wall, Not now over by `day`, not opened since `openedBefore` (the
     * start of Up next's day). Light: only the columns the slots read.
     */
    listUpNextCandidates({ day, openedBefore }: { readonly day: string; readonly openedBefore: string }): readonly Candidate[] {
      return db.select(CANDIDATE_COLUMNS).from(items).where(candidatesWhere({ until: day, openedBefore })).all();
    },

    /** What an evening note may name on any night up to `until` (#124): each night checks Not now's day itself. */
    listEveningCandidates(window: { readonly until: string; readonly openedBefore: string }): readonly EveningCandidate[] {
      return db.select({ ...CANDIDATE_COLUMNS, notNowUntil: items.notNowUntil }).from(items).where(candidatesWhere(window)).all();
    },

    /** Every live item's addresses, let go ones too, for spotting a link that's already saved (#19). Light: four columns. */
    listLinks(): readonly Pick<Item, 'id' | 'sourceUrl' | 'canonicalUrl' | 'createdAt'>[] {
      return db.select({ id: items.id, sourceUrl: items.sourceUrl, canonicalUrl: items.canonicalUrl, createdAt: items.createdAt }).from(items).where(liveItem).all();
    },

    listRecent(limit: number): readonly Item[] {
      return newestFirst(undefined).limit(limit).all();
    },
  };
}

export type ItemsRepository = ReturnType<typeof createItemsRepository>;
