import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { Pill } from '@/theme/Pill';
import type { Choice, SearchPill } from './filters';
import { useSearchStyles } from './searchStyles';

interface SearchPillsProps {
  readonly rows: readonly (readonly SearchPill[])[];
  readonly onToggle: (choice: Choice) => void;
}

function PillRow({ pills, onToggle }: { readonly pills: readonly SearchPill[]; readonly onToggle: (choice: Choice) => void }) {
  const styles = useSearchStyles();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const first = pills[0]?.label;
  // A pill chosen further along moves to the front of a folded row: go with it.
  useEffect(() => scroller.current?.scrollTo({ x: 0 }), [first]);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.pillRow}>
      {pills.map(({ choice, label, on }) => (
        <Pill key={label} testID={`pill:${label}`} label={label} size="s" kind={on ? 'filled' : 'outline'} accessibilityState={{ selected: on }} onPress={() => onToggle(choice)} />
      ))}
    </ScrollView>
  );
}

/** When and kind (DESIGN.md §8 "Search"): two rows, or one once something is typed. */
export function SearchPills({ rows, onToggle }: SearchPillsProps) {
  const styles = useSearchStyles();
  return (
    <View style={styles.pills}>
      {rows.map((pills, at) => <PillRow key={at} pills={pills} onToggle={onToggle} />)}
    </View>
  );
}
