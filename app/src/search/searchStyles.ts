import { makeStyles } from '@/theme/theme';
import { RADIUS, SPACE } from '@/theme/tokens';
import { textStyle } from '@/theme/typeScale';

/** The thumbnail on a result and the square of colour on a room (DESIGN.md §8 "Search"). */
export const RESULT_THUMB = 50;
const FIELD_PADDING_X = 18;
const ROW_GAP = 14;

export const useSearchStyles = makeStyles(({ color }) => ({
  wall: { flex: 1, backgroundColor: color.wall },
  bar: { flexDirection: 'row', alignItems: 'center', paddingRight: SPACE.margin, paddingLeft: SPACE.tight },
  icon: { width: SPACE.touch, height: SPACE.touch, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, overflow: 'hidden' },
  field: { flex: 1, minHeight: SPACE.touch, flexDirection: 'row', alignItems: 'center', gap: SPACE.chip, borderWidth: 1, borderColor: color.ink, borderRadius: RADIUS.pill, paddingHorizontal: FIELD_PADDING_X },
  input: { flex: 1, padding: 0, color: color.ink },
  typed: textStyle('titleS'),
  /** The placeholder is a hint, so it's set as a note until something is typed. */
  hint: textStyle('prompt'),
  pills: { paddingTop: SPACE.inset, gap: SPACE.inset },
  pillRow: { flexDirection: 'row', gap: SPACE.chip, paddingHorizontal: SPACE.margin },
  results: { flex: 1 },
  list: { paddingHorizontal: SPACE.margin },
  count: { paddingTop: SPACE.rhythm, paddingBottom: SPACE.caption },
  row: { flexDirection: 'row', gap: ROW_GAP, paddingVertical: SPACE.inset, borderRadius: RADIUS.print },
  roomRow: { alignItems: 'center' },
  rule: { height: 1, backgroundColor: color.rule },
  thumb: { width: RESULT_THUMB, height: RESULT_THUMB, borderRadius: RADIUS.print, overflow: 'hidden', backgroundColor: color.raised },
  words: { flex: 1, gap: SPACE.hair },
  mark: { textDecorationLine: 'underline', textDecorationColor: color.accent },
  divider: { paddingTop: SPACE.margin, paddingBottom: SPACE.caption },
  none: { alignItems: 'center', paddingTop: SPACE.screenBottom, paddingHorizontal: SPACE.screenTop, gap: SPACE.inset },
  home: { position: 'absolute' },
}));
