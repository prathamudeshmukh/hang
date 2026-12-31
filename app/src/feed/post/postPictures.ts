import type { StoredPicture } from '../../db/picturesRepository.ts';
import { awaitsImage, type CardMedia, type CardModel } from '../../grid/cardModel.ts';

/** One picture of a post, ready to draw (#64). */
export interface PostPicture {
  readonly id: string;
  /** Its own height over width; the lead's while it's still being made. */
  readonly ratio: number;
  /** Null while its thumbnail is on the way: the box waits dashed. */
  readonly uri: string | null;
  /** The full picture at its source, for zooming into; null when it isn't known. */
  readonly original: string | null;
}

type Lead = Pick<CardModel, 'id' | 'media' | 'original'>;

/** The card's own picture, if it has one. */
export const leadPicture = ({ id, media, original }: Lead): readonly PostPicture[] => (media ? [{ id, ratio: media.naturalRatio, uri: media.uri, original }] : []);

/** The picture, or none when it was dropped or never came: the strip closes up over it. */
function furtherOf(picture: StoredPicture, waitingRatio: number, now: Date): readonly PostPicture[] {
  const { id, thumbW, thumbH, fileUri, imageUrl: original } = picture;
  if (thumbW && thumbH) return [{ id, ratio: thumbH / thumbW, uri: fileUri, original }];
  return awaitsImage(picture, now) ? [{ id, ratio: waitingRatio, uri: null, original }] : [];
}

const SQUARE: Pick<CardMedia, 'naturalRatio'> = { naturalRatio: 1 };

/** Everything a post showed that is here or on its way, in posting order. */
export function postPictures(lead: Lead, further: readonly StoredPicture[], now: Date): readonly PostPicture[] {
  const { naturalRatio } = lead.media ?? SQUARE;
  return [...leadPicture(lead), ...further.flatMap((picture) => furtherOf(picture, naturalRatio, now))];
}

const samePicture = (a: PostPicture, b: PostPicture) => a.id === b.id && a.ratio === b.ratio && a.uri === b.uri && a.original === b.original;

/** Pages are rebuilt on every live-query refresh; this keeps unchanged strips from redrawing. */
export function samePictures(a: readonly PostPicture[], b: readonly PostPicture[]): boolean {
  return a.length === b.length && a.every((picture, at) => samePicture(picture, b[at]));
}
