/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createCollectionsRepository } from '../db/collectionsRepository.ts';
import { createFirstPullRepository } from '../db/firstPullRepository.ts';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { eq } from 'drizzle-orm';
import { items, type Item } from '../db/schema.ts';
import { createTestDeps, T0 } from '../db/testing/testDb.ts';
import { createRoomColourStore } from '../rooms/roomColourStore.ts';
import { roomColours } from '../rooms/roomColours.ts';
import { createThumbStore } from '../thumbs/thumbStore.ts';
import { createUpNextStore } from '../upNext/upNextStore.ts';
import { CARD_NOW } from '../grid/testing/anItem.ts';
import { readHome, readPlace, RECENT_LIMIT } from './homeLists.ts';

const URL = 'https://www.aeon.co/essays/on-boredom';

const NOW = new Date(T0);
const AT = { now: NOW, syncFailed: false } as const;
const LONG_AGO = '2026-08-01T10:00:00.000Z';

function setup() {
  const deps = createTestDeps();
  const itemsRepo = createItemsRepository(deps);
  const sources = {
    items: itemsRepo,
    collections: createCollectionsRepository(deps),
    thumbs: createThumbStore(deps.db),
    firstPulls: createFirstPullRepository(deps),
    rooms: createRoomColourStore(deps.db),
    upNext: createUpNextStore(deps.db, itemsRepo),
  };
  const save = (id: string, collectionId: string | null = null) => {
    sources.items.save({ id, sourceUrl: URL, collectionId });
    deps.clock.advance(1000);
  };
  const update = (id: string, changes: Partial<Item>) => deps.db.update(items).set(changes).where(eq(items.id, id)).run();
  const markReady = (id: string, thumb: { readonly thumbW: number; readonly thumbH: number }) => update(id, { status: 'ready', ...thumb });
  return { ...sources, sources, save, update, markReady };
}

