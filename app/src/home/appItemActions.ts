import { db } from '@/db/client';
import { createItemsRepository } from '@/db/itemsRepository';
import { systemClock } from '@/db/types';
import { createOpenItem } from './openItem';
import { openLink } from './openLink';

const items = createItemsRepository({ db, clock: systemClock });
const warn = (message: string) => console.warn(message);

/** The feed's Read/Watch/Open (#31); grid, strip and Up next taps open the feed instead. */
export const openItem = createOpenItem({ markOpened: items.markOpened, openUrl: openLink, warn });
