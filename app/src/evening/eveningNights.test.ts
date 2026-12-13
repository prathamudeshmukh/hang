/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EVENING_TIME, eveningTime, upcomingNights } from './eveningNights.ts';

const at = (hour: number, minute = 0) => new Date(2026, 11, 11, hour, minute);
const daysOf = (now: Date, time = DEFAULT_EVENING_TIME) => upcomingNights(now, time).map(({ day }) => day);

describe('upcomingNights', () => {
  it('plans tonight, the next three nights and a week on', () => {
    assert.deepEqual(daysOf(at(9)), ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-18']);
  });

  it('fires each night at the chosen time', () => {
    const [tonight, tomorrow] = upcomingNights(at(9), { hour: 21, minute: 15 });
    assert.deepEqual([tonight.fireAt, tomorrow.fireAt], [new Date(2026, 11, 11, 21, 15), new Date(2026, 11, 12, 21, 15)]);
  });

  it('skips tonight once Hang is opened in the evening', () => {
    assert.equal(daysOf(at(18, 5))[0], '2026-12-12');
  });

  it('skips tonight once its time has passed', () => {
    assert.equal(daysOf(at(17), { hour: 16, minute: 0 })[0], '2026-12-12');
  });

  it('keeps tonight for an opening in the small hours, which belongs to the evening before', () => {
    assert.equal(daysOf(at(1))[0], '2026-12-11');
  });
});

describe('eveningTime', () => {
  it('keeps an evening time as chosen', () => {
    assert.deepEqual(eveningTime({ hour: 21, minute: 45 }), { hour: 21, minute: 45 });
  });

  it('holds an earlier choice, the small hours included, to the start of the evening', () => {
    assert.deepEqual([eveningTime({ hour: 15, minute: 10 }), eveningTime({ hour: 0, minute: 30 })], [{ hour: 18, minute: 0 }, { hour: 18, minute: 0 }]);
  });
});
