/** Whether the splash has lifted, so Home's arrival plays where someone can see it (#114). */
let hidden = false;
let waiting: readonly (() => void)[] = [];

export function markSplashHidden(): void {
  hidden = true;
  const toTell = waiting;
  waiting = [];
  toTell.forEach((tell) => tell());
}

/** Calls `tell` once the splash is gone (at once if it already is); the result stops waiting. */
export function whenSplashHidden(tell: () => void): () => void {
  if (hidden) {
    tell();
    return () => undefined;
  }
  waiting = [...waiting, tell];
  return () => {
    waiting = waiting.filter((each) => each !== tell);
  };
}
