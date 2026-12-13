import { EVENING_FROM_HOUR, upNextDay } from '../upNext/upNextDay.ts';

/** When the evening note fires, local time (#124). */
export interface EveningTime {
  readonly hour: number;
  readonly minute: number;
}

export const DEFAULT_EVENING_TIME: EveningTime = { hour: 20, minute: 30 };

/**
 * The note is an evening one (#124): Up next's evening half starts at 18:00, where a Fits now note's length belongs,
 * and a small-hours time would sit in the Up next day before it. An earlier choice starts the evening.
 */
export function eveningTime({ hour, minute }: EveningTime): EveningTime {
  return hour < EVENING_FROM_HOUR ? { hour: EVENING_FROM_HOUR, minute: 0 } : { hour, minute };
}

/** Tonight, the next three nights and a week on: unopened, Hang goes quiet on its own (SPEC §5). */
const NIGHT_OFFSETS = [0, 1, 2, 3, 7] as const;

/** One night's note: its Up next day, and when it fires. */
export interface Night {
  readonly day: string;
  readonly fireAt: Date;
}

const fireOn = (now: Date, offset: number, { hour, minute }: EveningTime) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute);

/** An evening visit has already shown Up next, so tonight's note would add nothing (#124). */
const tonightStands = (now: Date, fireAt: Date) => now < fireAt && now.getHours() < EVENING_FROM_HOUR;

/** The nights to schedule from `now`; the small hours count as before this evening, not after it. */
export function upcomingNights(now: Date, time: EveningTime): readonly Night[] {
  return NIGHT_OFFSETS.flatMap((offset) => {
    const fireAt = fireOn(now, offset, time);
    if (offset === 0 && !tonightStands(now, fireAt)) return [];
    return [{ day: upNextDay(fireAt).day, fireAt }];
  });
}
