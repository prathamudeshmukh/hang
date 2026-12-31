/**
 * What was typed, as words. The FTS5 index splits text with `unicode61`; the marks and room names here follow the same
 * rules (word starts, no case, no accents), so what a row underlines is what the index matched.
 */

/** A piece of text and whether a typed word matched it. */
export interface MarkedPart {
  readonly text: string;
  readonly marked: boolean;
}

/** Shorter words start something in nearly every article, so they'd match them all (#141). */
const MIN_LETTERS_FOR_TEXT = 3;

const LETTER = String.raw`\p{L}\p{N}`;
const HAS_LETTER = new RegExp(`[${LETTER}]`, 'u');
const NOT_LETTERS = new RegExp(`[^${LETTER}\\p{M}]+`, 'gu');
const ACCENTS = /[\u0300-\u036f]/g;

export function queryWords(query: string): readonly string[] {
  return query.split(/\s+/).filter((word) => HAS_LETTER.test(word));
}

export function joinsText(word: string): boolean {
  return [...word].filter((char) => HAS_LETTER.test(char)).length >= MIN_LETTERS_FOR_TEXT;
}

const fold = (text: string) => text.normalize('NFD').replace(ACCENTS, '').toLowerCase();

interface Folded {
  readonly text: string;
  /** For each folded code unit, where its character starts in the original; one past the end closes the list. */
  readonly origins: readonly number[];
}

function foldWithOrigins(text: string): Folded {
  const chars = [...text];
  const folded = chars.map(fold);
  const starts = chars.reduce<readonly number[]>((all, char) => [...all, all[all.length - 1] + char.length], [0]);
  return { text: folded.join(''), origins: [...folded.flatMap((part, at) => Array.from({ length: part.length }, () => starts[at])), text.length] };
}

/** Matches the word where a word starts; inside it, any punctuation stands for any other, as in the index. */
function wordPattern(word: string): RegExp {
  const pieces = fold(word).split(NOT_LETTERS).filter((piece) => piece !== '');
  return new RegExp(`(?<![${LETTER}\\p{M}])${pieces.join(`[^${LETTER}\\p{M}]+`)}`, 'gu');
}

interface Span {
  readonly start: number;
  readonly end: number;
}

function spansOf(text: string, words: readonly string[]): readonly Span[] {
  const folded = foldWithOrigins(text);
  return words.flatMap((word) =>
    [...folded.text.matchAll(wordPattern(word))].map(({ index, 0: hit }) => ({ start: folded.origins[index], end: folded.origins[index + hit.length] })),
  );
}

function merged(spans: readonly Span[]): readonly Span[] {
  return [...spans]
    .sort((a, b) => a.start - b.start)
    .reduce<readonly Span[]>((all, span) => {
      const last = all.at(-1);
      if (!last || span.start > last.end) return [...all, span];
      return [...all.slice(0, -1), { start: last.start, end: Math.max(last.end, span.end) }];
    }, []);
}

/** The whole text in order, cut where typed words matched. */
export function markWords(text: string, words: readonly string[]): readonly MarkedPart[] {
  const spans = merged(spansOf(text, words));
  const parts = spans.flatMap(({ start, end }, at) => [
    { text: text.slice(at === 0 ? 0 : spans[at - 1].end, start), marked: false },
    { text: text.slice(start, end), marked: true },
  ]);
  return [...parts, { text: text.slice(spans.at(-1)?.end ?? 0), marked: false }].filter((part) => part.text !== '');
}

export function matchesWords(text: string, words: readonly string[]): boolean {
  const folded = fold(text);
  return words.every((word) => wordPattern(word).test(folded));
}
