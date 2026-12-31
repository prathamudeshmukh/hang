/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createCollectionsRepository } from '../db/collectionsRepository.ts';
import { createContentRepository } from '../db/contentRepository.ts';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { createPicturesRepository } from '../db/picturesRepository.ts';
import { itemContent, itemPictures, items, type Item } from '../db/schema.ts';
import { createTestDeps } from '../db/testing/testDb.ts';
import { createRoomColourStore } from '../rooms/roomColourStore.ts';
import { roomColours } from '../rooms/roomColours.ts';
import { createThumbStore } from '../thumbs/thumbStore.ts';
import { CARD_NOW } from '../grid/testing/anItem.ts';
import { originsOf, readFeed } from './feedList.ts';

const URL = 'https://www.aeon.co/essays/on-boredom';

function setup() {
  const deps = createTestDeps();
  const sources = {
    items: createItemsRepository(deps),
    collections: createCollectionsRepository(deps),
    thumbs: createThumbStore(deps.db),
    content: createContentRepository(deps.db),
    rooms: createRoomColourStore(deps.db),
    pictures: createPicturesRepository(deps.db),
  };
  sources.collections.create({ id: 'c1', name: 'Reading' });
  sources.collections.create({ id: 'c2', name: 'Recipes' });
  const save = (id: string, collectionId: string | null = 'c1') => sources.items.save({ id, sourceUrl: URL, collectionId });
  const update = (id: string, changes: Partial<Item>) => deps.db.update(items).set(changes).where(eq(items.id, id)).run();
  const addText = (itemId: string, text: string) => deps.db.insert(itemContent).values({ itemId, text }).run();
  const addPicture = (id: string, itemId: string, position: number) => deps.db.insert(itemPictures).values({ id, itemId, position, thumbW: 800, thumbH: 600 }).run();
  return { ...sources, sources, save, update, addText, addPicture };
}

const idsOf = (pages: readonly { readonly card: { readonly id: string } }[]) => pages.map(({ card }) => card.id);

describe('readFeed', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
    ['a', 'b', 'c'].forEach((id) => s.save(id));
  });

  it('gives a page hung in a room its print colour, so the flight back lands on it (#85), and an unsorted one none', () => {
    s.rooms.save('c1', roomColours({ kind: 'grey' })!);
    s.save('loose', null);
    const pages = readFeed(s.sources, { ids: ['a', 'loose'], origins: new Map() }, CARD_NOW);
    assert.deepEqual(pages.map(({ card }) => card.swatch !== null), [true, false]);
  });

  it('keeps the order it was opened with', () => {
    const ids = ['c', 'a', 'b'];
    assert.deepEqual(idsOf(readFeed(s.sources, { ids, origins: originsOf(s.sources, ids) }, CARD_NOW)), ['c', 'a', 'b']);
  });

  it('reads each item’s latest contents', () => {
    const ids = ['a'];
    const origins = originsOf(s.sources, ids);
    s.update('a', { status: 'ready', kind: 'article', title: 'On boredom', summary: 'Why we drift.' });
    const [page] = readFeed(s.sources, { ids, origins }, CARD_NOW);
    assert.deepEqual([page.card.title, page.summary], ['On boredom', 'Why we drift.']);
  });

  it('shows the page’s own description until there is a summary (#54)', () => {
    const ids = ['a', 'b'];
    const origins = originsOf(s.sources, ids);
    s.update('a', { status: 'ready', kind: 'link', description: 'A single-binary TUI for SQLite files.' });
    s.update('b', { status: 'ready', kind: 'link', description: 'From the page.', summary: 'From the AI.' });
    assert.deepEqual(readFeed(s.sources, { ids, origins }, CARD_NOW).map((page) => page.summary), ['A single-binary TUI for SQLite files.', 'From the AI.']);
  });

  it('gives a post page all its pictures (#64)', () => {
    s.update('a', { status: 'ready', kind: 'post', post: { text: 'Three.' }, thumbW: 800, thumbH: 600 });
    s.addPicture('p2', 'a', 2);
    s.addPicture('p1', 'a', 1);
    const [{ media }] = readFeed(s.sources, { ids: ['a'], origins: new Map() }, CARD_NOW);
    assert.deepEqual(media.kind === 'post' && media.pictures.map(({ id }) => id), ['a', 'p1', 'p2']);
  });

  it('tells a link how long it has hung', () => {
    const ids = ['a'];
    s.update('a', { status: 'ready', kind: 'link', siteName: 'aeon.co' });
    const [page] = readFeed(s.sources, { ids, origins: originsOf(s.sources, ids) }, CARD_NOW);
    assert.match(page.note, /^aeon\.co · saved /);
  });

  it('says which pages ask Finished? after a Read: unread and with a length (#123)', () => {
    const ids = ['a', 'b', 'c'];
    s.update('a', { status: 'ready', kind: 'article', readingMin: 9 });
    s.update('b', { status: 'ready', kind: 'article', readingMin: 9, readAt: '2026-11-01T10:00:00.000Z' });
    s.update('c', { status: 'ready', kind: 'post' });
    assert.deepEqual(readFeed(s.sources, { ids, origins: originsOf(s.sources, ids) }, CARD_NOW).map((page) => page.asksFinished), [true, false, false]);
  });

  it('drops an item deleted since the feed opened', () => {
    const ids = ['a', 'b', 'c'];
    const origins = originsOf(s.sources, ids);
    s.items.remove('b');
    assert.deepEqual(idsOf(readFeed(s.sources, { ids, origins }, CARD_NOW)), ['a', 'c']);
  });
});

