import type { CreateOutcome } from '../../collections/createCollection.ts';
import type { Move } from '../moveItem.ts';
import { filingAdvance } from './filing.ts';

/** The item a chip files: its id and where it hangs now (null is the Inbox). */
export interface Fileable {
  readonly id: string;
  readonly placeId: string | null;
}

export interface FilerPorts {
  /** True when the item moved. */
  readonly move: (move: Move) => boolean;
  /** Tells TalkBack where it went; null is the Inbox. */
  readonly announce: (to: string | null) => void;
  readonly screenReader: () => boolean;
  readonly pending: { readonly start: () => void; readonly cancel: () => void };
  readonly createCollection: (name: string) => CreateOutcome;
  readonly syncNow: () => void;
}

/** What a page's chips do (#91): file, then move on after the pause, or stay (un-filing, TalkBack). */
export function createFiler({ move, announce, screenReader, pending, createCollection, syncNow }: FilerPorts) {
  const file = (item: Fileable, to: string | null) => {
    const reading = screenReader();
    const step = filingAdvance({ from: item.placeId, to, screenReader: reading });
    if (step === 'none' || !move({ id: item.id, from: item.placeId, to })) return;
    if (reading) announce(to);
    if (step === 'advance') pending.start();
    else pending.cancel();
  };
  const create = (item: Fileable, name: string): CreateOutcome => {
    const outcome = createCollection(name);
    if (outcome.kind === 'created') {
      file(item, outcome.choice.id);
      syncNow();
    }
    return outcome;
  };
  return { file, create };
}
