/**
 * #149: give shop pages saved before `brand` existed theirs, so search can find them by it.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/backfill-brand/run.ts           # dry run
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/backfill-brand/run.ts --apply   # writes
 *
 * Apply it only once the phone runs an app version that knows `brand`: an older one pulls the changed rows, drops the
 * column and never asks for them again. Fetches each live, ready shop page again and writes only `brand`; a page that
 * is gone, refuses the fetch or names no brand stays as it is. Prints ids and counts only. Safe to run again.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { makeExtractItem } from '../../extract/extractItem.ts';
import { toItemPatch } from '../../extract/itemPatch.ts';
import { failIf, listAll, required } from '../_shared/supabaseScript.ts';
import { type BackfillStore, runBackfill } from './backfill.ts';

interface ShopRow {
  readonly id: string;
  readonly user_id: string;
  readonly source_url: string;
  readonly shared_title: string | null;
}

function supabaseStore(client: SupabaseClient): BackfillStore {
  return {
    listShopPagesWithoutBrand: async () => {
      const rows = await listAll<ShopRow>(
        (from, to) =>
          client
            .from('items')
            .select('id, user_id, source_url, shared_title')
            .eq('adapter', 'shopPage')
            .eq('status', 'ready')
            .is('brand', null)
            .is('deleted_at', null)
            .order('id')
            .range(from, to),
        'shop page list',
      );
      return rows.map((row) => ({ id: row.id, userId: row.user_id, sourceUrl: row.source_url, sharedTitle: row.shared_title }));
    },
    saveBrand: async ({ itemId, brand }) => {
      failIf((await client.from('items').update({ brand }).eq('id', itemId)).error, 'save');
    },
  };
}

if (import.meta.main) {
  const client = createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const extractItem = makeExtractItem((hostname, type, options) => Deno.resolveDns(hostname, type, options));
  await runBackfill({
    store: supabaseStore(client),
    readBrand: async (item) => toItemPatch(item, (await extractItem(item)).extracted).brand,
    apply: Deno.args.includes('--apply'),
    print: console.log,
  });
}