describe('readFeed openings (#61)', () => {
  it('opens an article on its reader text', () => {
    const s = setup();
    s.save('a');
    s.update('a', { status: 'ready', kind: 'article', summary: 'From the AI.' });
    s.addText('a', 'First paragraph.\n\nSecond.');
    const [page] = readFeed(s.sources, { ids: ['a'], origins: originsOf(s.sources, ['a']) }, CARD_NOW);
    assert.deepEqual([page?.opening?.text, page?.summary], ['First paragraph.\n\nSecond.', null]);
  });
});

describe('readFeed moves', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
    s.save('a');
  });

  it('keeps a moved item in place and says where it went', () => {
    const origins = originsOf(s.sources, ['a']);
    s.items.file('a', 'c2');
    const [page] = readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW);
    assert.deepEqual([page.card.id, page.note, page.placeId], ['a', 'moved to Recipes', 'c2']);
  });

  it('says so when an item is moved to the Inbox', () => {
    const origins = originsOf(s.sources, ['a']);
    s.items.file('a', null);
    assert.equal(readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW)[0].note, 'moved to Inbox');
  });

  it('keeps a page let go in the feed, saying so (#133)', () => {
    const origins = originsOf(s.sources, ['a']);
    s.items.archive('a');
    const [page] = readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW);
    assert.deepEqual([page.note, page.letGo], ['let go · 3 days ago', true]);
  });

  it('offers no filing on an unsorted page let go (#133)', () => {
    s.save('loose', null);
    s.items.archive('loose');
    assert.equal(readFeed(s.sources, { ids: ['loose'], origins: new Map() }, CARD_NOW)[0].filing, null);
  });

  it('says where a page brought back hangs again (#133)', () => {
    s.items.archive('a');
    const origins = originsOf(s.sources, ['a']);
    s.items.bringBack('a');
    const [page] = readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW);
    assert.deepEqual([page.note, page.letGo], ['back in Reading', false]);
  });

  it('says it moved when the new place is not on the device', () => {
    const origins = originsOf(s.sources, ['a']);
    s.update('a', { collectionId: 'c9' });
    assert.equal(readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW)[0].note, 'moved');
  });

  it('keeps the catalogue note when an item is moved back where it was', () => {
    const origins = originsOf(s.sources, ['a']);
    s.items.file('a', 'c2');
    s.items.file('a', 'c1');
    assert.equal(readFeed(s.sources, { ids: ['a'], origins }, CARD_NOW)[0].note, 'fetching…');
  });
});

describe('readFeed filing (#91)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
    s.save('loose', null);
    s.save('hung');
  });

  it('gives an unsorted page the filing row and a sorted one none', () => {
    const ids = ['loose', 'hung'];
    const pages = readFeed(s.sources, { ids, origins: originsOf(s.sources, ids) }, CARD_NOW);
    assert.deepEqual(pages.map(({ filing }) => filing?.choices.map(({ name }) => name) ?? null), [['Reading', 'Recipes'], null]);
  });

  it('keeps the row on a page filed since the feed opened, with its place selected', () => {
    const origins = originsOf(s.sources, ['loose']);
    s.items.file('loose', 'c2');
    const [page] = readFeed(s.sources, { ids: ['loose'], origins }, CARD_NOW);
    assert.equal(page.filing?.selected, 'c2');
  });
});
