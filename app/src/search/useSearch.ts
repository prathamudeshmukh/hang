import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from '@/home/useLiveQuery';
import { findNow, readNow } from './appSearch';
import { NO_FILTERS, toggled, type Choice } from './filters';

/** Long enough to skip the letters in between, short enough to feel like it follows the typing. */
const SETTLE_MS = 120;

function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/**
 * What's typed, the pills, and the results. The search runs again only when the words or pills change; between, the
 * same rows are re-read as their contents change, so nothing moves under a thumb or a flight home (#141).
 */
export function useSearch() {
  const [text, setText] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const settled = useSettled(text).trim();
  const search = useMemo(() => findNow({ text: settled, filters }), [settled, filters]);
  const results = useLiveQuery(() => readNow(search), JSON.stringify(search.request));
  return {
    text,
    filters,
    results,
    setText,
    toggle: (choice: Choice) => setFilters((current) => toggled(current, choice)),
    clearFilters: () => setFilters(NO_FILTERS),
  };
}
