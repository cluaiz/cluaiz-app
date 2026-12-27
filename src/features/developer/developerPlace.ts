/** Where Developer is: its two sides, their addresses, and the place each one was left at. No imports: the router reads this file too. */

export type DeveloperSide = 'apis' | 'sdk';
/** The App view behind each side. Their addresses are the ones they had before they were put together. */
export const SIDE_VIEW = { apis: 'apis', sdk: 'app-studio' } as const;
/** What only an address of the SDK side holds; `app` there is an App API, in the Store it is an app */
export const SDK_PARAMS = ['panel', 'component', 'app'] as const;

export const developerSideOf = (view: string): DeveloperSide | undefined =>
    view === SIDE_VIEW.apis ? 'apis' : view === SIDE_VIEW.sdk ? 'sdk' : undefined;

const KEY = 'cluaiz-developer-place';
type Kept = { side?: DeveloperSide } & Partial<Record<DeveloperSide, string>>;
function read(): Kept {
    try { return (JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}) as Kept; } catch { return {}; }
}

/** Remembers an open Developer page before the address changes; another page changes nothing */
export function keepDeveloperPlace({ pathname, search }: { pathname: string; search: string }) {
    const side = developerSideOf(pathname.toLowerCase().replace(/^[/]|[/]$/g, ''));
    if (!side) return;
    try { localStorage.setItem(KEY, JSON.stringify({ ...read(), side, [side]: search })); } catch { /* no storage: it opens at its start */ }
}

/** The side that was open last; APIs the first time */
export const lastDeveloperSide = (): DeveloperSide => read().side === 'sdk' ? 'sdk' : 'apis';
export function developerUrl(side: DeveloperSide): string {
    const search = read()[side];
    return `/${SIDE_VIEW[side]}${typeof search === 'string' && search.startsWith('?') ? search : ''}`;
}
