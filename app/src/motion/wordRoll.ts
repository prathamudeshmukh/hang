/** What a changing line keeps still and what rolls (#114): only the words from the first one that differs. */
export interface WordRoll {
  readonly stays: string;
  readonly from: string;
  readonly to: string;
}

const WORDS = /\S+\s*/g;

/** Each word with the space after it, so the part that stays keeps its trailing space. */
const wordsOf = (text: string): readonly string[] => text.match(WORDS) ?? [];

export function wordRoll(previous: string, next: string): WordRoll | null {
  if (previous === next) return null;
  const before = wordsOf(previous);
  const after = wordsOf(next);
  const kept = before.findIndex((word, index) => word !== after[index]);
  const stays = before.slice(0, kept === -1 ? before.length : kept).join('');
  return { stays, from: previous.slice(stays.length), to: next.slice(stays.length) };
}
