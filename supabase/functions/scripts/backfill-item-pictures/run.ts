/**
 * #64: give posts saved with several pictures a thumbnail for each, not just the lead.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/backfill-item-pictures/run.ts           # dry run
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/backfill-item-pictures/run.ts --apply   # writes
 *
 * Reads the addresses already in `post.media` (nothing is extracted again) and adds the missing `item_pictures`
 * rows, a few at a time; each one wakes the media step. Run it again to ask for pictures whose media run died. Prints
 * ids and counts only.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { failIf, listAll, required } from '../_shared/supabaseScript.ts';
import { type BackfillStore, type PicturedPost, runBackfill, savedMedia } from './backfill.ts';

const PAUSE_MS = 5_000;

interface PostRow {
  readonly id: string;
  readonly user_id: string;
  readonly source_url: string;
  readonly post: unknown;
  readonly item_pictures: readonly { readonly position: number }[];
}

const toPost = (row: PostRow): PicturedPost => ({
  item: { id: row.id, userId: row.user_id, sourceUrl: row.source_url, sharedTitle: null },
  media: savedMedia(row.post),
  storedPositions: row.item_pictures.map(({ position }) => position),
});

function supabaseStore(client: SupabaseClient): BackfillStore {
  return {
    listPosts: async () => {
      const rows = await listAll<PostRow>(
        (from, to) =>
          client
            .from('items')
            .select('id, user_id, source_url, post, item_pictures(position)')
            .eq('kind', 'post')
            .eq('status', 'ready')
            .not('post', 'is', null)
            .is('deleted_at', null)
            .order('id')
            .range(from, to)
            .overrideTypes<PostRow[], { merge: false }>(),
        'post list',
      );
      return rows.map(toPost).filter(({ media }) => media.length > 0);
    },
    listWaiting: async () => {
      const rows = await listAll<{ id: string }>(
        (from, to) => client.from('item_pictures').select('id').not('image_url', 'is', null).is('thumb_path', null).is('deleted_at', null).order('id').range(from, to),
        'waiting list',
      );
      return rows.map(({ id }) => id);
    },
    askAgain: async (pictureIds) => {
      const sent = await Promise.all(pictureIds.map((id) => client.rpc('post_to_function', { url_secret: 'media_url', body: { picture_id: id } })));
      sent.forEach(({ error }) => failIf(error, 'ask again'));
    },
    addPictures: async (rows) => {
      // A picture saved meanwhile keeps its row.
      failIf((await client.from('item_pictures').upsert([...rows], { onConflict: 'item_id,position', ignoreDuplicates: true })).error, 'save');
    },
  };
}

if (import.meta.main) {
  const client = createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  await runBackfill({
    store: supabaseStore(client),
    pause: () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS)),
    apply: Deno.args.includes('--apply'),
    print: console.log,
  });
}
