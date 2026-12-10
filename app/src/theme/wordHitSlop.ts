import { SPACE } from './tokens';

/** Text words are short: pad them out to a 48dp target without moving the line. */
const WORD_SLOP = 14;
export const WORD_HIT_SLOP = { top: WORD_SLOP, bottom: WORD_SLOP, left: SPACE.caption, right: SPACE.caption } as const;
