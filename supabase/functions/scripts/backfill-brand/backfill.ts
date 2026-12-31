import type { ClaimedItem } from '../../extract/types.ts';

export interface ItemBrand {
  readonly itemId: string;
  readonly brand: string;
}

export interface BackfillStore {
  readonly listShopPagesWithoutBrand: () => Promise<readonly ClaimedItem[]>;
  /** Writes `brand` only. */
  readonly saveBrand: (brand: ItemBrand) => Promise<void>;
}

export interface BackfillRun {
  readonly store: BackfillStore;
  /** Fetches the page again; null when it names no brand (or no longer reads as a shop page). */
  readonly readBrand: (item: ClaimedItem) => Promise<string | null>;
  readonly apply: boolean;
  /** Ids and counts only: addresses can say what someone shops for. */
  readonly print: (line: string) => void;
}

async function readOrNull(run: BackfillRun, item: ClaimedItem): Promise<string | null> {
  try {
    return await run.readBrand(item);
  } catch (error) {
    run.print(`skipped ${item.id}: ${error instanceof Error ? error.name : 'error'}`);
    return null;
  }
}

/** #149's one-off: shop pages saved before `brand` existed get theirs. Dry run unless `apply`. */
export async function runBackfill(run: BackfillRun): Promise<number> {
  const pages = await run.store.listShopPagesWithoutBrand();
  let found = 0;
  for (const item of pages) {
    const brand = await readOrNull(run, item);
    if (brand === null) continue;
    found += 1;
    if (run.apply) await run.store.saveBrand({ itemId: item.id, brand });
  }
  const suffix = run.apply ? '' : ' (dry run: nothing changed)';
  run.print(`${pages.length} shop pages without a brand: ${found} found, ${pages.length - found} without${suffix}`);
  return found;
}
