/**
 * A new piece is hung (#114): comparing Recently saved with what Home last showed, which prints drop in (in turn,
 * front first) and how many places each of the others moved, so it can start where it was and slide to where it is.
 */
export type PrintEntry =
  | { readonly kind: 'drop'; readonly order: number }
  /** Negative: it was that many places further left. */
  | { readonly kind: 'slide'; readonly places: number };

export interface StripHang {
  readonly entries: ReadonlyMap<string, PrintEntry>;
}

/** `lastShown` is null until Home has been on screen: the first sight of the strip is the arrival's (idea 1). */
export function stripHang(lastShown: readonly string[] | null, shown: readonly string[]): StripHang | null {
  if (!lastShown) return null;
  const before = new Map(lastShown.map((id, index) => [id, index]));
  const fresh = shown.filter((id) => !before.has(id));
  if (fresh.length === 0) return null;
  const entries = new Map<string, PrintEntry>();
  shown.forEach((id, index) => {
    const was = before.get(id);
    if (was === undefined) entries.set(id, { kind: 'drop', order: fresh.indexOf(id) });
    else if (was !== index) entries.set(id, { kind: 'slide', places: was - index });
  });
  return { entries };
}

export function printEntry(plan: StripHang | null, id: string): PrintEntry | null {
  return plan?.entries.get(id) ?? null;
}

/** A new print drops this far onto its nail. */
export const DROP_DP = 10;
/** After the others start moving along. */
const DROP_AFTER_MS = 80;
/** Several new prints drop in turn, front first. */
const DROP_STAGGER_MS = 45;

export interface HangStart {
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
}

const AT_REST: HangStart = { x: 0, y: 0, opacity: 1 };

/** Where a print starts before it settles: a dropping one above and unseen, a moving one where it hung before. */
export function hangStart(entry: PrintEntry, step: number): HangStart {
  return entry.kind === 'drop' ? { x: 0, y: -DROP_DP, opacity: 0 } : { ...AT_REST, x: entry.places * step };
}

export function hangDelayMs(entry: PrintEntry): number {
  return entry.kind === 'drop' ? DROP_AFTER_MS + entry.order * DROP_STAGGER_MS : 0;
}

/** What a print does with its entry now: hold at its start, play it, go back to its place, or nothing. */
export type HangStep = 'wait' | 'play' | 'reset' | 'rest';

export interface HangSituation {
  readonly entry: PrintEntry | null;
  /** The entry this print already played, by identity: Home coming back into view doesn't replay it. */
  readonly played: PrintEntry | null;
  /** Home is on screen. */
  readonly play: boolean;
  /** The print is holding at a start nobody has seen yet. */
  readonly waiting?: boolean;
}

export function hangStep({ entry, played, play, waiting = false }: HangSituation): HangStep {
  if (!entry || played === entry) return !entry && waiting ? 'reset' : 'rest';
  return play ? 'play' : 'wait';
}
