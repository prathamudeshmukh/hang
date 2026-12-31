import type { SupabaseClient } from '@supabase/supabase-js';
import type { MediaPatch, MediaSource, MediaStore, ThumbStorage } from './types.ts';

const BUCKET = 'media';
/** `items` or `item_pictures`: their media columns have the same names. */
type MediaTable = 'items' | 'item_pictures';
const WEBP_TYPE = 'image/webp';

interface SourceRow {
  readonly id: string;
  readonly user_id: string;
  readonly image_url: string;
  readonly thumb_path: string | null;
}

function throwIfError(result: { error: { code?: string; name?: string } | null }, step: string): void {
  // PostgREST and Storage messages can quote values, so only the code travels on.
  if (result.error) throw new Error(`media ${step} failed (${result.error.code ?? result.error.name ?? 'unknown'})`);
}

const NO_IMAGE = { image_url: null, thumb_path: null, thumb_w: null, thumb_h: null };

function makeStore(client: SupabaseClient, table: MediaTable): MediaStore {
  const isItem = table === 'items';
  const rows = () => client.from(table);
  return {
    load: async (id) => {
      const found = rows().select('id, user_id, image_url, thumb_path').eq('id', id);
      // A picture is made while its item is still extracting; an item only once it's ready.
      const result = await (isItem ? found.eq('status', 'ready') : found)
        .is('deleted_at', null)
        .not('image_url', 'is', null)
        .maybeSingle<SourceRow>();
      throwIfError(result, 'load');
      const row = result.data;
      return row ? ({ id: row.id, userId: row.user_id, imageUrl: row.image_url, thumbPath: row.thumb_path } satisfies MediaSource) : null;
    },
    save: async (source: MediaSource, patch: MediaPatch) => {
      const result = await rows().update(patch).eq('id', source.id).eq('image_url', source.imageUrl).select('id');
      throwIfError(result, 'save');
      return (result.data ?? []).length > 0;
    },
    // Setting it to null never re-fires the media trigger, which only runs for a new non-null address. An earlier
    // image's thumbnail columns go too, so the card doesn't keep showing a picture that's no longer the item's (its
    // file stays in the bucket).
    dropImage: async (source: MediaSource) => {
      const noImage = isItem ? { ...NO_IMAGE, palette: null } : NO_IMAGE;
      throwIfError(await rows().update(noImage).eq('id', source.id).eq('image_url', source.imageUrl), 'drop');
    },
  };
}

/** MediaStore over PostgREST with the service-role client; every write is scoped to one id. */
export const makeSupabaseMediaStore = (client: SupabaseClient): MediaStore => makeStore(client, 'items');
export const makeSupabasePictureStore = (client: SupabaseClient): MediaStore => makeStore(client, 'item_pictures');

export function makeSupabaseThumbStorage(client: SupabaseClient): ThumbStorage {
  return {
    upload: async (path, webp) => {
      const result = await client.storage.from(BUCKET).upload(path, webp, { contentType: WEBP_TYPE, upsert: true });
      throwIfError(result, 'upload');
    },
    remove: async (path) => {
      throwIfError(await client.storage.from(BUCKET).remove([path]), 'remove');
    },
  };
}
