/**
 * Against the local stack; run with `deno task test:integration` (scripts/test-integration.sh), which serves the
 * functions and points Vault at them. Proves image_url update → trigger → Vault → secret → media → Storage → row,
 * and that the SSRF guard holds for images too.
 *
 * The happy path fetches one long-lived public image (network needed, as in CI).
 */
import { createClient } from '@supabase/supabase-js';
import { expect } from '@std/expect';
import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';

const API_URL = Deno.env.get('API_URL');
const SERVICE_ROLE_KEY = Deno.env.get('SERVICE_ROLE_KEY');
const EXTRACT_SECRET = Deno.env.get('EXTRACT_SECRET');
if (!API_URL || !SERVICE_ROLE_KEY || !EXTRACT_SECRET) {
  throw new Error('API_URL, SERVICE_ROLE_KEY and EXTRACT_SECRET must be set: run `deno task test:integration`');
}

const PUBLIC_IMAGE = 'https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png';
const PRIVATE_IMAGE = 'http://169.254.169.254/latest/meta-data/';
const POLL_INTERVAL_MS = 250;
const POLL_TIMEOUT_MS = 30_000;

const admin = createClient(API_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

interface MediaRow {
  readonly thumb_path: string | null;
  readonly thumb_w: number | null;
  readonly thumb_h: number | null;
  readonly palette: { dominant: string; muted: string; onDominant: string; vibrant: string | null } | null;
}

type Sized = Pick<MediaRow, 'thumb_path' | 'thumb_w' | 'thumb_h'>;

async function pollThumb<T extends Sized>(table: 'items' | 'item_pictures', columns: string, id: string): Promise<T> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const { data, error } = await admin.from(table).select(columns).eq('id', id).single<T>();
    if (error) throw error;
    if (data.thumb_path) return data;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`${table} ${id} got no thumbnail within ${POLL_TIMEOUT_MS} ms`);
}

const waitForThumb = (id: string) => pollThumb<MediaRow>('items', 'thumb_path, thumb_w, thumb_h, palette', id);
const waitForPicture = (id: string) => pollThumb<Sized>('item_pictures', 'thumb_path, thumb_w, thumb_h', id);

describe('media against the local stack', () => {
  let userId = '';

  beforeAll(async () => {
    const { data, error } = await admin.auth.admin.createUser({ email: `media-${crypto.randomUUID()}@example.com`, email_confirm: true });
    if (error) throw error;
    userId = data.user.id;
  });

  afterAll(async () => {
    await admin.auth.admin.deleteUser(userId);
  });

  /** A ready item, as extract leaves it, before any image is known. */
  const readyItem = async () => {
    const id = crypto.randomUUID();
    const { error } = await admin.from('items').insert({ id, user_id: userId, source_url: 'https://example.com/', status: 'ready' });
    if (error) throw error;
    return id;
  };

  const setImage = async (id: string, imageUrl: string) => {
    const { error } = await admin.from('items').update({ image_url: imageUrl }).eq('id', id);
    if (error) throw error;
  };

  it('stores a WebP thumbnail under the owner and writes its size and palette', async () => {
    const id = await readyItem();
    await setImage(id, PUBLIC_IMAGE);
    const row = await waitForThumb(id);
    expect(row).toMatchObject({ thumb_w: 544, thumb_h: 184 });
    expect(row.thumb_path).toMatch(new RegExp(`^${userId}/thumbs/${id}-[0-9a-f]{12}\\.webp$`));
    expect(row.palette?.dominant).toMatch(/^#[0-9a-f]{6}$/);
    const { data: file, error } = await admin.storage.from('media').download(row.thumb_path ?? '');
    if (error) throw error;
    expect(file.type).toBe('image/webp');
  });

  it('refuses to fetch a private image address and drops it, so the app stops waiting', async () => {
    const id = await readyItem();
    await setImage(id, PRIVATE_IMAGE);
    const res = await fetch(`${API_URL}/functions/v1/media`, {
      method: 'POST',
      headers: { authorization: `Bearer ${EXTRACT_SECRET}`, 'content-type': 'application/json' },
      body: JSON.stringify({ item_id: id }),
    });
    expect(await res.json()).toEqual({ outcome: 'fetch_failed' });
    const { data } = await admin.from('items').select('thumb_path, image_url').eq('id', id)
      .single<{ thumb_path: string | null; image_url: string | null }>();
    expect(data).toEqual({ thumb_path: null, image_url: null });
  });

  it("makes a thumbnail for a post's further picture, and tombstones it with its item (#64)", async () => {
    const itemId = await readyItem();
    const { data: picture, error } = await admin.from('item_pictures')
      .insert({ item_id: itemId, user_id: userId, position: 1, image_url: PUBLIC_IMAGE }).select('id').single<{ id: string }>();
    if (error) throw error;
    const row = await waitForPicture(picture.id);
    expect(row).toMatchObject({ thumb_w: 544, thumb_h: 184 });
    expect(row.thumb_path).toMatch(new RegExp(`^${userId}/thumbs/${picture.id}-[0-9a-f]{12}\\.webp$`));
    const deletion = await admin.from('items').update({ deleted_at: new Date().toISOString() }).eq('id', itemId);
    if (deletion.error) throw deletion.error;
    const { data: after } = await admin.from('item_pictures').select('deleted_at').eq('id', picture.id).single<{ deleted_at: string | null }>();
    expect(after?.deleted_at).not.toBeNull();
  });

  it("makes a post's pictures one after another, past one it can't use (#64)", async () => {
    const itemId = await readyItem();
    const addresses = [PUBLIC_IMAGE, PRIVATE_IMAGE, PUBLIC_IMAGE, PUBLIC_IMAGE];
    const rows = addresses.map((image_url, at) => ({ item_id: itemId, user_id: userId, position: at + 1, image_url }));
    const { data: pictures, error } = await admin.from('item_pictures').insert(rows).select('id, position').order('position')
      .overrideTypes<{ id: string; position: number }[], { merge: false }>();
    if (error) throw error;
    await waitForPicture(pictures.at(-1)?.id ?? '');
    const { data: made } = await admin.from('item_pictures').select('position, updated_at').eq('item_id', itemId).not('thumb_path', 'is', null)
      .order('updated_at').overrideTypes<{ position: number }[], { merge: false }>();
    expect(made?.map(({ position }) => position)).toEqual([1, 3, 4]);
  });

  it("drops a post's further picture it can't use, and only that (#64)", async () => {
    const itemId = await readyItem();
    const { data: picture, error } = await admin.from('item_pictures')
      .insert({ item_id: itemId, user_id: userId, position: 1, image_url: PRIVATE_IMAGE }).select('id').single<{ id: string }>();
    if (error) throw error;
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let address: string | null = PRIVATE_IMAGE;
    while (address !== null && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      const { data } = await admin.from('item_pictures').select('image_url').eq('id', picture.id).single<{ image_url: string | null }>();
      address = data ? data.image_url : address;
    }
    expect(address).toBeNull();
  });
});
