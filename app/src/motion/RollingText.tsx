import { useMemo, useState, type ReactElement } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Keyframe, LayoutAnimationConfig } from 'react-native-reanimated';
import { MOTION } from '@/theme/tokens';
import { CALM, calmLayout } from './calm';
import { wordRoll } from './wordRoll';

/** Android drops a space at the end of a Text from its width, so the part that stays ends in a no-break space. */
const keepTrailingSpace = (stays: string) => stays.replace(/\s+$/, '\u00A0');

/** How far a word travels, as a share of its own height (DESIGN.md §7 "Home: what changed"). */
const TRAVEL = 0.4;
/** The new word rises just behind the old one leaving. */
const RISE_DELAY_MS = 60;

interface Line {
  readonly stays: string;
  readonly word: string;
  /** Remounts the rolling word, so it enters and the old one exits. */
  readonly turn: number;
}

/** Follows `text`, remembering what to keep still; the first line ever shown doesn't roll. */
function useLine(text: string): Line {
  const [line, setLine] = useState<Line & { readonly text: string }>({ text, stays: '', word: text, turn: 0 });
  // React's "state from the previous render": the next line is set during render, before anything is drawn.
  const roll = wordRoll(line.text, text);
  if (roll) {
    const next = { text, stays: roll.stays, word: roll.to, turn: line.turn + 1 };
    setLine(next);
    return next;
  }
  return line;
}

function useRollKeyframes(height: number) {
  return useMemo(() => {
    const travel = height * TRAVEL;
    const enter = new Keyframe({
      0: { opacity: 0, transform: [{ translateY: travel }] },
      100: { opacity: 1, transform: [{ translateY: 0 }], easing: CALM },
    }).duration(MOTION.baseMs).delay(RISE_DELAY_MS);
    const exit = new Keyframe({
      0: { opacity: 1, transform: [{ translateY: 0 }] },
      100: { opacity: 0, transform: [{ translateY: -travel }], easing: CALM },
    }).duration(MOTION.quickMs);
    return { enter, exit };
  }, [height]);
}

interface RollingTextProps {
  readonly text: string;
  /** Draws a piece of the line in its voice; called for the part that stays and for the rolling word. */
  readonly children: (part: string) => ReactElement;
}

/**
 * A line whose changed word steps up and out while the new one rises in (#114): counts and the greeting. Only the
 * words from the first that differs move; the space for them resizes over 340ms. Reduce motion: it just changes.
 */
export function RollingText({ text, children }: RollingTextProps) {
  const { stays, word, turn } = useLine(text);
  const [height, setHeight] = useState(0);
  const { enter, exit } = useRollKeyframes(height);
  const measure = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);
  return (
    <View style={styles.line}>
      {stays ? children(keepTrailingSpace(stays)) : null}
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={turn} onLayout={measure} entering={enter} exiting={exit} layout={calmLayout()}>
          {children(word)}
        </Animated.View>
      </LayoutAnimationConfig>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
});
