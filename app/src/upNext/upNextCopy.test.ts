/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { anItem } from '../grid/testing/anItem.ts';
import { reasonNote, UP_NEXT_COPY } from './upNextCopy.ts';

const MONDAY_MORNING = new Date(2026, 11, 7, 9);
const MONDAY_EVENING = new Date(2026, 11, 7, 20);
const savedOn = (day: number, month = 11, year = 2026) => new Date(year, month, day, 12).toISOString();

describe('reasonNote', () => {
  it('says when a warm pick was saved, by weekday', () => {
    assert.equal(reasonNote(anItem({ createdAt: savedOn(2) }), { slot: 'warm', now: MONDAY_MORNING }), 'still warm · saved Wednesday');
  });

  it('says yesterday rather than its weekday', () => {
    assert.equal(reasonNote(anItem({ createdAt: savedOn(6) }), { slot: 'warm', now: MONDAY_MORNING }), 'still warm · saved yesterday');
  });

  it('says a week ago rather than today\'s weekday', () => {
    assert.equal(reasonNote(anItem({ createdAt: savedOn(30, 10) }), { slot: 'warm', now: MONDAY_MORNING }), 'still warm · saved a week ago');
  });

  it('fits now by day, with its length', () => {
    assert.equal(reasonNote(anItem({ readingMin: 6 }), { slot: 'fits', now: MONDAY_MORNING }), 'fits now · 6 min');
  });

  it('fits tonight in the evening, a video by its running time', () => {
    assert.equal(reasonNote(anItem({ durationS: 33 * 60 }), { slot: 'fits', now: MONDAY_EVENING }), 'fits tonight · 33 min');
  });

  it('carries on, ahead of fitting', () => {
    assert.equal(reasonNote(anItem({ carryOn: true, readingMin: 12 }), { slot: 'fits', now: MONDAY_MORNING }), 'carry on · 12 min');
  });

  it('says from the back, and the month it was saved', () => {
    assert.equal(reasonNote(anItem({ createdAt: savedOn(4, 10) }), { slot: 'back', now: MONDAY_MORNING }), 'from the back · saved in November');
  });

  it('gives the year once it is not this one', () => {
    assert.equal(reasonNote(anItem({ createdAt: savedOn(4, 2, 2025) }), { slot: 'back', now: MONDAY_MORNING }), 'from the back · saved in March 2025');
  });
});

describe('UP_NEXT_COPY', () => {
  it('names the section plainly', () => {
    assert.equal(UP_NEXT_COPY.section, 'Up next');
  });
});
