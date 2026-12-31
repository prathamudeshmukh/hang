/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { savedNote } from '../feed/savedNote.ts';
import { NO_FILTERS, pillRows, toggled, whenRange, type When } from './filters.ts';

const NOW = new Date(2026, 11, 31, 0, 30);
const savedDaysAgo = (days: number) => new Date(2026, 11, 31 - days, 23, 59);
const DAYS = Array.from({ length: 40 }, (_, days) => days);

function daysIn(when: When): readonly number[] {
  const { from, before } = whenRange(when, NOW);
  return DAYS.filter((days) => {
    const saved = savedDaysAgo(days);
    return saved >= from && (before === null || saved < before);
  });
}

const daysSaying = (words: string) => DAYS.filter((days) => savedNote(savedDaysAgo(days).toISOString(), NOW) === `saved ${words}`);

describe('whenRange', () => {
  it('agrees with the notes on today, yesterday and last week', () => {
    const pills = (['today', 'yesterday', 'lastWeek'] as const).map(daysIn);
    assert.deepEqual(pills, ['today', 'yesterday', 'last week'].map(daysSaying));
  });

  it('counts this week as today and the six days before', () => {
    assert.deepEqual(daysIn('thisWeek'), [0, 1, 2, 3, 4, 5, 6]);
  });

  it('counts the past month as thirty days', () => {
    assert.deepEqual([daysIn('pastMonth').length, daysIn('pastMonth').at(-1)], [30, 29]);
  });
});

describe('toggled', () => {
  it('picks one per row, and a second tap turns it off', () => {
    const video = toggled(NO_FILTERS, { row: 'kind', value: 'video' });
    const both = toggled(video, { row: 'when', value: 'today' });
    assert.deepEqual(both, { when: 'today', kind: 'video' });
    assert.deepEqual(toggled(both, { row: 'kind', value: 'video' }), { when: 'today', kind: null });
  });

  it('replaces the row’s other choice', () => {
    assert.deepEqual(toggled({ when: 'today', kind: null }, { row: 'when', value: 'lastWeek' }), { when: 'lastWeek', kind: null });
  });
});

describe('pillRows', () => {
  const labels = (rows: ReturnType<typeof pillRows>) => rows.map((row) => row.map(({ label }) => label));

  it('shows when and kind on two rows while the field is empty', () => {
    assert.deepEqual(labels(pillRows(NO_FILTERS, false)), [
      ['Today', 'Yesterday', 'This week', 'Last week', 'Past month'],
      ['Articles', 'Videos', 'Posts', 'Images', 'Links'],
    ]);
  });

  it('folds into one row once something is typed, the chosen ones first', () => {
    const [row, ...rest] = labels(pillRows({ when: 'lastWeek', kind: 'link' }, true));
    assert.deepEqual(row.slice(0, 3), ['Last week', 'Links', 'Today']);
    assert.deepEqual([row.length, rest.length], [10, 0]);
  });
});
