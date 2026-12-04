import { and, isNull } from 'drizzle-orm';
import { items } from './schema.ts';

/** Not deleted: the item still exists, let go or not. What writes and the way back read (#131). */
export const liveItem = isNull(items.deletedAt);

/** Hanging on the wall: neither deleted nor let go. Every list, count, pick and colour reads only these (SPEC §5). */
export const onWall = and(liveItem, isNull(items.archivedAt));
