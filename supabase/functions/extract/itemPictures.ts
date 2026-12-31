import type { ClaimedItem, PictureRow } from './types.ts';
import { webUrl } from './webUrl.ts';

/** A post's pictures, lead included; a safety limit well above any real post (#64). */
export const MAX_PICTURES = 30;

/** A post's pictures after the lead, which lives on the item; `media` makes a thumbnail for each. */
export function toItemPictures(item: ClaimedItem, mediaUrls: readonly string[]): readonly PictureRow[] {
  return mediaUrls.slice(0, MAX_PICTURES).flatMap((address, position) => {
    const imageUrl = position > 0 ? webUrl(address, item.sourceUrl) : null;
    return imageUrl ? [{ item_id: item.id, user_id: item.userId, position, image_url: imageUrl }] : [];
  });
}
