import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { useSearchStyles } from './searchStyles';
import type { MarkedPart } from './words';

interface MarkedTextProps {
  readonly parts: readonly MarkedPart[];
  /** The voice that sets the line, given its words. */
  readonly children: (words: readonly ReactElement[], key: string) => ReactElement;
}

/**
 * A line with its typed words underlined in vermilion. The voice takes the key: Android drops the underlines when they
 * change on text already showing (*cod* → *coding*), so a line whose marks change is a new one.
 */
export function MarkedText({ parts, children }: MarkedTextProps) {
  const styles = useSearchStyles();
  const words = parts.map(({ text, marked }, at) => (
    <Text key={at} style={marked ? styles.mark : null}>
      {text}
    </Text>
  ));
  return children(words, JSON.stringify(parts));
}
