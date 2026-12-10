interface Showable {
  readonly itemId: string;
  readonly opened: boolean;
}

export interface Sight<T extends Showable> {
  /** Home is covered (the feed, a room) or a hero is still in the air. */
  readonly away: boolean;
  /** The picks on screen when Home was last seen. */
  readonly lastShown: readonly T[];
}

/**
 * Which picks Up next draws (#132, #133). While Home is away it keeps what was on screen, so the hero lands back on a
 * pick opened, put off or let go in the feed; once Home is seen again those leave and refills slide in. A pick opened
 * elsewhere, never on screen since, is simply gone.
 */
export function shownPicks<T extends Showable>(picks: readonly T[], { away, lastShown }: Sight<T>): readonly T[] {
  if (away && lastShown.length > 0) {
    const now = new Map(picks.map((pick) => [pick.itemId, pick]));
    return lastShown.map((shown) => now.get(shown.itemId) ?? shown);
  }
  return picks.filter(({ opened }) => !opened);
}
