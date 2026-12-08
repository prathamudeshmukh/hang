/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, dayStart, nextUpNextChange, upNextDay } from './upNextDay.ts';

const at = (hour: number, minute = 0) => new Date(2026, 11, 7, hour, minute);

describe('upNextDay', () => {
  it('is the calendar day, by day, from 04:00', () => {
    assert.deepEqual(upNextDay(at(9)), { day: '2026-12-07', period: 'day' });
  });

  it('turns to evening at 18:00', () => {
    assert.deepEqual(upNextDay(at(18)), { day: '2026-12-07', period: 'evening' });
  });

  it('counts the small hours as the evening before', () => {
    assert.deepEqual(upNextDay(at(3, 59)), { day: '2026-12-06', period: 'evening' });
  });

  it('starts a new day at 04:00', () => {
    assert.deepEqual(upNextDay(at(4)), { day: '2026-12-07', period: 'day' });
  });
});

describe('dayStart', () => {
  it('is 04:00 local on that day', () => {
    assert.equal(dayStart('2026-12-07').getTime(), at(4).getTime());
  });
});

describe('addDays', () => {
  it('moves a day key across a month end', () => {
    assert.equal(addDays('2026-12-25', 14), '2027-01-08');
  });
});

describe('nextUpNextChange', () => {
  it('is 18:00 during the day', () => {
    assert.equal(nextUpNextChange(at(9)).getTime(), at(18).getTime());
  });

  it('is 04:00 tomorrow in the evening', () => {
    assert.equal(nextUpNextChange(at(20)).getTime(), new Date(2026, 11, 8, 4).getTime());
  });

  it('is 04:00 today in the small hours', () => {
    assert.equal(nextUpNextChange(at(1)).getTime(), at(4).getTime());
  });
});
