import { MONTHS } from '../copy/calendar.ts';

/** Home's words for times, dates and counts (DESIGN.md §9). English only, so no Intl dependency on Hermes. */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const COUNT_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const;

const MORNING_FROM_HOUR = 5;
const AFTERNOON_FROM_HOUR = 12;
const EVENING_FROM_HOUR = 18;

/** Night counts as evening: "Good night" reads as a goodbye. */
export function greetingFor(now: Date): string {
  const hour = now.getHours();
  if (hour >= MORNING_FROM_HOUR && hour < AFTERNOON_FROM_HOUR) return 'Good morning';
  if (hour >= AFTERNOON_FROM_HOUR && hour < EVENING_FROM_HOUR) return 'Good afternoon';
  return 'Good evening';
}

const GREETING_CHANGES = [MORNING_FROM_HOUR, AFTERNOON_FROM_HOUR, EVENING_FROM_HOUR] as const;

/** When the greeting next turns over, so a Home left open rolls to it (#114). */
export function nextGreetingChange(now: Date): Date {
  const hour = GREETING_CHANGES.find((from) => from > now.getHours());
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour ?? MORNING_FROM_HOUR);
  return hour === undefined ? new Date(next.getFullYear(), next.getMonth(), next.getDate() + 1, MORNING_FROM_HOUR) : next;
}

export function dayLine(now: Date): string {
  return `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}

/** The local calendar date as `YYYY-MM-DD`, the shape of the server's `date` columns. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** When a Rediscover pick was saved: "from March", with the year once it isn't this one. */
export function savedMonthNote(createdAt: string, today: Date): string | null {
  const saved = new Date(createdAt);
  if (Number.isNaN(saved.getTime())) return null;
  const month = MONTHS[saved.getMonth()];
  return saved.getFullYear() === today.getFullYear() ? `from ${month}` : `from ${month} ${saved.getFullYear()}`;
}

export function countInWords(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

/** The way into the Inbox on Home (#97): the pill names where it goes; TalkBack also hears what waits there. */
/** Home's rooms (#117). */
export const ROOM_COPY = { nothingYet: 'nothing hanging yet', newRoom: '＋ New room', nameTheRoom: 'Name the room' } as const;

/** "Fun, two things": a screen reader hears what a room's count counts; an empty room is "nothing yet". */
export function roomLabel(name: string, count: number): string {
  if (count === 0) return `${name}, nothing yet`;
  return `${name}, ${countInWords(count)} ${count === 1 ? 'thing' : 'things'}`;
}

export function inboxPill(unsorted: number): { readonly label: string; readonly accessibilityLabel: string } {
  const count = countInWords(unsorted);
  return { label: `Inbox · ${count}`, accessibilityLabel: `Open the Inbox, ${count} unsorted` };
}

/** The way back (#133): Home's line and the place screen it opens. */
export const LET_GO_PLACE = { title: 'Let go', line: 'let go' } as const;

/** *let go · four* under the rooms; TalkBack hears what it opens. */
export function letGoLine(count: number): { readonly count: string; readonly accessibilityLabel: string } {
  const words = countInWords(count);
  return { count: words, accessibilityLabel: `Let go, ${words}. Opens what you let go` };
}

/** Where a let-go print goes back to: *from Reading*; *from the Inbox* when it had no room or the room is gone. */
export function fromNote(roomName: string | null): string {
  return roomName === null ? 'from the Inbox' : `from ${roomName}`;
}

const EMPTY_WALL = {
  /** An Inbox emptied by filing is done, not broken (#91). */
  inbox: 'Everything’s hung.',
  collection: 'An empty wall. Share anything from another app to hang it here.',
  letGo: 'Nothing let go.',
} as const;

/** What an empty Inbox or collection says under its title. */
export function emptyWallNote(place: keyof typeof EMPTY_WALL): string {
  return EMPTY_WALL[place];
}
