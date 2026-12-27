import type { FlowRun, Home } from '../../../api/engine/automation';
import type { PendingPermissionRequest } from '../../../api/engine/permission/permission.types';
import { folderKey, placeOfRun, type Place } from '../places/places';
import { ofRun } from './RunApprovals';

/** What a request will do, in plain words. The exact request of the Engine is always shown beside it. */
export interface AskText { title: string; text: string }
const VERB: Record<string, string> = { GET: 'Read from', HEAD: 'Look at', DELETE: 'Delete something at', PUT: 'Change something at', PATCH: 'Change something at' };

export function askText(item: PendingPermissionRequest): AskText {
    if (item.method === 'plugin:http-request') {
        // `POST https://host/path via connection:<project>:<name> id=4 (412 bytes, request <hash>)` (Engine agents/src/plugins/http.rs, `description`)
        const [method = '', address = ''] = item.target.split(' '), connection = / via connection:[^:\s]+:(\S+)/.exec(item.target)?.[1], sent = /\(([^()]+), request [0-9a-f]+\)$/.exec(item.target)?.[1];
        let host = address;
        try { host = new URL(address).host; } catch { /* shown as it is written */ }
        return { title: `${VERB[method] ?? 'Send data to'} ${host}`, text: [connection && `It uses your saved connection “${connection}”.`, sent && sent !== '0 bytes' && `It sends ${sent}.`].filter(Boolean).join(' ') || 'It uses no saved connection.' };
    }
    if (item.method.startsWith('mcp:') && item.method.endsWith('-write')) return { title: 'Change data in a database', text: `Through ${item.method.slice(4, -6)}. Read the command below before you approve.` };
    if (item.method === 'automations.run') {
        // `<name> (<run id>): <question> — <details>`
        const said = /\([^()\s]+\): ([\s\S]*)$/.exec(item.target)?.[1] ?? item.target, cut = said.indexOf(' — ');
        return { title: cut > 0 ? said.slice(0, cut) : said, text: cut > 0 ? said.slice(cut + 3) : 'The automation goes on when you approve.' };
    }
    return { title: `Use ${item.method}`, text: 'Read the request below before you approve.' };
}

/** Something that waits for the person's yes: a request of the Engine, and the run that asks */
export interface Ask { item: PendingPermissionRequest; run?: FlowRun; automation: string; /** undefined: the place is not known */ home: Home | undefined }

export function askOf(item: PendingPermissionRequest, live: FlowRun[], places: Place[]): Ask {
    const run = live.find(one => ofRun(item, one.run_id));
    // `automation:<project id or folder>:<run id>`; an approval step names only the automation
    const owner = /^automation:(.+):[^:]+$/.exec(item.principal)?.[1];
    const named = owner && places.find(place => place.home === owner || place.folders.includes(folderKey(owner)));
    return { item, run, automation: run?.automation ?? (item.method === 'automations.run' ? item.principal.slice('automation:'.length) : 'An automation'),
        home: run ? placeOfRun(run, places)?.home : named ? named.home : undefined };
}

/** The requests shown for a place. One whose place is not known is shown everywhere: something that waits must not be hidden. */
export const asksIn = (asks: Ask[], all: boolean, home: Home) => asks.filter(ask => all || ask.home === undefined || ask.home === home);

/** Runs that stopped at an approval step and have no request in the Engine's list (it was started again since): they are listed, not counted twice */
export const waitingWithout = (live: FlowRun[], asks: Ask[]) =>
    live.filter(run => run.status === 'waiting' && run.waiting_for?.kind === 'approval' && !asks.some(ask => ofRun(ask.item, run.run_id)));

export type Answer = 'denied' | 'late' | 'refused';
export interface Refusal { answer: Answer; question: string; note?: string; at: string }
export const ANSWERS: Record<Answer, string> = { denied: 'Denied', late: 'No answer in time', refused: 'Not approved' };

/** What a failed run keeps of a request that got no yes. An HTTP or database call does not say if it was denied or not answered. */
export function refusalOf(run: FlowRun): Refusal | null {
    const message = run.error?.message ?? '', details = (run.error?.details ?? {}) as { by?: string; note?: string; at?: string };
    const at = details.at ?? run.finished_at ?? run.created_at;
    if (run.error?.kind === 'timeout') return message.startsWith('nobody answered in time: ') ? { answer: 'late', question: message.slice(25), at } : null;
    if (run.error?.kind !== 'approval_rejected') return null;
    const step = /^not approved \((\w+)\): ([\s\S]*)$/.exec(message);
    if (!step) return { answer: 'refused', question: message.includes('HTTP') ? 'A request to another service' : message.includes('database') ? 'A change in a database' : message, at };
    return { answer: (details.by ?? step[1]) === 'timeout' ? 'late' : 'denied', question: step[2], ...(details.note && { note: details.note }), at };
}
