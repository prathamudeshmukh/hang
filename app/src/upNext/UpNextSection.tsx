import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { EveningAsk } from '@/evening/EveningAsk';
import { useEveningTap } from '@/evening/useEveningTap';
import { useFeedOpener } from '@/feed/useFeedOpener';
import { hero } from '@/hero/appHero';
import { HeroScope } from '@/hero/HeroFace';
import { HOME_SCOPE } from '@/hero/origins';
import { useScrollersOrigin } from '@/hero/useOrigins';
import type { UpNextCard } from '@/home/homeLists';
import { useHomeStyles } from '@/home/homeStyles';
import { useHomeOnScreen } from '@/home/motion/useHomeOnScreen';
import { Arrive } from '@/motion/arrival/HomeArrival';
import { calmLayout } from '@/motion/calm';
import { NameText } from '@/theme/Text';
import { letGo, notNow, undoLetGo, type LetGoUndo } from './appUpNext';
import { shownPicks } from './shownPicks';
import { UndoLine } from './UndoLine';
import { UP_NEXT_COPY } from './upNextCopy';
import { cardArrives, cardLeaves } from './upNextMotion';
import { UpNextPrint } from './UpNextPrint';
import { useUpNextStyles } from './upNextStyles';

const heroIdle = () => hero.trip().phase === 'idle';

/**
 * Home is away while something covers it or a hero is in the air (#132): an opened pick waits for the flight back to
 * land on it, then leaves.
 */
function useAway(): boolean {
  const onScreen = useHomeOnScreen();
  const idle = useSyncExternalStore(hero.subscribe, heroIdle);
  return !onScreen || !idle;
}

type ShownPick = UpNextCard & { readonly itemId: string };

/** The picks to draw, holding what was on screen while Home is away (#132, #133); remembers what was last drawn. */
function useShownPicks(picks: readonly UpNextCard[], away: boolean): readonly UpNextCard[] {
  const [lastShown, setLastShown] = useState<readonly ShownPick[]>([]);
  const shown = shownPicks(picks.map((pick) => ({ ...pick, itemId: pick.card.id })), { away, lastShown });
  // React's "state from the previous render": what was on screen is what the next sight compares against.
  if (!sameShown(shown, lastShown)) setLastShown(shown);
  return shown;
}

/** Same cards, so a re-read that changed nothing doesn't render again. */
const sameShown = (a: readonly ShownPick[], b: readonly ShownPick[]) => a.length === b.length && a.every((pick, at) => pick.card === b[at]?.card && pick.reason === b[at]?.reason);

function useLetGoUndo() {
  const [undo, setUndo] = useState<LetGoUndo | null>(null);
  const onLetGo = useCallback((pick: UpNextCard) => setUndo(letGo(pick.card.id)), []);
  const onUndo = useCallback(() => {
    if (undo) undoLetGo(undo);
    setUndo(null);
  }, [undo]);
  const onExpire = useCallback(() => setUndo(null), []);
  return { undo, onLetGo, onUndo, onExpire };
}

const onNotNow = (pick: UpNextCard) => {
  notNow(pick.card.id);
};

/**
 * Up next (SPEC §5, DESIGN.md §8): the pick and two, under the greeting. Fewer picks, fewer cards; none and nothing to
 * undo, no section at all. A no fades its card and the next candidate slides up into its place.
 */
export function UpNextSection({ picks }: { readonly picks: readonly UpNextCard[] }) {
  const homeStyles = useHomeStyles();
  const styles = useUpNextStyles();
  const away = useAway();
  const shown = useShownPicks(picks, away);
  const ids = shown.map(({ card }) => card.id);
  const openFeed = useFeedOpener(ids, HOME_SCOPE.upNext);
  const { undo, onLetGo, onUndo, onExpire } = useLetGoUndo();
  useScrollersOrigin(HOME_SCOPE.upNext, ids, null);
  const cards = useMemo(() => shown.map(({ card }) => card), [shown]);
  useEveningTap({ cards, away, open: openFeed });
  if (shown.length === 0 && !undo) return null;
  return (
    <HeroScope scope={HOME_SCOPE.upNext}>
      <Arrive part="section" order={0} style={homeStyles.sectionLabel}>
        <View accessible accessibilityRole="header">
          <NameText token="titleS">{UP_NEXT_COPY.section}</NameText>
        </View>
      </Arrive>
      <Arrive part="upNext">
        <LayoutAnimationConfig skipEntering>
          <View style={styles.cards}>
            {shown.map((pick, order) => (
              <Animated.View key={pick.card.id} entering={cardArrives} exiting={cardLeaves} layout={calmLayout()}>
                <UpNextPrint pick={pick} wide={order === 0} onOpen={openFeed} onNotNow={onNotNow} onLetGo={onLetGo} />
              </Animated.View>
            ))}
          </View>
        </LayoutAnimationConfig>
        {undo ? <UndoLine key={undo.itemId} onUndo={onUndo} onExpire={onExpire} /> : null}
        {undo === null && shown.length > 0 ? <EveningAsk /> : null}
      </Arrive>
    </HeroScope>
  );
}
