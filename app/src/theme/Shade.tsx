import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { shadeStops, type ShadeEdge, type ShadeTone } from './shadeStops';
import { useTheme } from './theme';

/** The feed's shade (#31): 55% wall at the edge, fading over the whole height. */
const FEED_SHAPE = { hold: 0, opacity: 0.55 } as const;

interface ShadeProps {
  /** The edge the shade is strongest at. */
  readonly edge: ShadeEdge;
  readonly tone?: ShadeTone;
  /** How it holds and how strong it is; the feed's shape by default. */
  readonly shape?: { readonly hold: number; readonly opacity: number };
  readonly style?: ViewStyle;
}

/** A gradient from a wall colour at one edge to nothing, so ink and system icons stay readable over a picture. */
export function Shade({ edge, tone = 'wall', shape = FEED_SHAPE, style }: ShadeProps) {
  const { color } = useTheme();
  const id = `shade-${edge}-${tone}`;
  const stops = shadeStops({ edge, ...shape });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {stops.map(({ offset, opacity }, index) => (
              <Stop key={index} offset={offset} stopColor={color[tone]} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
