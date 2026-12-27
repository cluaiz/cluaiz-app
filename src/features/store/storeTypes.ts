import type { IconComponent } from '@cluaiz/ui/icon';
import type { StoreData } from './useStoreData';
import type { StorePlace } from './storePlace';

export type StoreKind = 'app' | 'family' | 'model' | 'provider' | 'plugin' | 'skill' | 'connector';
/** `update`: installed, and a newer version is published. `sample`: shown in development builds only, never installable. */
export type StoreState = 'available' | 'installed' | 'update' | 'sample';

/** One thing the Store lists. Every card, row, section and search result is drawn from this and nothing else. */
export interface StoreItem {
    /** `kind:id`, unique in the Store */
    key: string;
    kind: StoreKind;
    id: string;
    name: string;
    maker: string;
    summary: string;
    /** What the item is about, as its source says it; purposes and search read these */
    tags: string[];
    icon: { url?: string; glyph: IconComponent; tone?: 'violet' | 'teal' | 'orange' };
    state: StoreState;
    /** The state in words where "Installed" is not the word, such as "Connected" or "3 installed" */
    stateLabel?: string;
    /** What runs for this item now, such as "Downloading 42%" */
    activity?: string;
    /** One short fact beside the maker: a version, a size, a number of models */
    fact?: string;
    /** How the item fits this computer, for models */
    fit?: { score: number; label: string };
    popularity?: number;
    /** ISO date, for "Newest" */
    created?: string;
    /** Values the category's filter menu offers, by filter id */
    facets?: Record<string, string[]>;
    /** Its page */
    place: StorePlace;
    /** Opens it at once: apps only */
    launch?: () => void;
}
export interface StoreFeed { items: StoreItem[]; loading: boolean; error?: string; retry?: () => void }

/** A place items come from. A new kind of thing needs one more source, no change in the page. */
export interface StoreSource { id: string; read: (data: StoreData) => StoreFeed }
