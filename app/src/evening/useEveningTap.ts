import { useEffect, useState, useSyncExternalStore } from 'react';
import type { CardModel } from '@/grid/cardModel';
import { arrivalCue } from '@/motion/arrival/arrival';
import { useArrivalDelay } from '@/motion/arrival/HomeArrival';
import { eveningTaps } from './appEvening';
import { tapStep } from './eveningTap';

/** Home's arrival has played Up next in (#114): only then is there a card for the hero to fly from. */
function useUpNextArrived(): boolean {
  const delay = useArrivalDelay('upNext');
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (delay === null) return undefined;
    const timer = setTimeout(() => setArrived(true), delay === 0 ? 0 : delay + arrivalCue('upNext').durationMs);
    return () => clearTimeout(timer);
  }, [delay]);
  return arrived;
}

/** A tapped evening note (#124) opens the feed from its Up next card, as a tap on the card would. */
export function useEveningTap({ cards, away, open }: { readonly cards: readonly CardModel[]; readonly away: boolean; readonly open: (card: CardModel) => void }): void {
  const pending = useSyncExternalStore(eveningTaps.subscribe, eveningTaps.peek);
  const arrived = useUpNextArrived();
  useEffect(() => {
    const step = tapStep(pending, { shownIds: cards.map(({ id }) => id), away, arrived, now: Date.now() });
    if (step === 'idle' || step === 'wait') return;
    eveningTaps.take();
    const card = cards.find(({ id }) => id === pending?.itemId);
    if (step === 'open' && card) open(card);
  }, [pending, cards, away, arrived, open]);
}
