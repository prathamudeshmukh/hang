/** The feed's ⋯ sheet and what a page says after it (#133, DESIGN.md §8). */
export const LET_GO_COPY = {
  more: 'More',
  letGo: 'Let go',
  letGoHint: 'off the wall, kept under let go',
  notNow: 'Not now',
  notNowHint: 'back in two weeks',
  bringBack: 'Bring back',
  bringBackHint: 'back where it hung',
  letGoNote: 'let go',
  notNowNote: 'not now · back in two weeks',
  back: 'back',
  inbox: 'the Inbox',
} as const;

/** What TalkBack hears once a no is done; the page stays put for it (#133). */
export function noAnnouncement(choice: 'notNow' | 'letGo' | 'bringBack', backTo: string): string {
  if (choice === 'letGo') return 'Let go';
  if (choice === 'notNow') return 'Not now. Back in two weeks';
  return `Back in ${backTo}`;
}
