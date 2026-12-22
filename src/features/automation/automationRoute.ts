import type { Section } from './home/AutomationHome';

const SECTIONS: Section[] = ['chat', 'home', 'activity', 'workflows', 'agents', 'runs', 'approvals', 'connections'];

/** Where Automation is, as the address says: `/automation?s=runs&home=<project id>`, `?flow=name`, `?flow=new` */
export interface AutomationPlace { section: Section; flow: string | null; home: string | null }

export function readPlace(): AutomationPlace {
    const params = new URL(window.location.href).searchParams;
    const section = params.get('s') as Section | null;
    return { section: section && SECTIONS.includes(section) ? section : 'home', flow: params.get('flow'), home: params.get('home') };
}

/** Puts the place in the address, so a refresh, a copied link and Back return to the same section or workflow */
export function writePlace(place: AutomationPlace, replace = false) {
    if (!window.location.pathname.startsWith('/automation')) return;
    const url = new URL(window.location.href);
    const set = (key: string, value?: string | null) => { if (value) url.searchParams.set(key, value); else url.searchParams.delete(key); };
    set('s', place.section === 'home' ? null : place.section);
    set('home', place.home);
    set('flow', place.flow);
    url.searchParams.delete('folder');
    url.searchParams.delete('file');
    const target = url.pathname + url.search + url.hash;
    if (target === window.location.pathname + window.location.search + window.location.hash) return;
    if (replace) window.history.replaceState(window.history.state, '', target);
    else window.history.pushState(window.history.state, '', target);
}
