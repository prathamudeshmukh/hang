import { readBrand } from '../brand.ts';
import { isShopPage } from '../shop.ts';
import { isHtml } from '../text.ts';
import type { ContentSource } from '../types.ts';
import { linkCard } from './generic.ts';

/** A product listing is a link (#93): a picture and its description, never a read with a reading time. */
export const shopPage: ContentSource = {
  name: 'shopPage',
  matches: () => true,
  extract: async (ctx) => {
    const page = await ctx.page();
    if (!isHtml(page.contentType) || !isShopPage(page.body)) return null;
    return { ...linkCard(page, ctx.sharedTitle), adapter: 'shopPage', brand: readBrand(page.body) };
  },
};
