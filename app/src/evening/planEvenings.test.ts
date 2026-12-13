/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { upcomingNights } from './eveningNights.ts';
import { planEvenings, type EveningCandidate, type EveningInput } from './planEvenings.ts';

const NOW = new Date(2026, 11, 11, 9);
const NIGHTS = upcomingNights(NOW, { hour: 20, minute: 30 });
const daysAgo = (days: number) => new Date(2026, 11, 11 - days, 9).toISOString();

function aCandidate(overrides: Partial<EveningCandidate> & { readonly id: string }): EveningCandidate {
  return { createdAt: daysAgo(1), lastOpenedAt: null, rediscoveredOn: null, readAt: null, durationS: null, readingMin: null, carryOn: false, notNowUntil: null, ...overrides };
}

const carried = aCandidate({ id: 'carried', createdAt: daysAgo(40), readingMin: 12, lastOpenedAt: daysAgo(2), carryOn: true });
const warm = aCandidate({ id: 'warm', createdAt: daysAgo(3) });
const long = aCandidate({ id: 'long', createdAt: daysAgo(20), readingMin: 30, lastOpenedAt: daysAgo(15) });
const old = aCandidate({ id: 'old', createdAt: daysAgo(200) });

function plan(overrides: Partial<EveningInput>) {
  return planEvenings({ today: '2026-12-11', nights: NIGHTS, candidates: [], todaysPicks: [], named: [], ...overrides });
}

const named = (overrides: Partial<EveningInput>) => plan(overrides).map(({ itemId }) => itemId);

describe('planEvenings', () => {
  it('names Carry on, then Still warm, then Fits now, then From the back', () => {
    assert.deepEqual(named({ candidates: [old, long, warm, carried] }), ['carried', 'warm', 'long', 'old', 'carried']);
  });

  it('says which slot each night came from, so Home can hang it there', () => {
    assert.deepEqual(plan({ candidates: [warm, carried] }).slice(0, 2).map(({ slot }) => slot), ['fits', 'warm']);
  });

  it("names tonight what Home already shows today, in Home's order", () => {
    const todaysPicks = [{ slot: 'back', itemId: 'old', carryOn: false, opened: false }, { slot: 'warm', itemId: 'warm', carryOn: false, opened: false }] as const;
    assert.deepEqual(named({ candidates: [warm, old], todaysPicks }).slice(0, 2), ['old', 'warm']);
  });

  it('never names an item it named in the last 7 days', () => {
    const nights = plan({ candidates: [warm, old], named: [{ night: '2026-12-05', itemId: 'warm' }] });
    assert.deepEqual(nights.slice(0, 2).map(({ day, itemId }) => [day, itemId]), [['2026-12-11', 'old'], ['2026-12-12', 'warm']]);
  });

  it('may name it again a week on', () => {
    assert.deepEqual(named({ candidates: [warm], named: [{ night: '2026-12-04', itemId: 'warm' }] }), ['warm']);
  });

  it("passes over Home's daytime Fits now, which the evening replaces", () => {
    const quick = aCandidate({ id: 'quick', createdAt: daysAgo(20), readingMin: 8, lastOpenedAt: daysAgo(15) });
    const todaysPicks = [{ slot: 'fits', itemId: 'quick', carryOn: false, opened: false }, { slot: 'warm', itemId: 'warm', carryOn: false, opened: false }] as const;
    assert.equal(named({ candidates: [quick, warm], todaysPicks })[0], 'warm');
  });

  it("keeps Home's carry-on pick, which stays first all day", () => {
    const todaysPicks = [{ slot: 'fits', itemId: 'carried', carryOn: true, opened: false }] as const;
    assert.equal(named({ candidates: [warm, carried], todaysPicks })[0], 'carried');
  });

  it("skips one of today's picks it named this week", () => {
    const todaysPicks = [{ slot: 'warm', itemId: 'warm', carryOn: false, opened: false }] as const;
    assert.equal(named({ candidates: [warm, old], todaysPicks, named: [{ night: '2026-12-10', itemId: 'warm' }] })[0], 'old');
  });

  it('waits for an item put off with Not now until its day comes', () => {
    const putOff = aCandidate({ id: 'putOff', createdAt: daysAgo(2), notNowUntil: '2026-12-13' });
    assert.deepEqual(plan({ candidates: [putOff] }).map(({ day }) => day), ['2026-12-13']);
  });

  it("leaves Home's picks alone when tonight is skipped", () => {
    const todaysPicks = [{ slot: 'back', itemId: 'old', carryOn: false, opened: false }] as const;
    const fromTomorrow = upcomingNights(new Date(2026, 11, 11, 19), { hour: 20, minute: 30 });
    assert.equal(named({ nights: fromTomorrow, candidates: [warm, old], todaysPicks })[0], 'warm');
  });

  it("names tonight only into a slot Home hasn't filled, so the two agree", () => {
    const warmer = aCandidate({ id: 'warmer', createdAt: daysAgo(5) });
    const todaysPicks = [{ slot: 'warm', itemId: 'warmer', carryOn: false, opened: false }] as const;
    const nights = plan({ candidates: [warm, warmer, old], todaysPicks, named: [{ night: '2026-12-10', itemId: 'warmer' }] });
    assert.deepEqual([nights[0]?.itemId, nights[0]?.slot], ['old', 'back']);
  });

  it("doesn't name tonight an opened pick, though its slot stays Home's", () => {
    const todaysPicks = [{ slot: 'warm', itemId: 'warm', carryOn: false, opened: true }] as const;
    assert.equal(named({ candidates: [warm, old], todaysPicks })[0], 'old');
  });

  it('drops a night with nothing to name', () => {
    assert.deepEqual(plan({ candidates: [] }), []);
  });
});
