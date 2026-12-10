import { useMemo } from 'react';
import { createAppCollection } from '@/collections/appCreateCollection';
import { CollectionChips } from '@/collections/CollectionChips';
import type { CreateOutcome } from '@/collections/createCollection';
import { useSheetLift } from '@/collections/useSheetLift';
import { appCollections } from '@/home/appListSources';
import { syncTriggers } from '@/sync/syncWiring';
import type { FeedPage } from './feedPage';
import { FeedSheet } from './FeedSheet';
import { moveChoices } from './moveChoices';

const SHEET_PADDING_BOTTOM = 20;

interface MoveSheetProps {
  /** The page being moved; null keeps the sheet closed. */
  readonly page: FeedPage | null;
  readonly onChoose: (page: FeedPage, collectionId: string | null) => void;
  readonly onClose: () => void;
}

function Chips({ page, onChoose }: Pick<MoveSheetProps, 'onChoose'> & { readonly page: FeedPage }) {
  const choices = useMemo(() => moveChoices(appCollections.list()), []);

  /** Every Move chip commits on tap, so a new one does too: create, move into it, close (#76). */
  const createAndMove = (name: string): CreateOutcome => {
    const outcome = createAppCollection(name);
    if (outcome.kind === 'created') {
      onChoose(page, outcome.choice.id);
      void syncTriggers.syncNow();
    }
    return outcome;
  };
  return <CollectionChips choices={choices} selected={page.placeId} onSelect={(id) => onChoose(page, id)} onCreate={createAndMove} />;
}

/** Move (#31): *Where does it hang?* with every collection and the Inbox; the current place is selected. */
export function MoveSheet({ page, onChoose, onClose }: MoveSheetProps) {
  const lift = useSheetLift(SHEET_PADDING_BOTTOM);
  return (
    <FeedSheet visible={page !== null} onClose={onClose} closeLabel="Keep it here" testID="move-sheet" lift={lift}>
      {page ? <Chips page={page} onChoose={onChoose} /> : null}
    </FeedSheet>
  );
}
