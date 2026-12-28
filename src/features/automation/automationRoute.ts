import { AUTOMATION_FILTER_PARAMS } from '../../core/router';

/** The pages of the Agents section. Agent files (Personal and each project) are in Work, not here. */
export type Section = 'chat' | 'home' | 'workflows' | 'agents' | 'helpers' | 'runs' | 'approvals' | 'connections';
const SECTIONS: Section[] = ['chat', 'home', 'workflows', 'agents', 'helpers', 'runs', 'approvals', 'connections'];

export type FilterKey = typeof AUTOMATION_FILTER_PARAMS[number];
/** What a list is narrowed to, as text; a key that is not there is not narrowed */
export type Filters = Partial<Record<FilterKey, string>>;

/** Where Automation is, as the address says: `/automation?s=runs&home=<project id>&status=failed`, `?flow=name`, `?flow=new`.
 *  `home`: `all`, `personal` or a project's id. `from=all`: the open automation was opened in the list of all places. */
export interface AutomationPlace { section: Section; flow: string | null; home: string | null; all: boolean; filters: Filters }

const ALL = 'all', PERSONAL = 'personal';

export function readPlace(): AutomationPlace {
    const params = new URL(window.location.href).searchParams;
    const asked = params.get('s'), home = params.get('home'), flow = params.get('flow');
    const filters: Filters = {};
    for (const key of AUTOMATION_FILTER_PARAMS) { const value = params.get(key); if (value) filters[key] = value; }
    // Activity was a page of its own before it became a tab of Runs
    if (asked === 'activity') filters.tab = 'activity';
    const section = asked === 'activity' ? 'runs' : SECTIONS.includes(asked as Section) ? asked as Section : 'home';
    // An address with an automation and no place is one from before there was a choice: Personal
    const all = flow ? params.get('from') === ALL : home === ALL || home === null;
    return { section, flow, home: home === ALL || home === PERSONAL ? null : home, all, filters };
}

/** Puts the place in the address, so a refresh, a copied link and Back return to the same section, place and filters */
export function writePlace(place: AutomationPlace, replace = false) {
    if (!window.location.pathname.startsWith('/automation')) return;
    const url = new URL(window.location.href);
    const set = (key: string, value?: string | null) => { if (value) url.searchParams.set(key, value); else url.searchParams.delete(key); };
    set('s', place.section === 'home' ? null : place.section);
    set('home', place.all && !place.flow ? ALL : place.home ?? PERSONAL);
    set('from', place.all && place.flow ? ALL : null);
    set('flow', place.flow);
    for (const key of AUTOMATION_FILTER_PARAMS) set(key, place.filters[key]);
    url.searchParams.delete('file');
    const target = url.pathname + url.search + url.hash;
    if (target === window.location.pathname + window.location.search + window.location.hash) return;
    if (replace) window.history.replaceState(window.history.state, '', target);
    else window.history.pushState(window.history.state, '', target);
}
