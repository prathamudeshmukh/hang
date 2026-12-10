/** How the title underline greets an arrival (DESIGN.md §7 "Entering a room"). */
export type RoomEntry = 'draw' | 'drawn' | 'none';

export interface Arrival {
  readonly place: 'collection' | 'inbox' | 'letGo';
  readonly reduceMotion: boolean;
}

/** Collections are rooms; the Inbox is a pile to empty and the let-go place a drawer, so neither is underlined (#34). */
export function roomEntry({ place, reduceMotion }: Arrival): RoomEntry {
  if (place !== 'collection') return 'none';
  return reduceMotion ? 'drawn' : 'draw';
}
