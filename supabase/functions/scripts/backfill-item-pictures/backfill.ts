import { z } from 'zod';
import { toItemPictures } from '../../extract/itemPictures.ts';
import type { ClaimedItem, PictureRow } from '../../extract/types.ts';

/** Pictures added at once: each wakes its own `media` run. */
export const BATCH = 10;

/** Where X serves photos and frames. Clients can write `post`, so an address anywhere else is never fetched for them. */
const PICTURE_HOST = 'pbs.twimg.com';

const savedPost = z.object({ media: z.array(z.string()) });

/** The picture addresses in a stored `post`; none when it isn't the shape `extract` writes. */
export function savedMedia(post: unknown): readonly string[] {
  const parsed = savedPost.safeParse(post);
  return parsed.success ? parsed.data.media : [];
}

/** A live, ready post, the picture addresses it was saved with, and which of them already have a row. */
export interface PicturedPost {
  readonly item: ClaimedItem;
  readonly media: readonly string[];
  readonly storedPositions: readonly number[];
}

export interface BackfillStore {
  readonly listPosts: () => Promise<readonly PicturedPost[]>;
  readonly addPictures: (rows: readonly PictureRow[]) => Promise<void>;
  /** Pictures with an address and no thumbnail: their media run died, or is still going (asking twice is harmless). */
  readonly listWaiting: () => Promise<readonly string[]>;
  readonly askAgain: (pictureIds: readonly string[]) => Promise<void>;
}

export interface BackfillRun {
  readonly store: BackfillStore;
  /** Lets the media step work through a batch before the next. */
  readonly pause: () => Promise<void>;
  readonly apply: boolean;
  /** Ids and counts only: addresses can say what someone reads. */
  readonly print: (line: string) => void;
}

function missingPictures({ item, media, storedPositions }: PicturedPost): readonly PictureRow[] {
  return toItemPictures(item, media)
    .filter(({ position, image_url }) => !storedPositions.includes(position) && new URL(image_url).hostname === PICTURE_HOST);
}

async function inBatches<T>(run: BackfillRun, all: readonly T[], send: (batch: readonly T[]) => Promise<void>): Promise<void> {
  for (let from = 0; from < all.length; from += BATCH) {
    if (from > 0) await run.pause();
    await send(all.slice(from, from + BATCH));
  }
}

/** Listed before any are added, so a picture just added isn't asked for twice. */
async function askAgainForWaiting(run: BackfillRun): Promise<void> {
  const waiting = await run.store.listWaiting();
  if (waiting.length === 0) return;
  if (run.apply) {
    await inBatches(run, waiting, run.store.askAgain);
    await run.pause();
  }
  run.print(`${counted(waiting.length, 'picture')} without a thumbnail ${run.apply ? 'asked for' : 'to ask for'} again`);
}

const counted = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** #64's one-off: posts saved with several pictures get a row for each after the lead. Dry run unless `apply`. */
export async function runBackfill(run: BackfillRun): Promise<number> {
  await askAgainForWaiting(run);
  const posts = await run.store.listPosts();
  const missing = posts.map((post) => ({ id: post.item.id, rows: missingPictures(post) })).filter(({ rows }) => rows.length > 0);
  const rows = missing.flatMap((post) => post.rows);
  if (run.apply) await inBatches(run, rows, run.store.addPictures);
  else missing.forEach((post) => run.print(`${post.id}: ${post.rows.length} to add`));
  const verb = run.apply ? 'added' : 'to add';
  const suffix = run.apply ? '' : ' (dry run: nothing changed)';
  run.print(`${counted(posts.length, 'post')} with pictures: ${counted(rows.length, 'picture')} ${verb} to ${counted(missing.length, 'post')}${suffix}`);
  return rows.length;
}
