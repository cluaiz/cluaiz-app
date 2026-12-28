import type { FlowSummary, Home } from '../../../api/engine/automation';
import { flowId, homeOfFlow } from '../useFlows';
import { idIn, type Place } from '../places/places';

/** One heading of the list: a place (Personal or a project) or one of its folders. `flows` are those directly under it */
export interface FlowGroup { key: string; kind: 'place' | 'folder'; home: Home; name: string; count: number; flows: FlowSummary[]; folders: FlowGroup[] }
/** Up to this many automations every group is open until it is closed; with more only Personal is */
export const SMALL = 40;

/** The list by where it lives: Personal, then the projects by name, each with its folders and then what is in none */
export function groupFlows(flows: FlowSummary[], folders: Record<string, string>, nameOf: (home: Home) => string): FlowGroup[] {
    const places = new Map<Home, FlowGroup>();
    for (const flow of [...flows].sort((a, b) => a.name.localeCompare(b.name))) {
        const home = homeOfFlow(flow, null), folder = folders[flowId(flow)] ?? '';
        if (!places.has(home)) places.set(home, { key: idIn(home, ''), kind: 'place', home, name: nameOf(home), count: 0, flows: [], folders: [] });
        const place = places.get(home)!;
        place.count++;
        if (!folder) { place.flows.push(flow); continue; }
        let group = place.folders.find(item => item.name === folder);
        if (!group) { group = { key: idIn(home, folder), kind: 'folder', home, name: folder, count: 0, flows: [], folders: [] }; place.folders.push(group); }
        group.count++; group.flows.push(flow);
    }
    const list = [...places.values()].sort((a, b) => Number(a.home !== null) - Number(b.home !== null) || a.name.localeCompare(b.name));
    for (const place of list) place.folders.sort((a, b) => a.name.localeCompare(b.name));
    return list;
}

/** The key under which the group of the projects without automations is kept open */
export const EMPTY_KEY = 'projects without automations';
/** The projects whose list was read and holds nothing; `words` of a search narrow them by name */
export function placesWithout(flows: FlowSummary[], places: Place[], read: ReadonlySet<Home>, words = ''): Place[] {
    const filled = new Set(flows.map(flow => homeOfFlow(flow, null))), needle = words.trim().toLowerCase();
    return places.filter(place => place.home !== null && read.has(place.home) && !filled.has(place.home) && place.name.toLowerCase().includes(needle));
}

/** Whether a group is open before the user has opened or closed it */
export const openAtFirst = (group: FlowGroup, total: number) => total <= SMALL || (group.kind === 'place' && group.home === null);

const STORE = 'cluaiz_flow_groups_v1';
export type OpenGroups = Record<string, boolean>;
export const readOpen = (): OpenGroups => { try { const kept = JSON.parse(localStorage.getItem(STORE) ?? '{}'); return kept && typeof kept === 'object' ? kept as OpenGroups : {}; } catch { return {}; } };
export const keepOpen = (open: OpenGroups) => { try { localStorage.setItem(STORE, JSON.stringify(open)); } catch { /* asked again next time */ } };
