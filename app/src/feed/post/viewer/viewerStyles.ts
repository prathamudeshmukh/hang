import { StyleSheet } from 'react-native';
import { makeStyles } from '@/theme/theme';

const WAITING = { borderWidth: 1, borderStyle: 'dashed' } as const;

/** Drawn inside `ScreeningRoom`: `wall` is the screen. */
export const useViewerStyles = makeStyles(({ color }) => ({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  room: { ...StyleSheet.absoluteFill, backgroundColor: color.wall },
  pages: { flex: 1 },
  flyer: { position: 'absolute', overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  waitingRoom: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  waiting: { ...WAITING, borderColor: color.ink3 },
}));
