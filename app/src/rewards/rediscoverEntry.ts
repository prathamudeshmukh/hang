/** How Up next's From the back print appears (DESIGN.md §7 "Rediscover develops"). */
export type RediscoverEntry = 'develop' | 'developed';

export interface RediscoverSight {
  /** False only for the day's first From the back pick, on the read that picked it (#132). */
  readonly alreadyPicked: boolean;
  readonly reduceMotion: boolean;
}

/** Develops once a day: on the sight that picks it, never for a refill, never again until tomorrow's pick. */
export function rediscoverEntry({ alreadyPicked, reduceMotion }: RediscoverSight): RediscoverEntry {
  return alreadyPicked || reduceMotion ? 'developed' : 'develop';
}
