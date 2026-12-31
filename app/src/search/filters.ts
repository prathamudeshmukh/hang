import { localMidnight } from '../copy/calendar.ts';
import type { ItemKind } from '../db/schema.ts';
import { LAST_DAY_COUNTED, LAST_DAY_OF_LAST_WEEK } from '../feed/savedNote.ts';
import { chipLabel, KIND_ORDER } from '../grid/kindFilter.ts';

export type When = 'today' | 'yesterday' | 'thisWeek' | 'lastWeek' | 'pastMonth';

export interface Filters {
  readonly when: When | null;
  readonly kind: ItemKind | null;
}

export type Choice = { readonly row: 'when'; readonly value: When } | { readonly row: 'kind'; readonly value: ItemKind };

export interface SearchPill {
  readonly choice: Choice;
  readonly label: string;
  readonly on: boolean;
}

export const NO_FILTERS: Filters = { when: null, kind: null };

const WHEN_LABELS: readonly (readonly [When, string])[] = [
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['thisWeek', 'This week'],
  ['lastWeek', 'Last week'],
  ['pastMonth', 'Past month'],
];

const DAYS_IN_PAST_MONTH = 30;

/** Days ago, first and last included. The same count as `savedNote`, so a pill never disagrees with a row (#141). */
const DAYS_AGO: Readonly<Record<When, { readonly newest: number; readonly oldest: number }>> = {
  today: { newest: 0, oldest: 0 },
  yesterday: { newest: 1, oldest: 1 },
  thisWeek: { newest: 0, oldest: LAST_DAY_COUNTED },
  lastWeek: { newest: LAST_DAY_COUNTED + 1, oldest: LAST_DAY_OF_LAST_WEEK },
  pastMonth: { newest: 0, oldest: DAYS_IN_PAST_MONTH - 1 },
};

export interface WhenRange {
  readonly from: Date;
  /** Null when it runs to now: a time ahead of the clock counts as today, as in the notes. */
  readonly before: Date | null;
}

const midnightDaysAgo = (now: Date, days: number) => new Date(localMidnight(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)));

export function whenRange(when: When, now: Date): WhenRange {
  const { newest, oldest } = DAYS_AGO[when];
  return { from: midnightDaysAgo(now, oldest), before: newest === 0 ? null : midnightDaysAgo(now, newest - 1) };
}

export const hasFilter = ({ when, kind }: Filters) => when !== null || kind !== null;

const isOn = (filters: Filters, { row, value }: Choice) => filters[row] === value;

export function toggled(filters: Filters, choice: Choice): Filters {
  return { ...filters, [choice.row]: isOn(filters, choice) ? null : choice.value };
}

/** Two rows while the field is empty; one once something is typed, the chosen pills first. */
export function pillRows(filters: Filters, typed: boolean): readonly (readonly SearchPill[])[] {
  const toPill = (choice: Choice, label: string): SearchPill => ({ choice, label, on: isOn(filters, choice) });
  const when = WHEN_LABELS.map(([value, label]) => toPill({ row: 'when', value }, label));
  const kind = KIND_ORDER.map((value) => toPill({ row: 'kind', value }, chipLabel(value)));
  if (!typed) return [when, kind];
  const all = [...when, ...kind];
  return [[...all.filter(({ on }) => on), ...all.filter(({ on }) => !on)]];
}
