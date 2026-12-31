import type { MissingThumb, ThumbStore } from './thumbStore.ts';

/** Where thumbnail files live on the device. */
export interface ThumbFilesPort {
  /** Named after the server file, so a new thumbnail gets a new local file (the image cache keys on the uri, #107). */
  uriFor(thumbPath: string): string;
  /** Every file in the thumbnails folder. */
  list(): Promise<readonly string[]>;
  download(url: string, uri: string): Promise<void>;
  /** Idempotent: a missing file is fine. */
  remove(uri: string): Promise<void>;
}

/** Signed links for the private `media` bucket; a path it leaves out couldn't be signed. */
export interface ThumbSigner {
  sign(paths: readonly string[]): Promise<ReadonlyMap<string, string>>;
}

export interface ThumbSyncDeps {
  readonly store: ThumbStore;
  readonly files: ThumbFilesPort;
  readonly signer: ThumbSigner;
  /** Never given a URL: signed links carry a token and source links are private (SPEC §7). */
  readonly log: (message: string) => void;
}

export interface ThumbReport {
  readonly downloaded: number;
  readonly failed: number;
  readonly removed: number;
}

const CONCURRENCY = 3;
const SIGN_BATCH = 50;

async function inPool<T>(tasks: readonly T[], worker: (task: T) => Promise<void>): Promise<void> {
  const queue = [...tasks];
  const lanes = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    for (let task = queue.shift(); task !== undefined; task = queue.shift()) await worker(task);
  });
  await Promise.all(lanes);
}

/**
 * Keeps `thumbs/` in step with the items (SPEC §4, #27): drop files whose item is gone, then download the
 * missing ones. A thumbnail is fetched again only when the server makes a new one (a new path, #107); the old file
 * stays on screen until then. Failures wait for the next run.
 */
export function createThumbSync({ store, files, signer, log }: ThumbSyncDeps) {
  // Passes and clean-ups take turns: a clean-up during a download would take a file not yet recorded for a stray.
  let turn: Promise<unknown> = Promise.resolve();
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = turn.catch(() => undefined).then(work);
    turn = next;
    return next;
  }

  async function removeGoneFiles(): Promise<number> {
    const stale = store.stale();
    store.forget(stale.map(({ itemId }) => itemId));
    const known = new Set(store.all().map(({ fileUri }) => fileUri));
    const strays = (await files.list()).filter((uri) => !known.has(uri));
    const doomed = [...stale.map(({ fileUri }) => fileUri), ...strays];
    await Promise.all(doomed.map((uri) => files.remove(uri)));
    return new Set(doomed).size;
  }

  async function downloadOne(thumb: MissingThumb, url: string | undefined): Promise<boolean> {
    if (!url) return false;
    const uri = files.uriFor(thumb.thumbPath);
    try {
      await files.download(url, uri);
      store.record({ itemId: thumb.itemId, fileUri: uri, thumbPath: thumb.thumbPath });
    } catch (error) {
      log(`thumbnail for ${thumb.itemId} failed: ${error instanceof Error ? error.name : 'unknown'}`);
      if (uri !== thumb.fileUri) await files.remove(uri).catch(() => undefined);
      return false;
    }
    if (thumb.fileUri && thumb.fileUri !== uri) await files.remove(thumb.fileUri).catch(() => undefined);
    return true;
  }

  async function signed(batch: readonly MissingThumb[]): Promise<ReadonlyMap<string, string>> {
    try {
      return await signer.sign(batch.map(({ thumbPath }) => thumbPath));
    } catch (error) {
      log(`signing ${batch.length} thumbnails failed: ${error instanceof Error ? error.name : 'unknown'}`);
      return new Map();
    }
  }

  /** Asks what's missing again before each batch, so a link saved meanwhile goes ahead of a post's further pictures (#64). */
  async function download(): Promise<Pick<ThumbReport, 'downloaded' | 'failed'>> {
    const tried = new Set<string>();
    const nextBatch = () => store.missing().filter(({ thumbPath }) => !tried.has(thumbPath)).slice(0, SIGN_BATCH);
    let downloaded = 0;
    for (let batch = nextBatch(); batch.length > 0; batch = nextBatch()) {
      batch.forEach(({ thumbPath }) => tried.add(thumbPath));
      const urls = await signed(batch);
      await inPool(batch, async (thumb) => {
        if (await downloadOne(thumb, urls.get(thumb.thumbPath))) downloaded += 1;
      });
    }
    return { downloaded, failed: tried.size - downloaded };
  }

  async function pass(): Promise<ThumbReport> {
    const removed = await removeGoneFiles();
    return { ...(await download()), removed };
  }

  let running: Promise<ThumbReport> | null = null;
  let followUp: Promise<ThumbReport> | null = null;

  function run(): Promise<ThumbReport> {
    if (!running) {
      running = inTurn(pass).finally(() => {
        running = null;
      });
      return running;
    }
    followUp ??= running.catch(() => undefined).then(() => {
      followUp = null;
      return run();
    });
    return followUp;
  }

  const reconcile = (): Promise<number> => inTurn(removeGoneFiles);

  return { run, reconcile };
}

export type ThumbSync = ReturnType<typeof createThumbSync>;
