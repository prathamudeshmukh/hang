import { countInWords } from '../home/homeCopy.ts';
import type { When } from './filters.ts';

/** Search's words (#141, DESIGN.md §8 "Search"). */
export const SEARCH_COPY = {
  open: 'Search',
  back: 'Back',
  field: 'Search titles, sites and what you’ve read',
  clear: 'Clear',
  none: 'Nothing hangs under that name yet.',
  clearFilters: 'Clear filters',
  letGo: 'let go',
  inbox: 'Inbox',
  inPost: 'in the post',
  inDescription: 'in the description',
  inTags: 'in its tags',
  inText: 'in the text',
  by: (name: string) => `by ${name}`,
  inRoom: (name: string) => `in ${name}`,
} as const;

const FROM: Readonly<Record<When, string>> = {
  today: 'today',
  yesterday: 'yesterday',
  thisWeek: 'this week',
  lastWeek: 'last week',
  pastMonth: 'the past month',
};

const plural = (count: number, one: string, many: string) => `${countInWords(count)} ${count === 1 ? one : many}`;

export function roomCount(things: number): string {
  return things === 0 ? 'room · nothing yet' : `room · ${plural(things, 'thing', 'things')}`;
}

export interface Found {
  readonly rooms: number;
  readonly things: number;
  /** The when pill, if it's on with nothing typed. */
  readonly when: When | null;
}

/** *five*; *one room, two things*; *four from last week* with only a pill on. */
export function countLine({ rooms, things, when }: Found): string {
  if (rooms > 0) return [plural(rooms, 'room', 'rooms'), ...(things > 0 ? [plural(things, 'thing', 'things')] : [])].join(', ');
  return when ? `${countInWords(things)} from ${FROM[when]}` : countInWords(things);
}
