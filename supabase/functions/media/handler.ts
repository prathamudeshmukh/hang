import { errorName, reply, STATUS } from '../_shared/edge/itemRequest.ts';
import type { LogFields } from '../_shared/edge/logger.ts';
import { readImageHeader } from './imageHeader.ts';
import { paletteOf } from './palette.ts';
import { type MediaTarget, readMediaRequest } from './request.ts';
import { makeThumbnail, MAX_PIXELS, type Thumbnail } from './thumbnail.ts';
import type { MediaDeps, MediaPatch, MediaSource, MediaStore } from './types.ts';

/** Why an image was set aside. The item stays a good text card either way (SPEC §2); its `image_url` is cleared. */
type Unusable = 'fetch_failed' | 'not_an_image' | 'too_many_pixels' | 'decode_failed';

const IMAGE_KEY_LENGTH = 12;

/** Named after the image it was made from, so a new image gets a new path and the app knows to fetch it (#107). */
async function thumbPath(source: MediaSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source.imageUrl));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${source.userId}/thumbs/${source.id}-${hex.slice(0, IMAGE_KEY_LENGTH)}.webp`;
}

async function attempt<T>(work: () => Promise<T>, onError?: (error: unknown) => void): Promise<T | undefined> {
  try {
    return await work();
  } catch (error) {
    onError?.(error);
    return undefined;
  }
}

/** Fetch → check the header before decoding anything → thumbnail. */
async function thumbnailFor(source: MediaSource, deps: MediaDeps): Promise<Thumbnail | Unusable> {
  const bytes = await attempt(() => deps.fetchImage(source.imageUrl));
  if (!bytes) return 'fetch_failed';
  const header = readImageHeader(bytes);
  if (!header) return 'not_an_image';
  if (header.width * header.height > MAX_PIXELS) return 'too_many_pixels';
  return (await attempt(() => makeThumbnail(bytes))) ?? 'decode_failed';
}

/** Where a target's row lives, how logs name it, and whether it gets a palette. */
interface Job {
  readonly id: string;
  readonly store: MediaStore;
  readonly subject: LogFields;
  readonly withPalette: boolean;
  readonly deps: MediaDeps;
}

function jobFor(target: MediaTarget, deps: MediaDeps): Job {
  return 'itemId' in target
    ? { id: target.itemId, store: deps.store, subject: { item_id: target.itemId }, withPalette: true, deps }
    : { id: target.pictureId, store: deps.pictures, subject: { picture_id: target.pictureId }, withPalette: false, deps };
}

const logFailure = ({ deps, subject }: Job) => (error: unknown) => deps.log.error('media.failed', { ...subject, error: errorName(error) });

async function dropUnusable(source: MediaSource, reason: Unusable, job: Job): Promise<Response> {
  job.deps.log.warn('media.unusable', { ...job.subject, reason });
  try {
    await job.store.dropImage(source);
    return reply(STATUS.ok, reason);
  } catch (error) {
    logFailure(job)(error);
    return reply(STATUS.internal, 'failed');
  }
}

/** A file left behind is only wasted space, so failing to remove it is a warning. */
async function removeUnused(path: string, { deps, subject }: Job): Promise<void> {
  await attempt(() => deps.storage.remove(path), (error) =>
    deps.log.warn('media.thumb_not_removed', { ...subject, error: errorName(error) }));
}

/** The row now shows the new thumbnail, so the earlier one can go. Clients can write `thumb_path`: only the owner's own files. */
async function removeEarlier(source: MediaSource, newPath: string, job: Job): Promise<void> {
  const earlier = source.thumbPath;
  const isOwn = earlier?.startsWith(`${source.userId}/thumbs/`);
  if (earlier && isOwn && earlier !== newPath) await removeUnused(earlier, job);
}

/** The image changed while this one was being made: the row keeps its thumbnail until the newer run replaces it. */
async function superseded(ownPath: string, job: Job): Promise<Response> {
  job.deps.log.info('media.superseded', job.subject);
  await removeUnused(ownPath, job);
  return reply(STATUS.ok, 'superseded');
}

async function store(source: MediaSource, thumb: Thumbnail, job: Job): Promise<Response> {
  const patch: MediaPatch = {
    thumb_path: await thumbPath(source),
    thumb_w: thumb.width,
    thumb_h: thumb.height,
    ...(job.withPalette ? { palette: paletteOf(thumb.rgba) } : {}),
  };
  const saved = await attempt(async () => {
    await job.deps.storage.upload(patch.thumb_path, thumb.webp);
    return await job.store.save(source, patch);
  }, logFailure(job));
  if (saved === undefined) return reply(STATUS.internal, 'failed');
  if (!saved) return superseded(patch.thumb_path, job);
  job.deps.log.info('media.stored', { ...job.subject, width: thumb.width, height: thumb.height });
  await removeEarlier(source, patch.thumb_path, job);
  return reply(STATUS.ok, 'stored');
}

/**
 * POST { item_id } or { picture_id } from an `image_url` trigger → thumbnail and size, and an item's palette
 * (SPEC §4 media step).
 */
export function makeMediaHandler(deps: MediaDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    const request = await readMediaRequest(req, deps.secret);
    if ('rejection' in request) return request.rejection;
    const job = jobFor(request.body, deps);
    const source = await attempt(() => job.store.load(job.id), logFailure(job));
    if (source === undefined) return reply(STATUS.internal, 'failed');
    if (!source) {
      deps.log.info('media.skipped', job.subject);
      return reply(STATUS.ok, 'skipped');
    }
    const thumb = await thumbnailFor(source, deps);
    return typeof thumb === 'string' ? dropUnusable(source, thumb, job) : store(source, thumb, job);
  };
}
