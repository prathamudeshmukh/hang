/**
 * #93: shop pages saved as articles become links; stored article openings start on a sentence.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/reextract-articles/run.ts           # dry run
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… deno run --allow-net --allow-env scripts/reextract-articles/run.ts --apply   # writes
 *
 * Re-extracts each live, ready article only to ask whether it is a shop page: one becomes `kind = link` with no
 * reading time, and its `item_content` is tombstoned. Every other article has the lines before its first sentence
 * trimmed from its *stored* text (`text` and `word_count` only), so a page edited since never replaces what was saved;
 * one with no prose has its content tombstoned. Prints ids and counts only. Safe to run again.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { makeExtractItem } from '../../extract/extractItem.ts';
import { failIf, listAll, required } from '../_shared/supabaseScript.ts';
import { type ArticleItem, type Change, type ReextractStore, runReextract } from './reextract.ts';

interface ArticleRow {
  readonly id: string;
  readonly user_id: string;
  readonly source_url: string;
  readonly shared_title: string | null;
}

interface ContentTextRow {
  readonly item_id: string;
  readonly text: string;
}

async function listArticles(client: SupabaseClient): Promise<readonly ArticleItem[]> {
  const articles = await listAll<ArticleRow>(
    (from, to) =>
      client.from('items').select('id, user_id, source_url, shared_title').eq('kind', 'article').eq('status', 'ready').is('deleted_at', null).order('id').range(from, to),
    'article list',
  );
  const contents = await listAll<ContentTextRow>(
    (from, to) => client.from('item_content').select('item_id, text').is('deleted_at', null).order('item_id').range(from, to),
    'content list',
  );
  const textById = new Map(contents.map(({ item_id, text }) => [item_id, text]));
  return articles.map((row) => ({ id: row.id, userId: row.user_id, sourceUrl: row.source_url, sharedTitle: row.shared_title, currentText: textById.get(row.id) ?? null }));
}

async function tombstoneContent(client: SupabaseClient, itemId: string): Promise<void> {
  const { error } = await client.from('item_content').update({ deleted_at: new Date().toISOString() }).eq('item_id', itemId).is('deleted_at', null);
  failIf(error, 'content tombstone');
}

async function applyChange(client: SupabaseClient, change: Change): Promise<void> {
  if (change.kind === 'toLink') {
    failIf((await client.from('items').update({ kind: 'link', adapter: 'shopPage', reading_min: null }).eq('id', change.itemId)).error, 'link');
    return tombstoneContent(client, change.itemId);
  }
  if (change.kind === 'trimText') {
    const { error } = await client.from('item_content').update({ text: change.text, word_count: change.wordCount }).eq('item_id', change.itemId).is('deleted_at', null);
    failIf(error, 'trim');
    return;
  }
  if (change.kind === 'dropContent') return tombstoneContent(client, change.itemId);
}

function supabaseStore(client: SupabaseClient): ReextractStore {
  return { listArticles: () => listArticles(client), apply: (change) => applyChange(client, change) };
}

if (import.meta.main) {
  const client = createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const extractItem = makeExtractItem((hostname, type, options) => Deno.resolveDns(hostname, type, options));
  await runReextract({
    store: supabaseStore(client),
    reextract: async (item) => (await extractItem(item)).extracted,
    apply: Deno.args.includes('--apply'),
    print: console.log,
  });
}
