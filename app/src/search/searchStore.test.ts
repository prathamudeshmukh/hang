/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createCollectionsRepository } from '../db/collectionsRepository.ts';
import { createDeviceOwnerRepository } from '../db/deviceOwnerRepository.ts';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { itemContent, items, type Item } from '../db/schema.ts';
import { createTestDeps, T0 } from '../db/testing/testDb.ts';
import { NO_FILTERS, type Filters } from './filters.ts';
import { createSearchStore } from './searchStore.ts';

const DAY = 24 * 60 * 60 * 1000;

function setup() {
  const deps = createTestDeps();
  const repo = createItemsRepository(deps);
  const store = createSearchStore(deps.db);
  /** Each save is a second after the last, so later ones are newer. */
  const save = (id: string, fields: Partial<Item> = {}) => {
    repo.save({ id, sourceUrl: `https://${id}.test/page` });
    deps.db.update(items).set({ status: 'ready', kind: 'link', ...fields }).where(eq(items.id, id)).run();
    deps.clock.advance(1000);
  };
  const write = (itemId: string, text: string) => deps.db.insert(itemContent).values({ itemId, text }).run();
  const hits = (text: string, filters: Partial<Filters> = {}) => store.find({ text, filters: { ...NO_FILTERS, ...filters } }, new Date(T0 + DAY / 24));
  const find = (text: string, filters: Partial<Filters> = {}) => hits(text, filters).map(({ id }) => id);
  return { ...deps, repo, save, write, hits, find };
}

let s: ReturnType<typeof setup>;
beforeEach(() => {
  s = setup();
});

describe('search: what it matches', () => {
  it('finds an item by the start of a word in its title, site, author or brand', () => {
    s.save('title', { title: 'Hektar floor lamp' });
    s.save('site', { siteName: 'Hektar Magazine' });
    s.save('author', { author: 'Ann Hektar' });
    s.save('brand', { title: 'Lamp', brand: 'Hektar' });
    assert.deepEqual([...s.find('hekt')].sort(), ['author', 'brand', 'site', 'title']);
  });

  it('finds a renamed item by its new name and its original one', () => {
    s.save('a', { title: 'Ektorp 3-seat', userTitle: 'The green sofa' });
    assert.deepEqual([s.find('green'), s.find('ektorp')], [['a'], ['a']]);
  });

  it('finds an item by its address, without www, path or query', () => {
    s.save('a', { sourceUrl: 'https://www.nytimes.com/recipes/bread?ref=home', siteName: 'The New York Times' });
    assert.deepEqual([s.find('nytimes'), s.find('nytimes.com'), s.find('www'), s.find('recipes'), s.find('home')], [['a'], ['a'], [], [], []]);
  });

  it('finds a post by its words and its author', () => {
    s.save('p', { kind: 'post', post: { author: 'Ada Lovelace', handle: 'ada', text: 'first line\nnotes on the engine' } });
    assert.deepEqual([s.find('lovelace'), s.find('notes engine')], [['p'], ['p']]);
  });

  it('ignores accents and case', () => {
    s.save('a', { title: 'Café Zoë' });
    assert.deepEqual(s.find('CAFE zoe'), ['a']);
  });

  it('needs every word, wherever each is', () => {
    s.save('a', { title: 'Lamp', brand: 'IKEA' });
    s.save('b', { title: 'Lamp' });
    assert.deepEqual(s.find('ikea lamp'), ['a']);
  });

  it('takes any typing as plain words', () => {
    s.save('a', { title: 'AND OR "quoted" (sofa) title:x' });
    assert.deepEqual(['AND', '"quoted"', '(sofa)', 'title:x', 'NEAR(', '"', '*'].map((text) => s.find(text).length), [1, 1, 1, 1, 0, 0, 0]);
  });
});

describe('search: order', () => {
  it('puts titles first, then descriptions, then article text', () => {
    s.save('title', { title: 'A sofa' });
    s.save('about', { title: 'Seats', description: 'Every sofa we like' });
    s.save('text', { title: 'Homes' });
    s.write('text', 'sofa '.repeat(30));
    assert.deepEqual(s.hits('sofa').map(({ id, inText }) => [id, inText]), [['title', false], ['about', false], ['text', true]]);
  });

  it('puts the newer of two equal matches first', () => {
    s.save('old', { title: 'Sofa' });
    s.save('new', { title: 'Sofa' });
    assert.deepEqual(s.find('sofa'), ['new', 'old']);
  });

  it('puts what was let go after everything else', () => {
    s.save('gone', { title: 'Sofa', archivedAt: '2026-11-09T10:00:00.000Z' });
    s.save('about', { title: 'Seats', description: 'sofa' });
    assert.deepEqual(s.hits('sofa').map(({ id, letGo }) => [id, letGo]), [['about', false], ['gone', true]]);
  });

  it('reads article text only for words of three letters or more, joined with words found elsewhere', () => {
    s.save('a', { title: 'Homes' });
    s.write('a', 'A so-so sofa.');
    assert.deepEqual([s.find('so'), s.find('sof'), s.find('homes sofa')], [[], ['a'], ['a']]);
  });
});

describe('search: pills', () => {
  it('lists by a pill alone, newest first, and nothing with neither words nor pills', () => {
    s.save('a');
    s.save('b');
    assert.deepEqual([s.find('', { when: 'today' }), s.find('')], [['b', 'a'], []]);
  });

  it('narrows by when it was saved', () => {
    s.save('old', { title: 'Sofa', createdAt: new Date(T0 - 10 * DAY).toISOString() });
    s.save('new', { title: 'Sofa' });
    assert.deepEqual([s.find('sofa', { when: 'lastWeek' }), s.find('sofa', { when: 'today' })], [['old'], ['new']]);
  });

  it('counts a failed item as a link, and a pending one as no kind', () => {
    s.save('failed', { status: 'failed', kind: null });
    s.save('pending', { status: 'pending', kind: null });
    s.save('video', { kind: 'video' });
    assert.deepEqual([s.find('', { kind: 'link' }), s.find('', { kind: 'video' })], [['failed'], ['video']]);
  });
});

describe('search: the index keeps up', () => {
  it('follows a rename', () => {
    s.save('a', { title: 'Ektorp' });
    s.repo.rename('a', 'Green sofa');
    assert.deepEqual(s.find('green'), ['a']);
    s.repo.rename('a', '');
    assert.deepEqual(s.find('green'), []);
  });

  it('drops deleted items and tombstoned text', () => {
    s.save('a', { title: 'Sofa' });
    s.save('b', { title: 'Homes' });
    s.write('b', 'a sofa');
    s.repo.remove('a');
    s.db.update(itemContent).set({ deletedAt: '2026-11-10T00:00:00Z' }).where(eq(itemContent.itemId, 'b')).run();
    assert.deepEqual(s.find('sofa'), []);
  });

  it('is empty after the account’s data is wiped', () => {
    s.save('a', { title: 'Sofa' });
    s.write('a', 'a sofa');
    createDeviceOwnerRepository(s).wipe();
    s.save('b', { title: 'Lamp' });
    assert.deepEqual([s.find('sofa'), s.find('lamp')], [[], ['b']]);
  });

  it('does not search a room’s name', () => {
    createCollectionsRepository(s).create({ id: 'c1', name: 'Furniture' });
    s.save('a', { title: 'Ektorp', collectionId: 'c1' });
    assert.deepEqual(s.find('furniture'), []);
  });
});
