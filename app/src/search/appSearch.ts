import { db } from '@/db/client';
import { appListSources } from '@/home/appListSources';
import { readResults, type Search } from './results';
import { createSearchStore, type SearchRequest } from './searchStore';

/** The results as a wall the hero flies from and back to. */
export const SEARCH_SCOPE = 'search';

const store = createSearchStore(db);

export const findNow = (request: SearchRequest): Search => ({ request, hits: store.find(request, new Date()) });

export const readNow = (search: Search) => readResults(appListSources, search, new Date());
