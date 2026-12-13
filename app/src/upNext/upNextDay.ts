import { dayKey } from '../home/homeCopy.ts';

/** Up next's day (#132): it starts at 04:00, so a late session still belongs to the evening before. */
const DAY_STARTS_AT_HOUR = 4;
/** Fits now's evening half starts here and runs through the small hours. */
export const EVENING_FROM_HOUR = 18;

export type Period = 'day' | 'evening';

export interface UpNextMoment {
  /** Local `YYYY-MM-DD`, the shape of the server's `date` columns. */
  readonly day: string;
  readonly period: Period;
}

function calendarShift(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes());
}

export function upNextDay(now: Date): UpNextMoment {
  const hour = now.getHours();
  const smallHours = hour < DAY_STARTS_AT_HOUR;
  return {
    day: dayKey(smallHours ? calendarShift(now, -1) : now),
    period: smallHours || hour >= EVENING_FROM_HOUR ? 'evening' : 'day',
  };
}

function parseDay(day: string): { readonly year: number; readonly month: number; readonly date: number } {
  const [year, month, date] = day.split('-').map(Number);
  return { year, month: month - 1, date };
}

/** When an Up next day begins: 04:00 local. */
export function dayStart(day: string): Date {
  const { year, month, date } = parseDay(day);
  return new Date(year, month, date, DAY_STARTS_AT_HOUR);
}

export function addDays(day: string, days: number): string {
  const { year, month, date } = parseDay(day);
  return dayKey(new Date(year, month, date + days));
}

/** The next time the day or its half turns over, so a Home left open re-reads Up next then. */
export function nextUpNextChange(now: Date): Date {
  const today = (hour: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
  const hour = now.getHours();
  if (hour < DAY_STARTS_AT_HOUR) return today(DAY_STARTS_AT_HOUR);
  if (hour < EVENING_FROM_HOUR) return today(EVENING_FROM_HOUR);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, DAY_STARTS_AT_HOUR);
}
