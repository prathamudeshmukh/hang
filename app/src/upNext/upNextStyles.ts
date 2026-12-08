import { makeStyles } from '@/theme/theme';
import { RADIUS, SPACE } from '@/theme/tokens';

/** DESIGN.md §8 "Up next on Home": the first pick a full-width 16:9 print, the others 72dp rows. */
export const UP_NEXT_SIZE = { rowPrint: 72, wideRatio: 16 / 9 } as const;

const CARD_GAP = 14;
const ROW_GAP = 12;
/** Text words are short: pad them out to a 48dp target without moving the line. */
const WORD_SLOP = 14;
export const WORD_HIT_SLOP = { top: WORD_SLOP, bottom: WORD_SLOP, left: SPACE.caption, right: SPACE.caption } as const;

const print = { borderRadius: RADIUS.print, overflow: 'hidden' } as const;

export const useUpNextStyles = makeStyles(({ color }) => ({
  cards: { gap: CARD_GAP },
  wideFrame: { ...print, width: '100%', aspectRatio: UP_NEXT_SIZE.wideRatio, backgroundColor: color.raised },
  wideText: { marginTop: SPACE.caption, gap: SPACE.hair },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: ROW_GAP },
  rowFrame: { ...print, width: UP_NEXT_SIZE.rowPrint, height: UP_NEXT_SIZE.rowPrint, backgroundColor: color.raised },
  rowText: { flex: 1, gap: SPACE.hair },
  /** The reason on the left, the two words at the right; at large text sizes the words wrap under it. */
  noteLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: ROW_GAP },
  words: { flexDirection: 'row', alignItems: 'center', gap: SPACE.caption },
  undoLine: { marginTop: SPACE.caption, minHeight: SPACE.touch, flexDirection: 'row', alignItems: 'center', gap: SPACE.caption },
}));
