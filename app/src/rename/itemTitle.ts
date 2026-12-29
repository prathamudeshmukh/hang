/** The same cap `extract` puts on a title (`itemPatch.ts`). */
export const USER_TITLE_MAX = 500;

/** What names an item: the person's own name for it (#101), then what extraction or the share gave. */
export interface TitledItem {
  readonly userTitle: string | null;
  readonly title: string | null;
  readonly sharedTitle: string | null;
}

/** The name the item would have without a rename; the rename sheet shows it as *was: …*. */
export function originalTitle({ title, sharedTitle }: TitledItem): string | null {
  return title ?? sharedTitle;
}

/** The one place every surface reads an item's name from. */
export function displayTitle(item: TitledItem): string | null {
  return item.userTitle ?? originalTitle(item);
}

/** What a rename stores: null (back to the original) for a blank or unchanged entry. */
export function userTitleFrom(entry: string, original: string | null): string | null {
  const trimmed = entry.trim();
  if (trimmed === '' || trimmed === original?.trim()) return null;
  return trimmed.slice(0, USER_TITLE_MAX);
}
