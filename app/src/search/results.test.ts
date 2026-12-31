/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createCollectionsRepository } from '../db/collectionsRepository.ts';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { itemContent, items, type Item } from '../db/schema.ts';
import { createTestDeps, T0 } from '../db/testing/testDb.ts';
import { createRoomColourStore } from '../rooms/roomColourStore.ts';
import { createThumbStore } from '../thumbs/thumbStore.ts';
import { NO_FILTERS, type Filters } from './filters.ts';
import { readResults, type SearchEntry } from './results.ts';
import { createSearchStore } from './searchStore.ts';

const NOW = new Date(T0 + 60_000);

function setup() {
  const deps = createTestDeps();
  const sources = { items: createItemsRepository(deps), collections: createCollectionsRepository(deps), thumbs: createThumbStore(deps.db), rooms: createRoomColourStore(deps.db) };
  const store = createSearchStore(deps.db);
  const save = (id: string, fields: Partial<Item> = {}) => {
    sources.items.save({ id, sourceUrl: `https://www.${id}.test/page` });
    deps.db.update(items).set({ status: 'ready', kind: 'link', ...fields }).where(eq(items.id, id)).run();
  };
  const open = (text: string, filters: Partial<Filters> = {}) => {
    const request = { text, filters: { ...NO_FILTERS, ...filters } };
    const hits = store.find(request, NOW);
    return () => readResults(sources, { request, hits }, NOW);
  };
  return { ...deps, sources, save, open };
}

type ItemEntry = Extract<SearchEntry, { kind: 'item' }>;
const itemsOf = (entries: readonly SearchEntry[]) => entries.filter((entry): entry is ItemEntry => entry.kind === 'item');
const titleOf = (entry: ItemEntry) => entry.title.map(({ text }) => text).join('');
const noteOf = (entry: ItemEntry) => entry.note.map(({ text }) => text).join('');

let s: ReturnType<typeof setup>;
beforeEach(() => {
  s = setup();
  s.sources.collections.create({ id: 'c1', name: 'Furniture' });
});

const noteFor = (query: string) => noteOf(itemsOf(s.open(query)().entries)[0]);

describe('a result’s note', () => {
  it('says where it hangs, when it was saved and from where', () => {
    s.save('a', { title: 'Sofa', collectionId: 'c1', siteName: 'ikea.com' });
    assert.equal(noteFor('sofa'), 'in Furniture · saved today · ikea.com');
  });

  it('says how long a read is, and Inbox for something unsorted', () => {
    s.save('a', { title: 'Sofas', kind: 'article', readingMin: 12, siteName: 'nytimes.com' });
    assert.equal(noteFor('sofa'), 'Inbox · saved today · 12 min · nytimes.com');
  });

  it('says let go in place of the room', () => {
    s.save('a', { title: 'Sofa', collectionId: 'c1', archivedAt: '2026-11-09T10:00:00Z', siteName: 'x.test' });
    assert.equal(noteFor('sofa'), 'let go · saved today · x.test');
  });
});

describe('why a result matched', () => {
  it('says nothing more when the word is on the row', () => {
    s.save('a', { title: 'IKEA lamp', brand: 'IKEA', siteName: 'x.test' });
    s.save('b', { title: 'Lamp', brand: 'IKEA', siteName: 'ikea.com' });
    assert.deepEqual(itemsOf(s.open('ikea')().entries).map(noteOf).sort(), ['Inbox · saved today · ikea.com', 'Inbox · saved today · x.test']);
  });

  it('names the brand, author or address the row doesn’t show', () => {
    s.save('brand', { title: 'Lamp', brand: 'Hektar' });
    s.save('author', { title: 'Essay', author: 'Ann Weil' });
    s.save('nytimes', { title: 'Bread', siteName: 'The New York Times' });
    assert.deepEqual(['hektar', 'weil', 'nytimes'].map(noteFor), ['Inbox · saved today · by Hektar', 'Inbox · saved today · by Ann Weil', 'Inbox · saved today · nytimes.test']);
  });

  it('gives a renamed item’s original name', () => {
    s.save('a', { title: 'Ektorp 3-seat', userTitle: 'The green sofa' });
    assert.equal(noteFor('ektorp'), 'Inbox · saved today · was: Ektorp 3-seat');
  });

  it('points at the description or the article', () => {
    s.save('about', { title: 'Seats', description: 'every sofa' });
    s.save('text', { title: 'Homes' });
    s.db.insert(itemContent).values({ itemId: 'text', text: 'a lamp' }).run();
    assert.deepEqual([noteFor('sofa'), noteFor('lamp')], ['Inbox · saved today · in the description', 'Inbox · saved today · in the text']);
  });
});

describe('a post’s row', () => {
  const text = `first words\n${'and so on '.repeat(12)}engine`;
  it('is titled by its words, and says so when the match is further in', () => {
    s.save('p', { kind: 'post', title: 'first words…', post: { author: 'Ada', handle: 'ada', text } });
    const [entry] = itemsOf(s.open('engine')().entries);
    assert.ok(titleOf(entry).startsWith('first words and so on'));
    assert.equal(noteOf(entry), 'Inbox · saved today · in the post');
  });
});

describe('the results list', () => {
  it('puts matching rooms first, with their count', () => {
    s.save('a', { title: 'Furniture essay', collectionId: 'c1' });
    const { entries, count } = s.open('furn')();
    assert.deepEqual(entries.map(({ kind }) => kind), ['room', 'item']);
    assert.deepEqual(entries[0].kind === 'room' ? [entries[0].count, count] : [], ['room · one thing', 'one room, one thing']);
  });

  it('hides rooms while a pill is on', () => {
    s.save('a', { title: 'Furniture essay' });
    assert.deepEqual(s.open('furn', { when: 'today' })().entries.map(({ kind }) => kind), ['item']);
  });

  it('sets what was let go under its own line', () => {
    s.save('a', { title: 'Sofa' });
    s.save('b', { title: 'Sofa', archivedAt: '2026-11-09T10:00:00Z' });
    assert.deepEqual(s.open('sofa')().entries.map(({ key }) => key), ['a', 'divider:let-go', 'b']);
  });

  it('keeps its order when a row changes, and drops a deleted one (#141)', () => {
    s.save('a', { title: 'Sofa one' });
    s.save('b', { title: 'Sofa two' });
    s.save('c', { title: 'Sofa three' });
    const read = s.open('sofa');
    const before = read().entries.map(({ key }) => key);
    s.sources.items.archive(before[0]);
    s.sources.items.rename(before[1], 'Lamp');
    s.sources.items.remove(before[2]);
    const after = itemsOf(read().entries);
    assert.deepEqual(after.map(({ key }) => key), before.slice(0, 2));
    assert.deepEqual([after[0].letGo, titleOf(after[1])], [true, 'Lamp']);
  });

  it('says what it is doing: idle, results or none', () => {
    s.save('a', { title: 'Sofa' });
    assert.deepEqual([s.open('')().state, s.open('sofa')().state, s.open('zzz')().state], ['idle', 'results', 'none']);
  });

  it('counts a pill’s results by its words', () => {
    s.save('a');
    assert.deepEqual([s.open('', { when: 'today' })().count, s.open('', { kind: 'link' })().count], ['one from today', 'one']);
  });
});
