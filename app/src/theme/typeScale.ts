/**
 * DESIGN.md §4 type scale. Newsreader's optical size can't be set at runtime on Android, so each size uses the
 * static cut built for it (scripts/build-fonts.py): Text (opsz 16) up to 18, Display (opsz 36) above.
 */
export const FONT_FILE = {
  textRegular: 'Newsreader-Text-Regular',
  textItalic: 'Newsreader-Text-Italic',
  displayBook: 'Newsreader-Display-Book',
  displayRegular: 'Newsreader-Display-Regular',
  displayItalicBook: 'Newsreader-Display-Italic-Book',
  displayItalic: 'Newsreader-Display-Italic',
  sansMedium: 'HankenGrotesk-Medium',
  sansSemiBold: 'HankenGrotesk-SemiBold',
} as const;

export type Voice = 'name' | 'note' | 'action';

interface ScaleEntry {
  readonly voice: Voice;
  readonly font: (typeof FONT_FILE)[keyof typeof FONT_FILE];
  readonly size: number;
  /** Line height as a multiple of the size. */
  readonly leading: number;
  /** Letter spacing as a fraction of the size (−3% = −0.03). */
  readonly tracking: number;
}

export const TYPE_SCALE = {
  /** Home's greeting and a collection's or the Inbox's title: room to fall back as the page scrolls (#115). */
  displayL: { voice: 'name', font: FONT_FILE.displayBook, size: 56, leading: 1.0, tracking: -0.03 },
  display: { voice: 'name', font: FONT_FILE.displayBook, size: 40, leading: 1.0, tracking: -0.03 },
  titleL: { voice: 'name', font: FONT_FILE.displayBook, size: 30, leading: 1.05, tracking: -0.02 },
  title: { voice: 'name', font: FONT_FILE.displayRegular, size: 26, leading: 1.1, tracking: -0.02 },
  /** The first Up next pick's title, under its wide print (#132). */
  titleM: { voice: 'name', font: FONT_FILE.textRegular, size: 22, leading: 1.15, tracking: 0 },
  titleS: { voice: 'name', font: FONT_FILE.textRegular, size: 18, leading: 1.15, tracking: 0 },
  bodyRead: { voice: 'name', font: FONT_FILE.textRegular, size: 17, leading: 1.6, tracking: 0 },
  note: { voice: 'note', font: FONT_FILE.textItalic, size: 13, leading: 1.35, tracking: 0 },
  /** Share sheet prompt (DESIGN.md §8): prompts are notes (§4). */
  prompt: { voice: 'note', font: FONT_FILE.textItalic, size: 15, leading: 1.3, tracking: 0 },
  /** An imageless link's description on its wall label (#58): about the page, a step over the caption's note. */
  label: { voice: 'note', font: FONT_FILE.textItalic, size: 14, leading: 1.35, tracking: 0 },
  /** Post text on a card (#29): the post is the content, so it's set as a name in the italic cut. */
  post: { voice: 'name', font: FONT_FILE.textItalic, size: 15, leading: 1.35, tracking: 0 },
  /** Who signs a post page's words, under the last line (#59): a name, upright. */
  imprint: { voice: 'name', font: FONT_FILE.textRegular, size: 16, leading: 1.25, tracking: 0 },
  /** Who wrote a post, above its words on a card (#58): a name, a step under the words. */
  byline: { voice: 'name', font: FONT_FILE.textRegular, size: 14, leading: 1.3, tracking: 0 },
  action: { voice: 'action', font: FONT_FILE.sansSemiBold, size: 15, leading: 1.2, tracking: 0 },
  actionS: { voice: 'action', font: FONT_FILE.sansSemiBold, size: 13, leading: 1.2, tracking: 0 },
  card: { voice: 'action', font: FONT_FILE.sansMedium, size: 13, leading: 1.25, tracking: 0 },
} as const satisfies Record<string, ScaleEntry>;

export type TypeToken = keyof typeof TYPE_SCALE;

/**
 * `post-fit` (DESIGN.md §4): a post page's words take the largest step that fits, never a size in between (#59).
 * Largest first; 56 to 36 are in the 350 weight, like the feed's titles.
 */
export const POST_FIT = [
  /** A short post grows past the scale's 40 so its words own the page (#110). */
  { size: 56, leading: 1.02, font: FONT_FILE.displayItalicBook },
  { size: 48, leading: 1.04, font: FONT_FILE.displayItalicBook },
  { size: 40, leading: 1.06, font: FONT_FILE.displayItalicBook },
  { size: 36, leading: 1.12, font: FONT_FILE.displayItalicBook },
  { size: 30, leading: 1.17, font: FONT_FILE.displayItalic },
  { size: 26, leading: 1.23, font: FONT_FILE.displayItalic },
  { size: 22, leading: 1.32, font: FONT_FILE.displayItalic },
  { size: 19, leading: 1.42, font: FONT_FILE.displayItalic },
] as const;

export type PostFitStep = (typeof POST_FIT)[number];
const POST_FIT_TRACKING = -0.012;

export interface TextStyleValues {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing: number;
}

/** Plain style values for a token; React Native scales them with the system font size. */
export function textStyle(token: TypeToken): TextStyleValues {
  const { font, size, leading, tracking } = TYPE_SCALE[token];
  return { fontFamily: font, fontSize: size, lineHeight: Math.round(size * leading), letterSpacing: size * tracking };
}

/** Tokens that belong to a voice, so a NoteText can never be set in an action face by mistake. */
export function tokensOf(voice: Voice): readonly TypeToken[] {
  return (Object.keys(TYPE_SCALE) as TypeToken[]).filter((token) => TYPE_SCALE[token].voice === voice);
}

/** CJK words fall back to a system face: set from the upright cut (or Android slants them) with room between lines. */
const CJK_LEADING = 1.4;
const UPRIGHT_OF: Record<PostFitStep['font'], string> = { [FONT_FILE.displayItalicBook]: FONT_FILE.displayBook, [FONT_FILE.displayItalic]: FONT_FILE.displayRegular };

export function postFitStyle({ font, size, leading }: PostFitStep, cjk = false): TextStyleValues {
  if (cjk) return { fontFamily: UPRIGHT_OF[font], fontSize: size, lineHeight: Math.round(size * Math.max(leading, CJK_LEADING)), letterSpacing: 0 };
  return { fontFamily: font, fontSize: size, lineHeight: Math.round(size * leading), letterSpacing: size * POST_FIT_TRACKING };
}
