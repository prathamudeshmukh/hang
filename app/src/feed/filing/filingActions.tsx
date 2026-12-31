import { createContext, useContext } from 'react';
import type { CreateOutcome } from '@/collections/createCollection';
import type { FeedPage } from '../feedPage';

/** What a page's chips do (#91), given by the feed so every page kind shares one way of filing. */
export interface FilingActions {
  /** Null is the Inbox. */
  readonly file: (page: FeedPage, collectionId: string | null) => void;
  /** + New's Enter: create the collection and file into it. */
  readonly create: (page: FeedPage, name: string) => CreateOutcome;
  /** The reader has turned to this page's pictures (#64): don't move on from it. */
  readonly stay: () => void;
}

const FilingActionsContext = createContext<FilingActions | null>(null);

export const FilingActionsProvider = FilingActionsContext.Provider;

export function useFilingActions(): FilingActions {
  const actions = useContext(FilingActionsContext);
  if (!actions) throw new Error('useFilingActions needs a FilingActionsProvider');
  return actions;
}
