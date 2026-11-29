import { countWords } from './text.ts';

/**
 * Tells running text from the lines a page puts above it (#93): a tagline, a table of contents, a gallery label.
 * Used only on the opening, so a short heading-like line later in the article stays.
 */

/** Two of these in one line make it a list of links or labels, not a sentence. */
const SEPARATORS = /[·|•]/g;
const MIN_SEPARATORS = 2;
/** Below this many words a line has to end like a sentence to count as one. */
const MIN_FREE_WORDS = 8;
const SENTENCE_END = /[.!?:…"”'’]$/;

const isSeparatedList = (line: string) => (line.match(SEPARATORS)?.length ?? 0) >= MIN_SEPARATORS;
const endsLikeSentence = (line: string) => SENTENCE_END.test(line);

export function isProse(line: string): boolean {
  if (isSeparatedList(line)) return false;
  return endsLikeSentence(line) || countWords(line) >= MIN_FREE_WORDS;
}

/** Everything from the first line of prose on; nothing when no line is prose. */
export function fromFirstProse(lines: readonly string[]): readonly string[] {
  const start = lines.findIndex(isProse);
  return start === -1 ? [] : lines.slice(start);
}
