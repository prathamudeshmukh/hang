import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarShades } from '@/barShades/BarShades';
import { useEdgeShades } from '@/barShades/useEdgeShades';
import { useFeedOpener } from '@/feed/useFeedOpener';
import type { CardModel } from '@/grid/cardModel';
import { HeroScope } from '@/hero/HeroFace';
import { useListOrigin } from '@/hero/useOrigins';
import { Pill } from '@/theme/Pill';
import { NoteText } from '@/theme/Text';
import { SPACE } from '@/theme/tokens';
import { SEARCH_SCOPE } from './appSearch';
import { hasFilter, pillRows } from './filters';
import { ItemRow, RoomRow } from './ResultRows';
import type { SearchEntry, SearchResults } from './results';
import { SEARCH_COPY } from './searchCopy';
import { SearchField } from './SearchField';
import { SearchPills } from './SearchPills';
import { useSearchStyles } from './searchStyles';
import { useSearch } from './useSearch';

/** The field and pills hold the top, so nothing ever scrolls under the status bar. */
const EDGES = { clearUntil: Number.POSITIVE_INFINITY, deepEnd: 0 } as const;

function Entry({ entry, onOpen }: { readonly entry: SearchEntry; readonly onOpen: (card: CardModel) => void }) {
  const styles = useSearchStyles();
  if (entry.kind === 'room') return <RoomRow room={entry} />;
  if (entry.kind === 'item') return <ItemRow item={entry} onOpen={onOpen} />;
  return <NoteText style={styles.divider} accessibilityRole="header">{SEARCH_COPY.letGo}</NoteText>;
}

function Rule() {
  return <View style={useSearchStyles().rule} />;
}

function Results({ results }: { readonly results: SearchResults }) {
  const styles = useSearchStyles();
  const insets = useSafeAreaInsets();
  const { shades, onScroll, onLayout } = useEdgeShades(EDGES);
  const { entries, count } = results;
  // The feed swipes through the things found, in this order, let-go ones too; the list also holds rooms and a divider.
  const openFeed = useFeedOpener(entries.filter(({ kind }) => kind === 'item').map(({ key }) => key), SEARCH_SCOPE);
  const list = useRef<FlashListRef<SearchEntry>>(null);
  const frame = useListOrigin(SEARCH_SCOPE, list, entries.map(({ key }) => key));
  return (
    <View ref={frame} collapsable={false} onLayout={onLayout} style={styles.results}>
      <FlashList
        ref={list}
        testID="search-results"
        data={entries}
        keyExtractor={({ key }) => key}
        getItemType={({ kind }) => kind}
        renderItem={({ item }) => <Entry entry={item} onOpen={openFeed} />}
        ItemSeparatorComponent={Rule}
        ListHeaderComponent={<NoteText style={styles.count} accessibilityLiveRegion="polite">{count}</NoteText>}
        contentContainerStyle={{ ...styles.list, paddingBottom: insets.bottom + SPACE.screenBottom }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={onScroll}
      />
      <BarShades shades={shades} />
    </View>
  );
}

function NoMatches({ onClearFilters }: { readonly onClearFilters: (() => void) | null }) {
  const styles = useSearchStyles();
  return (
    <View style={styles.none}>
      <NoteText token="prompt" accessibilityLiveRegion="polite">{SEARCH_COPY.none}</NoteText>
      {onClearFilters ? <Pill label={SEARCH_COPY.clearFilters} size="s" onPress={onClearFilters} /> : null}
    </View>
  );
}

/** Search (#141, DESIGN.md §8 "Search"): the field, the pills, and rows that open the feed on the results. */
export function SearchScreen() {
  const styles = useSearchStyles();
  const insets = useSafeAreaInsets();
  const { text, filters, results, setText, toggle, clearFilters } = useSearch();
  return (
    <HeroScope scope={SEARCH_SCOPE}>
      <View style={[styles.wall, { paddingTop: insets.top + SPACE.tight }]}>
        <SearchField text={text} onChange={setText} />
        <SearchPills rows={pillRows(filters, text.trim() !== '')} onToggle={toggle} />
        {results.state === 'results' ? <Results results={results} /> : null}
        {results.state === 'none' ? <NoMatches onClearFilters={hasFilter(filters) ? clearFilters : null} /> : null}
      </View>
    </HeroScope>
  );
}