describe('readHome', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('is empty on a new device, waiting for the first pull', () => {
    assert.deepEqual(readHome(s.sources, AT), { wall: 'waiting', upNext: [], recent: [], inboxCount: 0, rooms: { hanging: [], empty: [] }, letGoCount: 0 });
  });

  it('teaches sharing once the first pull found nothing (#75)', () => {
    s.firstPulls.markPulled();
    assert.equal(readHome(s.sources, AT).wall, 'empty');
  });

  it('teaches sharing when the first pull failed', () => {
    assert.equal(readHome(s.sources, { now: NOW, syncFailed: true }).wall, 'empty');
  });

  it('hangs what is on the device', () => {
    s.save('i1');
    assert.equal(readHome(s.sources, AT).wall, 'hanging');
  });

  it('teaches sharing again once the wall empties', () => {
    s.firstPulls.markPulled();
    s.save('i1');
    s.items.remove('i1');
    assert.equal(readHome(s.sources, AT).wall, 'empty');
  });

  it('prints recent items newest first, marking the ones in the Inbox', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.save('i1', 'c1');
    s.save('i2');
    assert.deepEqual(readHome(s.sources, AT).recent.map(({ card, inInbox }) => ({ id: card.id, inInbox })), [
      { id: 'i2', inInbox: true },
      { id: 'i1', inInbox: false },
    ]);
  });

  it(`keeps only the latest ${RECENT_LIMIT}`, () => {
    Array.from({ length: RECENT_LIMIT + 1 }, (_, n) => s.save(`i${n}`));
    assert.equal(readHome(s.sources, AT).recent.length, RECENT_LIMIT);
  });

  it('counts the Inbox and each room with something in it, and sets the empty rooms apart (#117)', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.collections.create({ id: 'c2', name: 'Watch' });
    s.save('i1', 'c1');
    s.save('i2');
    const home = readHome(s.sources, AT);
    assert.equal(home.inboxCount, 1);
    assert.deepEqual(home.rooms.hanging.map(({ id, count }) => ({ id, count })), [{ id: 'c1', count: 1 }]);
    assert.deepEqual(home.rooms.empty, [{ id: 'c2', name: 'Watch' }]);
  });

  it('lists the empty rooms in the order they were made (#117)', () => {
    ['c1', 'c2', 'c3'].forEach((id) => s.collections.create({ id, name: id }));
    s.save('i1', 'c2');
    assert.deepEqual(readHome(s.sources, AT).rooms.empty.map(({ id }) => id), ['c1', 'c3']);
  });

  it('peeks into a room through its newest downloaded thumbnails, else none (#117)', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.collections.create({ id: 'c2', name: 'Watch' });
    ['i1', 'i2'].forEach((id) => s.save(id, 'c1'));
    s.save('i3', 'c2');
    ['i1', 'i2'].forEach((id) => s.thumbs.record({ itemId: id, fileUri: `file:///thumbs/${id}.webp`, thumbPath: `u/thumbs/${id}.webp` }));
    const pictures = readHome(s.sources, AT).rooms.hanging.map(({ pictures }) => pictures);
    assert.deepEqual(pictures, [[], ['file:///thumbs/i2.webp', 'file:///thumbs/i1.webp']]);
  });

  it('puts the room that got the newest item first (#106)', () => {
    ['c1', 'c2', 'c3'].forEach((id) => s.collections.create({ id, name: id }));
    s.save('i1', 'c3');
    s.save('i2', 'c2');
    assert.deepEqual(readHome(s.sources, AT).rooms.hanging.map(({ id }) => id), ['c2', 'c3']);
  });

  it('names a room of words by its newest item: title, shared title, site, then host (#106)', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.save('i1', 'c1');
    assert.equal(readHome(s.sources, AT).rooms.hanging[0]?.newestWords, 'aeon.co');
  });

  it('names a room of words by its newest item\'s own name once renamed (#101)', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.save('i1', 'c1');
    s.sources.items.rename('i1', 'The green sofa');
    assert.equal(readHome(s.sources, AT).rooms.hanging[0]?.newestWords, 'The green sofa');
  });

  it('offers today\'s picks, each saying why (#132)', () => {
    s.save('old');
    s.update('old', { createdAt: LONG_AGO });
    s.save('new');
    assert.deepEqual(readHome(s.sources, AT).upNext.map(({ card, reason }) => [card.id, reason]), [
      ['new', 'still warm · saved today'],
      ['old', 'from the back · saved in August'],
    ]);
  });

  it('develops the day\'s first From the back pick only when it is picked', () => {
    s.save('old');
    s.update('old', { createdAt: LONG_AGO });
    const first = readHome(s.sources, AT).upNext[0]?.develops;
    assert.deepEqual([first, readHome(s.sources, AT).upNext[0]?.develops], [true, false]);
  });
});

describe('readPlace', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('lists the Inbox as cards ready to draw', () => {
    s.items.save({ id: 'i1', sourceUrl: URL, sharedTitle: 'On boredom' });
    const place = readPlace(s.sources, { kind: 'inbox' }, CARD_NOW);
    assert.equal(place?.title, 'Inbox');
    assert.deepEqual(place?.cards.map(({ id, variant, title, note }) => ({ id, variant, title, note })), [
      { id: 'i1', variant: 'pending', title: 'On boredom', note: 'fetching…' },
    ]);
  });

  it('gives each card its downloaded thumbnail, if any', () => {
    s.items.save({ id: 'with', sourceUrl: URL });
    s.markReady('with', { thumbW: 100, thumbH: 100 });
    s.thumbs.record({ itemId: 'with', fileUri: 'file:///thumbs/with.webp', thumbPath: 'u/thumbs/with.webp' });
    const cards = readPlace(s.sources, { kind: 'inbox' }, CARD_NOW)?.cards ?? [];
    assert.deepEqual(cards[0].media, { ratio: 1, naturalRatio: 1, uri: 'file:///thumbs/with.webp' });
  });

  it('lists one collection, newest first', () => {
    s.collections.create({ id: 'c1', name: 'Reading' });
    s.save('i1', 'c1');
    s.save('i2', 'c1');
    s.save('i3');
    const place = readPlace(s.sources, { kind: 'collection', id: 'c1' }, CARD_NOW);
    assert.equal(place?.title, 'Reading');
    assert.deepEqual(place?.cards.map(({ id }) => id), ['i2', 'i1']);
  });

  it('is null for a collection that is not on the device', () => {
    assert.equal(readPlace(s.sources, { kind: 'collection', id: 'gone' }, CARD_NOW), null);
  });
});

