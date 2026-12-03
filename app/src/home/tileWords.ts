export interface TileWordsInput {
  /** Height a line of the name takes at the current font scale. */
  readonly nameLine: number;
  readonly countLine: number;
  /** Height left for words above the thumbnail row. */
  readonly room: number;
}

export interface TileWords {
  readonly nameLines: 1 | 2;
  readonly showCount: boolean;
  /** Room the name and count leave free above the thumbnail row: a room of words' title may rise into it. */
  readonly spare: number;
}

/**
 * Pure (#117): the tile stays square and its thumbnails stay put, so at large text sizes the words give way, the name's
 * second line first, then the count. The screen reader still hears both.
 */
export function tileWords({ nameLine, countLine, room }: TileWordsInput): TileWords {
  const nameLines = 2 * nameLine + countLine <= room ? 2 : 1;
  const showCount = nameLines * nameLine + countLine <= room;
  const used = nameLines * nameLine + (showCount ? countLine : 0);
  return { nameLines, showCount, spare: Math.max(0, room - used) };
}

/** At most three lines of a room's newest title fit where its thumbnails would go, and never fewer than one. */
const WORDS_MOST_LINES = 3;

export function wordsLines({ band, noteLine }: { readonly band: number; readonly noteLine: number }): number {
  return Math.max(1, Math.min(WORDS_MOST_LINES, Math.floor(band / noteLine)));
}
