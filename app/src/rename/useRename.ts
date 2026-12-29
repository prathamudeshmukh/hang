import { useCallback, useMemo, useState } from 'react';
import { renameItem, renameStart, type RenameStart } from './appRename';

interface RenameTarget {
  readonly id: string;
  readonly start: RenameStart;
}

/** The feed's Rename sheet (#101): which item it's open on, with the names it opened with. */
export function useRename() {
  const [target, setTarget] = useState<RenameTarget | null>(null);
  const open = useCallback((id: string) => {
    const start = renameStart(id);
    setTarget(start ? { id, start } : null);
  }, []);
  const close = useCallback(() => setTarget(null), []);
  const save = useCallback((id: string, entry: string) => {
    setTarget(null);
    renameItem(id, entry);
  }, []);
  return useMemo(() => ({ target, open, close, save }), [target, open, close, save]);
}