describe('the way back (#133)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
    s.collections.create({ id: 'c1', name: 'Reading' });
    ['hung', 'loose', 'kept'].forEach((id) => s.save(id, id === 'loose' ? null : 'c1'));
  });

  it('counts what was let go for Home\'s line', () => {
    ['hung', 'loose'].forEach((id) => s.items.archive(id));
    assert.equal(readHome(s.sources, AT).letGoCount, 2);
  });

  it('lists it, the latest let go first, each saying where it goes back to', () => {
    s.items.archive('hung');
    s.items.archive('loose');
    const place = readPlace(s.sources, { kind: 'letGo' }, CARD_NOW);
    assert.deepEqual(place?.cards.map(({ id, note }) => [id, note]), [['loose', 'from the Inbox'], ['hung', 'from Reading']]);
  });

  it('is called Let go, on plain paper', () => {
    const place = readPlace(s.sources, { kind: 'letGo' }, CARD_NOW);
    assert.deepEqual([place?.title, place?.room, place?.cards.length], ['Let go', null, 0]);
  });
});

describe('room colours in the lists (#85)', () => {
  let s: ReturnType<typeof setup>;
  const GREEN_ROOM = roomColours({ kind: 'family', family: 4, base: { h: 128, s: 0.6, l: 0.4 } })!;
  beforeEach(() => {
    s = setup();
    s.collections.create({ id: 'c1', name: 'Garden' });
    s.collections.create({ id: 'c2', name: 'New' });
  });

  it('gives each collection row its stored colour, or none when nothing it holds gives one (#96)', () => {
    s.rooms.save('c1', GREEN_ROOM);
    s.save('i2', 'c2');
    s.save('i1', 'c1');
    const rows = readHome(s.sources, AT).rooms.hanging;
    assert.deepEqual(rows.map(({ colours }) => colours?.light.colour ?? null), [GREEN_ROOM.light.colour, null]);
  });

  it('leaves a card in a room without colour on plain paper (#96)', () => {
    s.save('words', 'c2');
    assert.equal(readHome(s.sources, AT).recent[0]?.card.swatch, null);
  });

  it('leaves a room without colour unpainted (#96)', () => {
    assert.equal(readPlace(s.sources, { kind: 'collection', id: 'c2' }, CARD_NOW)?.room, null);
  });

  it('gives a card in a collection one of its room\'s print colours, and an unsorted card none', () => {
    s.rooms.save('c1', GREEN_ROOM);
    s.save('hung', 'c1');
    s.save('unsorted');
    const swatches = new Map(readHome(s.sources, AT).recent.map(({ card }) => [card.id, card.swatch]));
    assert.ok(GREEN_ROOM.light.prints.some((print) => print.colour === swatches.get('hung')?.light.colour));
    assert.equal(swatches.get('unsorted'), null);
  });

  it('never tints a post (ruled, unboxed)', () => {
    s.save('post', 'c1');
    s.update('post', { status: 'ready', kind: 'post', post: { text: 'A thread' } });
    assert.equal(readHome(s.sources, AT).recent[0]?.card.swatch, null);
  });

  it('gives a collection its room, and the Inbox none', () => {
    s.rooms.save('c1', GREEN_ROOM);
    const [room, inbox] = [readPlace(s.sources, { kind: 'collection', id: 'c1' }, CARD_NOW), readPlace(s.sources, { kind: 'inbox' }, CARD_NOW)];
    assert.deepEqual([room?.room?.light.colour, inbox?.room], [GREEN_ROOM.light.colour, null]);
  });
});
