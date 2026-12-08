import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { CardModel } from '@/grid/cardModel';
import { CardMediaBox } from '@/grid/CardMediaBox';
import { PrintPaper, useSwatch } from '@/grid/PrintPaper';
import { HeroFace } from '@/hero/HeroFace';
import type { UpNextCard } from '@/home/homeLists';
import { useArrivalDelay } from '@/motion/arrival/HomeArrival';
import { PrintPressable } from '@/motion/PrintPressable';
import { Develop } from '@/rewards/Develop';
import { rediscoverEntry } from '@/rewards/rediscoverEntry';
import { NameText } from '@/theme/Text';
import { useTheme } from '@/theme/theme';
import { UpNextWords } from './UpNextWords';
import { UP_NEXT_SIZE, useUpNextStyles } from './upNextStyles';

const SQUARE = 1;
const TITLE_LINES = 2;

interface UpNextPrintProps {
  readonly pick: UpNextCard;
  /** The first pick: a full-width 16:9 print with its title under it; the others are rows. */
  readonly wide: boolean;
  readonly onOpen: (card: CardModel) => void;
  readonly onNotNow: (pick: UpNextCard) => void;
  readonly onLetGo: (pick: UpNextCard) => void;
}

/** The print itself: the part that flies, and on the From the back card the part that develops (#132). */
function Picture({ pick, wide }: Pick<UpNextPrintProps, 'pick' | 'wide'>) {
  const styles = useUpNextStyles();
  const reduceMotion = useReducedMotion();
  const { card } = pick;
  const swatch = useSwatch(card);
  // Remembered from the first sight: the read after the pick is stored no longer says it was just picked.
  const [alreadyPicked] = useState(!pick.develops);
  const developAfterMs = useArrivalDelay('upNext');
  const ratio = wide ? UP_NEXT_SIZE.wideRatio : SQUARE;
  return (
    <Develop entry={rediscoverEntry({ alreadyPicked, reduceMotion })} startAfterMs={developAfterMs}>
      <HeroFace id={card.id} drawnOnLayout={!card.media?.uri} style={wide ? styles.wideFrame : styles.rowFrame}>
        {card.media ? (
          <CardMediaBox id={card.id} media={{ ...card.media, ratio }} swatch={swatch} />
        ) : (
          <PrintPaper swatch={swatch} style={StyleSheet.absoluteFill} />
        )}
      </HeroFace>
    </Develop>
  );
}

/** One of Up next's cards (DESIGN.md §8): the print opens the feed; the note line says why and offers a no. */
export function UpNextPrint({ pick, wide, onOpen, onNotNow, onLetGo }: UpNextPrintProps) {
  const styles = useUpNextStyles();
  const { color } = useTheme();
  const { card } = pick;
  const title = card.title ?? card.site;
  const words = <UpNextWords reason={pick.reason} url={card.url} onNotNow={() => onNotNow(pick)} onLetGo={() => onLetGo(pick)} />;
  return (
    <PrintPressable
      testID={`upnext:${card.url}`}
      accessibilityRole="link"
      accessibilityLabel={`${pick.reason}: ${card.accessibilityLabel}`}
      android_ripple={{ color: color.ripple }}
      onPress={() => onOpen(card)}
      style={wide ? undefined : styles.row}
    >
      <Picture pick={pick} wide={wide} />
      <View style={wide ? styles.wideText : styles.rowText}>
        <NameText token={wide ? 'titleM' : 'titleS'} numberOfLines={TITLE_LINES}>{title}</NameText>
        {words}
      </View>
    </PrintPressable>
  );
}
