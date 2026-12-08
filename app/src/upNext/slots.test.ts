/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lengthMinutes, pickFitsNow, pickStillWarm, type Candidate } from './slots.ts';

const NOW = new Date(2026, 11, 7, 9);
const daysAgo = (days: number) => new Date(2026, 11, 7 - days, 9).toISOString();

function aCandidate(overrides: Partial<Candidate> & { readonly id: string }): Candidate {
  return {
    createdAt: daysAgo(1),
    lastOpenedAt: null,
    rediscoveredOn: null,
    readAt: null,
    durationS: null,
    readingMin: null,
    carryOn: false,
    ...overrides,
  };
}

describe('pickStillWarm', () => {
  it('picks the oldest unopened save of the last 7 days', () => {
    const picked = pickStillWarm([aCandidate({ id: 'new', createdAt: daysAgo(1) }), aCandidate({ id: 'cooling', createdAt: daysAgo(6) })], NOW);
    assert.equal(picked?.id, 'cooling');
  });

  it('passes over anything saved more than 7 days ago', () => {
    assert.equal(pickStillWarm([aCandidate({ id: 'cold', createdAt: daysAgo(8) })], NOW), null);
  });

  it('passes over anything ever opened', () => {
    assert.equal(pickStillWarm([aCandidate({ id: 'seen', lastOpenedAt: daysAgo(2) })], NOW), null);
  });
});

describe('lengthMinutes', () => {
  it('rounds a video up to the minute', () => {
    assert.equal(lengthMinutes(aCandidate({ id: 'v', durationS: 61 })), 2);
  });

  it('takes an article reading time', () => {
    assert.equal(lengthMinutes(aCandidate({ id: 'a', readingMin: 7 })), 7);
  });

  it('is null when nothing says how long', () => {
    assert.equal(lengthMinutes(aCandidate({ id: 'x' })), null);
  });
});

describe('pickFitsNow', () => {
  const short = aCandidate({ id: 'short', readingMin: 3 });
  const eight = aCandidate({ id: 'eight', readingMin: 9 });
  const half = aCandidate({ id: 'half', durationS: 29 * 60 });
  const long = aCandidate({ id: 'long', readingMin: 80 });

  it('by day, picks 15 minutes or less, closest to 8', () => {
    assert.equal(pickFitsNow([short, eight, half], 'day')?.id, 'eight');
  });

  it('in the evening, picks over 15 minutes, closest to 30', () => {
    assert.equal(pickFitsNow([short, long, half], 'evening')?.id, 'half');
  });

  it('puts a carry-on item first, whatever its length', () => {
    const carryOn = aCandidate({ id: 'carry', carryOn: true });
    assert.equal(pickFitsNow([eight, carryOn], 'day')?.id, 'carry');
  });

  it('never picks something of unknown length', () => {
    assert.equal(pickFitsNow([aCandidate({ id: 'unknown' })], 'day'), null);
  });

  it('gives a tie to the newest save', () => {
    const older = aCandidate({ id: 'older', readingMin: 8, createdAt: daysAgo(5) });
    const newer = aCandidate({ id: 'newer', readingMin: 8, createdAt: daysAgo(2) });
    assert.equal(pickFitsNow([older, newer], 'day')?.id, 'newer');
  });

  it('finds nothing to fit the evening among short reads', () => {
    assert.equal(pickFitsNow([short, eight], 'evening'), null);
  });
});
