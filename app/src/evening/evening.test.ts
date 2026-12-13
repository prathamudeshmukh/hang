/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createItemsRepository } from '../db/itemsRepository.ts';
import { items, type Item } from '../db/schema.ts';
import { createTestDeps } from '../db/testing/testDb.ts';
import { createUpNextStore } from '../upNext/upNextStore.ts';
import { createEvening, type Notifier, type ScheduledNote } from './evening.ts';
import { createEveningStore } from './eveningStore.ts';

const MORNING = new Date(2026, 11, 11, 9);
const daysAgo = (days: number) => new Date(2026, 11, 11 - days, 9).toISOString();

function aNotifier(answer = true) {
  const scheduled: { notes: readonly ScheduledNote[] } = { notes: [] };
  const shown: ScheduledNote[] = [];
  const permission = { granted: false };
  const notifier: Notifier = {
    allowed: async () => permission.granted,
    ask: async () => {
      permission.granted = answer;
      return answer;
    },
    replaceAll: async (notes) => {
      scheduled.notes = notes;
    },
    show: async (note) => {
      shown.push(note);
    },
  };
  return { notifier, scheduled, shown, permission };
}

function setup({ answer = true } = {}) {
  const deps = createTestDeps();
  const repo = createItemsRepository(deps);
  const store = createEveningStore(deps.db);
  const fake = aNotifier(answer);
  const clock = { now: MORNING };
  const evening = createEvening({
    store,
    upNext: createUpNextStore(deps.db, repo),
    items: repo,
    notifier: fake.notifier,
    now: () => clock.now,
    warn: () => undefined,
  });
  const add = (id: string, changes: Partial<Item>) => {
    repo.save({ id, sourceUrl: `https://example.com/${id}` });
    deps.db.update(items).set(changes).where(eq(items.id, id)).run();
  };
  return { evening, store, add, clock, ...fake };
}

describe('evening', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
    s.add('warm', { createdAt: daysAgo(2), title: 'A warm one' });
  });

  it('schedules nothing until the ask is answered yes', async () => {
    await s.evening.reschedule();
    assert.deepEqual(s.scheduled.notes, []);
  });

  it("names tonight's item, by its title, over Up next's reason", async () => {
    await s.evening.answerAsk(true);
    assert.deepEqual(s.scheduled.notes.map(({ title, body, itemId }) => ({ title, body, itemId }))[0], { title: 'A warm one', body: 'still warm · saved Wednesday', itemId: 'warm' });
  });

  it('fires at the chosen time', async () => {
    await s.evening.answerAsk(true);
    await s.evening.setTime({ hour: 21, minute: 15 });
    assert.deepEqual(s.scheduled.notes[0]?.at, new Date(2026, 11, 11, 21, 15));
  });

  it('turns on only when Android allows it, and the ask is answered either way', async () => {
    s = setup({ answer: false });
    const allowed = await s.evening.answerAsk(true);
    assert.deepEqual([allowed, s.store.prefs().on, s.store.prefs().asked], [false, false, true]);
  });

  it('remembers a no without asking Android', async () => {
    await s.evening.answerAsk(false);
    assert.deepEqual([s.store.prefs().asked, s.permission.granted], [true, false]);
  });

  it('cancels every note when turned off', async () => {
    await s.evening.answerAsk(true);
    await s.evening.turnOff();
    assert.deepEqual(s.scheduled.notes, []);
  });

  it('turns itself off when the permission was taken back in Android settings', async () => {
    await s.evening.answerAsk(true);
    s.permission.granted = false;
    await s.evening.reschedule();
    assert.deepEqual([s.store.prefs().on, s.scheduled.notes.length], [false, 0]);
  });

  it('starts an afternoon choice at the start of the evening', async () => {
    await s.evening.answerAsk(true);
    await s.evening.setTime({ hour: 15, minute: 0 });
    assert.deepEqual(s.store.prefs().time, { hour: 18, minute: 0 });
  });

  it('plans nothing when the account is wiped while Android answers', async () => {
    await s.evening.answerAsk(true);
    s.permission.granted = true;
    const wipeDuringCheck = s.notifier.allowed;
    s.notifier.allowed = async () => {
      s.store.updatePrefs({ on: false });
      return wipeDuringCheck();
    };
    await s.evening.reschedule();
    assert.deepEqual(s.scheduled.notes, []);
  });

  it('names the item the dev link pinned, whatever the plan would choose', async () => {
    s.add('carried', { createdAt: daysAgo(40), readingMin: 12, lastOpenedAt: daysAgo(2), carryOn: true });
    await s.evening.showNow('warm');
    assert.deepEqual(s.shown.map(({ itemId, body }) => [itemId, body]), [['warm', 'still warm · saved Wednesday']]);
  });

  it('shows a note straight away for the dev link, without planning a night', async () => {
    await s.evening.showNow();
    assert.deepEqual([s.shown.map(({ itemId }) => itemId), s.store.named(new Date(2027, 0, 1))], [['warm'], []]);
  });
});
