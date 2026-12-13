/// <reference types="node" />
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { createTestDeps } from '../db/testing/testDb.ts';
import { DEFAULT_EVENING_TIME } from './eveningNights.ts';
import { createEveningStore } from './eveningStore.ts';
import type { PlannedNight } from './planEvenings.ts';

const NOW = new Date(2026, 11, 11, 9);

const night = (day: number, itemId: string): PlannedNight => ({ day: `2026-12-${day}`, fireAt: new Date(2026, 11, day, 20, 30), itemId, slot: 'warm' });

describe('eveningStore', () => {
  let store: ReturnType<typeof createEveningStore>;
  beforeEach(() => {
    store = createEveningStore(createTestDeps().db);
  });

  it('starts never asked, off, at the default time', () => {
    assert.deepEqual(store.prefs(), { on: false, asked: false, time: DEFAULT_EVENING_TIME });
  });

  it('keeps what was changed and leaves the rest', () => {
    store.updatePrefs({ asked: true, on: true });
    store.updatePrefs({ time: { hour: 21, minute: 15 } });
    assert.deepEqual(store.prefs(), { on: true, asked: true, time: { hour: 21, minute: 15 } });
  });

  it('counts a night as named once its time has passed', () => {
    store.replacePlan(NOW, [night(11, 'a'), night(12, 'b')]);
    assert.deepEqual(store.named(new Date(2026, 11, 11, 21)), [{ night: '2026-12-11', itemId: 'a' }]);
  });

  it('replaces the nights still to come, and keeps the ones that fired', () => {
    store.replacePlan(NOW, [night(11, 'a'), night(12, 'b')]);
    const later = new Date(2026, 11, 12, 9);
    store.replacePlan(later, [night(12, 'c')]);
    assert.deepEqual([store.noteFor('2026-12-11'), store.noteFor('2026-12-12')], [{ slot: 'warm', itemId: 'a' }, { slot: 'warm', itemId: 'c' }]);
  });

  it('forgets a night skipped since it was planned', () => {
    store.replacePlan(NOW, [night(11, 'a')]);
    store.replacePlan(new Date(2026, 11, 11, 19), []);
    assert.equal(store.noteFor('2026-12-11'), null);
  });

  it('drops notes older than a week, which no longer keep anything quiet', () => {
    store.replacePlan(new Date(2026, 11, 1, 9), [{ ...night(11, 'a'), day: '2026-12-01', fireAt: new Date(2026, 11, 1, 20, 30) }]);
    store.replacePlan(NOW, []);
    assert.deepEqual(store.named(NOW), []);
  });
});
