/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planUpNext, type PickRow, type UpNextInput } from './planUpNext.ts';
import type { Candidate } from './slots.ts';

const MORNING = new Date(2026, 11, 7, 9);
const EVENING = new Date(2026, 11, 7, 20);
const daysAgo = (days: number) => new Date(2026, 11, 7 - days, 9).toISOString();
const PICKED_AT = new Date(2026, 11, 7, 8).toISOString();

function aCandidate(overrides: Partial<Candidate> & { readonly id: string }): Candidate {
  return { createdAt: daysAgo(1), lastOpenedAt: null, rediscoveredOn: null, readAt: null, durationS: null, readingMin: null, carryOn: false, ...overrides };
}

const warm = aCandidate({ id: 'warm', createdAt: daysAgo(3) });
const quick = aCandidate({ id: 'quick', createdAt: daysAgo(20), readingMin: 8, lastOpenedAt: daysAgo(15) });
const long = aCandidate({ id: 'long', createdAt: daysAgo(20), readingMin: 30, lastOpenedAt: daysAgo(15) });
const old = aCandidate({ id: 'old', createdAt: daysAgo(200), rediscoveredOn: '2026-01-02' });

const row = (overrides: Partial<PickRow> & Pick<PickRow, 'slot' | 'itemId'>): PickRow => ({ pickedAt: PICKED_AT, refill: false, stampBefore: null, ...overrides });

function plan(overrides: Partial<UpNextInput>) {
  return planUpNext({ now: MORNING, rows: [], candidates: [], pickedItems: new Map(), ...overrides });
}

describe('planUpNext', () => {
  it('fills each slot once and keeps what it picked', () => {
    const { picks, writes } = plan({ candidates: [warm, quick, old] });
    assert.deepEqual(picks.map(({ slot, itemId }) => [slot, itemId]), [['warm', 'warm'], ['fits', 'quick'], ['back', 'old']]);
    assert.deepEqual(writes.map(({ slot, itemId }) => [slot, itemId]), [['warm', 'warm'], ['fits:day', 'quick'], ['back', 'old']]);
  });

  it('remembers the stamp a From the back pick had, so an Undo can put it back', () => {
    const { writes } = plan({ candidates: [old] });
    assert.deepEqual(writes, [{ slot: 'back', itemId: 'old', pickedAt: MORNING.toISOString(), refill: false, stampBefore: '2026-01-02' }]);
  });

  it('never fills two slots with one item', () => {
    const warmAndQuick = aCandidate({ id: 'both', createdAt: daysAgo(2), readingMin: 8 });
    assert.deepEqual(plan({ candidates: [warmAndQuick] }).picks.map(({ slot }) => slot), ['warm']);
  });

  it('drops an empty slot and writes nothing for it', () => {
    const { picks, writes } = plan({ candidates: [warm] });
    assert.deepEqual([picks.length, writes.length], [1, 1]);
  });

  it('keeps the stored pick for the day, even when a better one arrives', () => {
    const fresher = aCandidate({ id: 'fresher', createdAt: daysAgo(6) });
    const { picks, writes } = plan({ rows: [row({ slot: 'warm', itemId: 'warm' })], candidates: [warm, fresher] });
    assert.deepEqual([picks[0].itemId, picks[0].fresh, writes.length], ['warm', false, 0]);
  });

  it('refills a slot whose pick was turned down, and marks it a refill', () => {
    const other = aCandidate({ id: 'other', createdAt: daysAgo(150) });
    const { picks, writes } = plan({ rows: [row({ slot: 'back', itemId: 'gone' })], candidates: [other] });
    assert.deepEqual([picks[0].itemId, writes[0].refill], ['other', true]);
  });

  it('lets an opened pick leave without a refill', () => {
    const rows = [row({ slot: 'warm', itemId: 'opened' })];
    const { picks, writes } = plan({ rows, candidates: [warm], pickedItems: new Map([['opened', { lastOpenedAt: MORNING.toISOString(), carryOn: false }]]) });
    assert.deepEqual([picks.map(({ itemId, opened }) => [itemId, opened]), writes.length], [[['opened', true]], 0]);
  });

  it('picks Fits now again for the evening', () => {
    const rows = [row({ slot: 'fits:day', itemId: 'quick' })];
    const { picks } = plan({ now: EVENING, rows, candidates: [quick, long] });
    assert.deepEqual(picks.map(({ itemId }) => itemId), ['long']);
  });

  it('keeps Fits now done for the day once its day pick was opened', () => {
    const rows = [row({ slot: 'fits:day', itemId: 'quick' })];
    const { picks } = plan({ now: EVENING, rows, candidates: [long], pickedItems: new Map([['quick', { lastOpenedAt: MORNING.toISOString(), carryOn: false }]]) });
    assert.deepEqual(picks.map(({ itemId, opened }) => [itemId, opened]), [['quick', true]]);
  });

  it('keeps an opened carry-on pick first while it waits to leave', () => {
    const rows = [row({ slot: 'warm', itemId: 'warm' }), row({ slot: 'fits:day', itemId: 'carry' })];
    const pickedItems = new Map([['warm', { lastOpenedAt: null, carryOn: false }], ['carry', { lastOpenedAt: MORNING.toISOString(), carryOn: true }]]);
    assert.deepEqual(plan({ rows, candidates: [warm], pickedItems }).picks.map(({ itemId }) => itemId), ['carry', 'warm']);
  });

  it('puts a carry-on pick first', () => {
    const carryOn = aCandidate({ id: 'carry', createdAt: daysAgo(40), carryOn: true, lastOpenedAt: daysAgo(2) });
    assert.deepEqual(plan({ candidates: [warm, carryOn] }).picks.map(({ itemId }) => itemId), ['carry', 'warm']);
  });

  describe("tonight's evening note (#124)", () => {
    const warmer = aCandidate({ id: 'warmer', createdAt: daysAgo(5) });
    const longish = aCandidate({ id: 'longish', createdAt: daysAgo(20), readingMin: 20, lastOpenedAt: daysAgo(15) });

    it('hangs the item the note names in its slot', () => {
      const { picks } = plan({ candidates: [warm, warmer], evening: { slot: 'warm', itemId: 'warm' } });
      assert.equal(picks.find(({ slot }) => slot === 'warm')?.itemId, 'warm');
    });

    it('keeps a pick the day already holds', () => {
      const rows = [row({ slot: 'warm', itemId: 'warmer' })];
      const { picks } = plan({ rows, candidates: [warm, warmer], evening: { slot: 'warm', itemId: 'warm' } });
      assert.equal(picks.find(({ slot }) => slot === 'warm')?.itemId, 'warmer');
    });

    it("waits for the evening to hang a Fits now note, whose length suits the evening", () => {
      const { picks } = plan({ candidates: [quick, longish], evening: { slot: 'fits', itemId: 'longish' } });
      assert.equal(picks.find(({ slot }) => slot === 'fits')?.itemId, 'quick');
    });

    it('hangs a Fits now note in the evening', () => {
      const { picks } = plan({ now: EVENING, candidates: [long, longish], evening: { slot: 'fits', itemId: 'longish' } });
      assert.equal(picks.find(({ slot }) => slot === 'fits')?.itemId, 'longish');
    });

    it('picks as usual when the named item is no longer a candidate', () => {
      const { picks } = plan({ candidates: [warmer], evening: { slot: 'warm', itemId: 'warm' } });
      assert.equal(picks[0]?.itemId, 'warmer');
    });
  });
});
