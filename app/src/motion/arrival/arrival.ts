/**
 * The lights come up (#114): the first time Home is shown for an account in this app process, it arrives in the
 * order it's read. Words first, then the prints settle onto their nails left to right, then the rooms.
 */
export type Arrival = 'play' | 'fade' | 'still';

export interface ArrivalSource {
  /** The account Home last arrived for in this process, if any. */
  readonly playedFor: string | null;
  readonly account: string;
  readonly reduceMotion: boolean;
}

/** A font-size change remounts Home: same account, so it stays still. Reduce motion: the page cross-fades in. */
export function arrivalFor({ playedFor, account, reduceMotion }: ArrivalSource): Arrival {
  if (playedFor === account) return 'still';
  return reduceMotion ? 'fade' : 'play';
}

/** `section`: 0 is Up next's name, 1 Recently saved's. `room`: 0 is the Collections name, then each tile, then the foot. */
export type ArrivalPart = 'date' | 'greeting' | 'section' | 'upNext' | 'print' | 'room';

export interface Cue {
  readonly delayMs: number;
  readonly durationMs: number;
  /** Where it starts, in dp below (positive) or above (negative) its place. */
  readonly fromY: number;
}

const BASE_MS = 340;
const SLOW_MS = 600;
/** Past this many, prints and rooms are off screen: they come with the last one seen, so nothing trails on. */
const MOST_STAGGERED = 6;

const DATE = { atMs: 0, fromY: 0 } as const;
const GREETING = { atMs: 60, fromY: 8 } as const;
const SECTION_AT_MS = [200, 480] as const;
/** Up next's cards come with their name, ahead of Recently saved (#132). */
const UP_NEXT_AT_MS = 260;
const PRINTS = { atMs: 540, apartMs: 45, fromY: -6 } as const;
const ROOMS = { atMs: 600, apartMs: 60, fromY: 6 } as const;

const staggered = (start: number, apart: number, order: number) => start + Math.min(order, MOST_STAGGERED) * apart;

export function arrivalCue(part: ArrivalPart, order = 0): Cue {
  switch (part) {
    case 'date':
      return { delayMs: DATE.atMs, durationMs: BASE_MS, fromY: DATE.fromY };
    case 'greeting':
      return { delayMs: GREETING.atMs, durationMs: SLOW_MS, fromY: GREETING.fromY };
    case 'section':
      return { delayMs: SECTION_AT_MS[Math.min(order, SECTION_AT_MS.length - 1)], durationMs: BASE_MS, fromY: 0 };
    case 'print':
      return { delayMs: staggered(PRINTS.atMs, PRINTS.apartMs, order), durationMs: BASE_MS, fromY: PRINTS.fromY };
    case 'upNext':
      return { delayMs: UP_NEXT_AT_MS, durationMs: BASE_MS, fromY: 0 };
    case 'room':
      return { delayMs: staggered(ROOMS.atMs, ROOMS.apartMs, order), durationMs: BASE_MS, fromY: ROOMS.fromY };
  }
}
