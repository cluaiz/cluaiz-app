import type { StoreData } from '../useStoreData';
import type { StoreFeed, StoreSource } from '../storeTypes';
import { appSource } from './apps';
import { modelSource } from './models';
import { packageSource } from './packages';
import { providerSource } from './providers';
import { sampleSource } from './samples';

/** Everything the Store lists. Add a source here and its items are in every section, category and search they fit. */
export const STORE_SOURCES: StoreSource[] = [appSource, modelSource, packageSource, providerSource, sampleSource];

export interface StoreShelf { items: StoreFeed['items']; loading: Set<string>; problems: { id: string; text: string; retry?: () => void }[] }
export function readStore(data: StoreData, sources: StoreSource[] = STORE_SOURCES): StoreShelf {
    const feeds = sources.map(source => ({ id: source.id, feed: source.read(data) }));
    return {
        items: feeds.flatMap(({ feed }) => feed.items), loading: new Set(feeds.filter(({ feed }) => feed.loading).map(({ id }) => id)),
        problems: feeds.flatMap(({ id, feed }) => feed.error ? [{ id, text: feed.error, retry: feed.retry }] : []),
    };
}
