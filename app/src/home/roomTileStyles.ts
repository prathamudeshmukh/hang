import { makeStyles } from '@/theme/theme';
import { PEEK_EDGE, RADIUS, ROOM_SPACE, SPACE } from '@/theme/tokens';
import { PEEK_PICTURES } from './roomPeek';
import { textStyle } from '@/theme/typeScale';

/** DESIGN.md Home (#117): a square colour field, name top-left, three thumbnails along its foot. */
const TILE = {
  padding: SPACE.inset,
  peekGap: ROOM_SPACE.peekGap,
  columnGap: SPACE.inset,
  rowGap: SPACE.margin,
  perRow: 2,
  emptiesGap: ROOM_SPACE.emptiesTop,
  nameGap: SPACE.chip,
} as const;

export const TILES_PER_ROW = TILE.perRow;
export const TILE_COLUMN_GAP = TILE.columnGap;
export const TILE_PADDING = TILE.padding;
export const PEEK_GAP = TILE.peekGap;

/** A thumbnail's side in a tile of `size`: three across the inner width with two gaps. */
export const peekSide = (size: number) => (size - 2 * TILE.padding - (PEEK_PICTURES - 1) * TILE.peekGap) / PEEK_PICTURES;

export const useRoomTileStyles = makeStyles(({ color }) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: TILE.columnGap, rowGap: TILE.rowGap },
  /** Carries the shadow: the tile itself clips its grain and thumbnails. */
  frame: { borderRadius: RADIUS.print },
  tile: { aspectRatio: 1, borderRadius: RADIUS.print, overflow: 'hidden', backgroundColor: color.raised },
  ground: { backgroundColor: color.raised },
  face: { flex: 1, padding: TILE.padding, justifyContent: 'space-between' },
  peek: { flexDirection: 'row', gap: TILE.peekGap },
  thumb: { borderRadius: RADIUS.print, overflow: 'hidden', borderWidth: 1, borderColor: PEEK_EDGE },
  empties: { marginTop: TILE.emptiesGap, gap: SPACE.hair },
  names: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -TILE.nameGap },
  emptyRoom: { flexDirection: 'row', alignItems: 'center' },
  emptyName: { minHeight: SPACE.touch, justifyContent: 'center', paddingHorizontal: TILE.nameGap },
  newRoom: { flexDirection: 'row', marginTop: SPACE.hair },
  field: { alignSelf: 'stretch' },
  fieldColumn: { flex: 1, gap: SPACE.hair },
  input: {
    ...textStyle('titleS'),
    color: color.ink,
    minHeight: SPACE.touch,
    paddingHorizontal: ROOM_SPACE.fieldX,
    borderWidth: 1,
    borderColor: color.rule,
    borderRadius: RADIUS.pill,
    backgroundColor: color.raised,
  },
}));
