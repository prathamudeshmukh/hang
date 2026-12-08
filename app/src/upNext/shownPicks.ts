interface Showable {
  readonly itemId: string;
  readonly opened: boolean;
}

export interface Sight {
  /** Home is covered (the feed, a room) or a hero is still in the air. */
  readonly away: boolean;
  /** The picks on screen when Home was last seen. */
  readonly lastShown: ReadonlySet<string>;
}

/**
 * Which picks Up next draws (#132): an opened pick stays put while Home is away, so the hero can land back on it,
 * and leaves once Home is seen again. One opened elsewhere, never on screen since, is simply gone.
 */
export function shownPicks<T extends Showable>(picks: readonly T[], { away, lastShown }: Sight): readonly T[] {
  return picks.filter(({ itemId, opened }) => !opened || (away && lastShown.has(itemId)));
}
