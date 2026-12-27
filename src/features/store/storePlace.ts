/** Where the Store is, as its address says it. No imports: the router reads this file too. */

export const STORE_PATH = '/app-store';
/** Sent when the Store's address changed without a browser event */
export const STORE_URL_EVENT = 'cluaiz:store-url';
export const STORE_TABS = ['Discover', 'Models', 'Plugins', 'Skills', 'Connectors', 'Apps', 'Installed'] as const;
export type StoreTab = typeof STORE_TABS[number];

/**
 * The parts of an address that name a place; the filters of a family or provider page are added by those pages.
 * `place` is where models run: on this computer, unless it says `cloud`. `view=installed` shows what a person has of a tab.
 */
const PLACE_PARAMS = ['store', 'place', 'view', 'q', 'purpose', 'app', 'family', 'model', 'pick', 'package', 'provider', 'show'] as const;
/** What opens one item's page; without any of them the tab's list is shown */
const DETAIL_PARAMS = ['app', 'family', 'model', 'pick', 'package', 'provider', 'show'] as const;
const PAGE_FILTERS = ['type', 'format', 'traits', 'status', 'picker'] as const;
export const STORE_PARAMS: readonly string[] = [...PLACE_PARAMS, ...PAGE_FILTERS];

export type StorePlace = Partial<Record<Exclude<typeof PLACE_PARAMS[number], 'store'>, string>> & { store?: StoreTab };

export const storeTab = (value: string | null | undefined): StoreTab => STORE_TABS.find(tab => tab === value) ?? 'Discover';

export function readStorePlace(search: string): StorePlace & { store: StoreTab } {
    const params = new URLSearchParams(search), place: Record<string, string> = {};
    for (const name of PLACE_PARAMS) { const value = params.get(name); if (value) place[name] = value; }
    // The cloud once was a tab of its own
    if (place.store === 'Cloud') return { ...place, store: 'Models', place: 'cloud' };
    return { ...place, store: storeTab(place.store) };
}
export const isDetail = (place: StorePlace) => DETAIL_PARAMS.some(name => name !== 'show' && name !== 'pick' && place[name]);

export function storeUrl(place: StorePlace = {}): string {
    const params = new URLSearchParams();
    for (const name of PLACE_PARAMS) {
        const value = place[name];
        if (value && !(name === 'store' && value === 'Discover')) params.set(name, value);
    }
    return STORE_PATH + (params.size ? `?${params}` : '');
}

/** The Store button of the rail: an open item goes back to its list, a list goes to the front page */
export function railPlace(path: string, search: string): StorePlace {
    if (path !== STORE_PATH) return {};
    const place = readStorePlace(search);
    return isDetail(place) ? { store: place.store, place: place.place, view: place.view } : {};
}

/** The section names of the addresses the Store took over, and the tab each one is now */
export const SECTION_TABS = { models: 'Models', mcp: 'Connectors', skills: 'Skills', plugins: 'Plugins' } as const;
export type StoreSection = keyof typeof SECTION_TABS;
export const storeSection = (value: string | null): StoreSection =>
    value && Object.prototype.hasOwnProperty.call(SECTION_TABS, value) ? value as StoreSection : 'models';

const OLD_PATHS = ['/models-and-tools', '/toolkit'];
export const isOldStorePath = (path: string) => OLD_PATHS.includes(path.toLowerCase().replace(/\/$/, ''));

/** The Store address of an old Models & Tools address (`/models-and-tools?section=…`, `/toolkit?…`) */
export function storeUrlFromOld(search: string): string {
    const old = new URLSearchParams(search), get = (name: string) => old.get(name) ?? undefined;
    const name = old.get('section'), pack = get('package'), view = get('list') === 'installed' ? 'installed' : undefined;
    if (name === 'extensions') return STORE_PATH;
    let place: StorePlace, filters: readonly string[] = [];
    if (pack && (!name || storeSection(name) !== 'models')) place = { store: name ? SECTION_TABS[storeSection(name)] : undefined, package: pack };
    else if (storeSection(name) !== 'models') place = { store: SECTION_TABS[storeSection(name)], view };
    else if (get('place') === 'cloud') {
        place = { store: 'Models', place: 'cloud', ...(get('provider') ? { provider: get('provider'), model: get('model') } : { view }) };
        filters = ['type', 'traits', 'status', 'picker'];
    } else {
        const open = Boolean(get('family') || get('model'));
        place = open ? { store: 'Models', family: get('family'), model: get('model'), pick: get('pick'), show: get('show') } : { store: 'Models', view };
        filters = open ? ['type', 'format'] : [];
    }
    const url = new URL(storeUrl(place), 'http://store');
    for (const filter of filters) if (get(filter)) url.searchParams.set(filter, get(filter)!);
    return url.pathname + url.search;
}
