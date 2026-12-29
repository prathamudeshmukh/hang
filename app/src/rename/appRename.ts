import { Alert } from 'react-native';
import { appItems } from '@/home/appListSources';
import { errorMessage } from '@/home/openItem';
import { syncTriggers } from '@/sync/syncWiring';
import { displayTitle, originalTitle } from './itemTitle';
import { RENAME_COPY } from './renameCopy';

/** What the sheet opens with: the name it shows now, and the one a cleared field goes back to. */
export interface RenameStart {
  readonly current: string;
  readonly original: string | null;
}

export function renameStart(id: string): RenameStart | null {
  const item = appItems.getById(id);
  return item ? { current: displayTitle(item) ?? '', original: originalTitle(item) } : null;
}

/** Renames locally and queues it (#101), then pushes; a failure keeps the old name and says so. */
export function renameItem(id: string, entry: string): void {
  try {
    appItems.rename(id, entry);
    void syncTriggers.syncNow();
  } catch (error) {
    console.warn(`Could not rename it: ${errorMessage(error)}`);
    Alert.alert(RENAME_COPY.failed, RENAME_COPY.failedDetail);
  }
}
