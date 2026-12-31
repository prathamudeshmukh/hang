import { z } from 'zod';
import { readTriggerRequest, type TriggerRequest } from '../_shared/edge/itemRequest.ts';

/** What to make a thumbnail for: an item's lead image, or one further picture of a post (#64). */
export type MediaTarget = { readonly itemId: string } | { readonly pictureId: string };

const targetBody = z.union([
  z.strictObject({ item_id: z.uuid() }).transform(({ item_id }): MediaTarget => ({ itemId: item_id })),
  z.strictObject({ picture_id: z.uuid() }).transform(({ picture_id }): MediaTarget => ({ pictureId: picture_id })),
]);

export function readMediaRequest(req: Request, secret: string): Promise<TriggerRequest<MediaTarget>> {
  return readTriggerRequest(req, { secret, body: targetBody, required: 'item_id or picture_id required' });
}
