import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { openItem } from '@/home/appItemActions';
import type { FeedPage } from '../feedPage';
import { answerCarryOn } from './appCarryOn';
import { carryOnStep, IDLE, type CarryOnAnswer } from './carryOn';
import { CARRY_ON_COPY } from './carryOnCopy';
import type { CarryOnContextValue } from './carryOnContext';

/**
 * Carry on for one feed (#123): `open` is the page's Read/Watch/Open, AppState says when Hang went behind the browser
 * and came back. `openBrowserAsync` resolves at once on Android, so it can't say when the reader is back.
 */
export function useCarryOn(shownId: string | null): CarryOnContextValue & { readonly open: (page: FeedPage) => void } {
  const [state, dispatch] = useReducer(carryOnStep, IDLE);
  const shown = useRef(shownId);
  useEffect(() => {
    shown.current = shownId;
    dispatch({ kind: 'shown', shownId });
  }, [shownId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'background') dispatch({ kind: 'left' });
      if (appState === 'active') dispatch({ kind: 'returned', shownId: shown.current });
    });
    return () => subscription.remove();
  }, []);

  const asking = state.kind === 'asking';
  useEffect(() => {
    if (asking) AccessibilityInfo.announceForAccessibility(CARRY_ON_COPY.asked);
  }, [asking]);

  // A ref, not the render's state: two quick taps must write one answer, not both.
  const asked = useRef<string | null>(null);
  const askedId = state.kind === 'asking' ? state.id : null;
  useEffect(() => {
    asked.current = askedId;
  }, [askedId]);
  const answer = useCallback((given: CarryOnAnswer) => {
    const id = asked.current;
    if (id === null) return;
    asked.current = null;
    if (answerCarryOn(id, given)) dispatch({ kind: 'answered', answer: given });
    else asked.current = id;
  }, []);
  const open = useCallback((page: FeedPage) => {
    dispatch({ kind: 'opened', id: page.card.id, asks: page.asksFinished });
    void openItem(page.card).then((wentOut) => {
      if (!wentOut) dispatch({ kind: 'notOpened' });
    });
  }, []);

  return useMemo(() => ({ state, answer, open }), [state, answer, open]);
}
