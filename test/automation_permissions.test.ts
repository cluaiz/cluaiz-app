import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { agreed, flowsApi, flowsIn, sendAsking, type PermissionsAsked } from '../src/api/engine/automation';
import { nextRun, triggerNotes } from '../src/features/automation/home/homeText';
import { placeLines, useFlows } from '../src/features/automation/useFlows';
import { useFlowDocument } from '../src/features/automation/studio/useFlowDocument';
import { useFlowRuns } from '../src/features/automation/studio/useFlowRuns';
import { NewAgentDialog } from '../src/features/automation/agents/NewAgentDialog';
import { FlowEditor } from '../src/features/automation/FlowEditor';

// Bundle with --alias:@cluaiz/ui/code=./test/helpers/hookReact and the two React aliases (see test/README.md).
// A stand-in Engine asks for permissions; a folder of them may be a link, and the link may change between two calls.
// The forms are read as trees: an element is its type and what it was given
const elements = (runtime as any).default ?? runtime;
elements.jsx = elements.jsxs = (type: unknown, props: object) => ({ type, props });
const mount = elements.mount as <T>(hook: () => T) => { out: T; unmount(): void; render(): void };
const tick = (ms = 15) => new Promise(resolve => setTimeout(resolve, ms));
const LINK = { 'report.txt': 'C:\\data\\other.txt' }, MOVED = { 'report.txt': 'C:\\private\\keys.txt' };
const NEEDED = { folders: ['report.txt'] };
let sent: { method: string; params: any }[], places: Record<string, string> | null, needed: object, status: string | undefined;
beforeEach(() => { sent = []; places = LINK; needed = NEEDED; status = undefined; });
const changes = () => sent.filter(({ method }) => /save|enable|run$/.test(method)).map(({ params: { permissions_confirmed, folders_lead_to } }) => [permissions_confirmed, folders_lead_to]);
const flow = (enabled = false) => ({ name: 'weekly', project: 'p', path: 'weekly.yaml', format: 'yaml', enabled, triggers: [{ id: 'a', kind: 'schedule', ...(status && { status }) }] });
globalThis.fetch = (async (_url: unknown, init: any) => {
    const { id, method, params } = JSON.parse(init.body);
    sent.push({ method, params });
    await tick(1);
    const answer = (body: object) => new Response(JSON.stringify({ jsonrpc: '2.0', id, ...body }), { headers: { 'content-type': 'application/json' } });
    if (/save|enable|run$/.test(method)) {
        // As the Engine compares them: a folder that is a link counts only with its place
        const seen = JSON.stringify(params.folders_lead_to) === JSON.stringify(places ?? undefined);
        if (!params.permissions_confirmed || (places && !seen)) return answer({ error: { code: -32005, message: 'not confirmed',
            data: { type: 'permissions_unconfirmed', permissions_needed: NEEDED, ...(places && { folders_lead_to: places }) } } });
        if (!places && 'folders_lead_to' in params) return answer({ error: { code: -32602, message: 'unknown field `folders_lead_to`' } });
    }
    const result: Record<string, object> = { 'automations.save': { automation: flow() }, 'automations.enable': { automation: flow(true) }, 'automations.run': { run_id: 'r1' },
        'automations.get': { automation: flow(), format: 'yaml', text: 'automation: 1.0\nname: weekly\nsteps: []\n' }, 'automations.schema': { version: '1', schema: {} },
        'automations.validate': { valid: true, problems: [], permissions_needed: needed }, 'automations.list': { automations: [flow()] }, 'automations.runs': { runs: [], next: null },
        'automations.run_get': { run: { run_id: 'r1', automation: 'weekly', status: 'succeeded', created_at: '2026-01-01T00:00:00Z' }, steps: [] }, 'automations.nodes': { nodes: [] } };
    return answer({ result: result[method] ?? {} });
}) as any;

/** The three answers of the Engine every caller must live with: no link, a link, and a link that moves after the yes. */
const FIRST = [undefined, undefined], YES = [true, undefined];
async function through(name: string, ask: () => Promise<unknown>, asked: () => PermissionsAsked | null, yes: () => unknown, confirmed: unknown[]) {
    places = null; sent = [];
    await ask(); await tick();
    if (confirmed[0]) assert.deepEqual([asked(), changes()], [null, [YES]], `${name}: an Engine that names no place`);
    else {
        assert.deepEqual(asked(), { missing: NEEDED }, name);
        yes(); await tick();
        assert.deepEqual([asked(), changes()], [null, [FIRST, YES]], `${name}: an Engine that names no place`);
    }
    places = LINK; sent = [];
    await ask(); await tick();
    assert.deepEqual(asked(), { missing: NEEDED, places: LINK }, name);
    yes(); await tick();
    assert.deepEqual([asked(), changes()], [null, [confirmed, [true, LINK]]], `${name}: the same object goes back`);
    sent = [];
    await ask(); await tick();
    places = MOVED;
    yes(); await tick();
    assert.deepEqual(asked(), { missing: NEEDED, places: MOVED }, `${name}: the new place is asked`);
    assert.deepEqual(changes(), [confirmed, [true, LINK]], `${name}: and not confirmed by itself`);
    yes(); await tick();
    assert.deepEqual([asked(), changes().at(-1)], [null, [true, MOVED]], name);
}
/** What is asked, without what the caller keeps beside it */
const only = (value: any): PermissionsAsked | null => value && { missing: value.missing, ...(value.places && { places: value.places }) };

test('the list turns an automation on', async () => {
    const view = mount(() => useFlows());
    await tick(30);
    await through('list', () => view.out.setEnabled(view.out.flows![0], true), () => only(view.out.confirmation), () => view.out.confirm(), FIRST);
    view.unmount();
});

test('the editor saves, and turns on', async () => {
    const api = flowsIn(null), target = flow() as any, view = mount(() => useFlowDocument(target, api));
    await tick(30);
    await through('save', () => view.out.save(), () => only(view.out.confirming), () => view.out.confirm(), FIRST);
    assert.equal(view.out.confirmLabel, 'Confirm and save');
    await through('turn on', () => view.out.turn(true), () => only(view.out.confirming), () => view.out.confirm(), FIRST);
    view.unmount();
});

test('the text editor saves', async () => {
    const target = flow() as any, view = mount(() => FlowEditor({ target, onClose: () => {} }) as any);
    await tick(30);
    const dialog = () => all(view.out).find(item => item.props.title === 'Confirm what this automation may do')!.props;
    const save = async () => all(view.out).find(item => item.props.children === 'Save')!.props.onClick();
    await through('text editor', save, () => dialog().open ? only(dialog().description.props.asked) : null, () => dialog().actions[1].onClick(), FIRST);
    view.unmount();
});

test('a copy is run: the first answer can ask already', async () => {
    const api = flowsIn(null), view = mount(() => useFlowRuns('weekly', api));
    await tick(30);
    await through('run', () => view.out.start(undefined, { a: 1 }, { name: 'copy' }), () => only(view.out.confirming), () => view.out.confirm(), YES);
    assert.deepEqual([sent.at(-1) && sent.filter(item => item.method === 'automations.run').at(-1)!.params.mocks], [{ a: 1 }]);
    view.out.start(undefined, undefined, { name: 'copy' });
    places = LINK;
    await tick();
    view.out.cancelConfirm();
    await tick();
    assert.equal(view.out.confirming, null);
    view.unmount();
});

/** Every element of a drawn tree */
function all(node: any): any[] { return !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(all) : [node, ...all(node.props?.children)]; }

test('a new agent: the form asks for the places when the save is refused', async () => {
    const made: unknown[] = [], view = mount(() => NewAgentDialog({ onClose: () => {}, onCreated: agent => made.push(agent) }) as any);
    const type = (at: number, value: string) => { all(view.out).filter(item => item.props.onChange && 'value' in item.props && 'placeholder' in item.props)[at].props.onChange({ target: { value } }); view.render(); };
    type(0, 'Notes'); type(1, 'Writes notes'); type(2, 'Read and write.');
    await tick();
    const asks = () => all(view.out).find(item => item.props.asked)?.props.asked, submit = async () => { (view.out as any).props.onSubmit(); await tick(40); };
    await submit();
    assert.deepEqual([asks(), changes()], [{ missing: NEEDED }, []]);
    await submit();
    assert.deepEqual([asks(), changes(), made.length], [{ missing: NEEDED, places: LINK }, [[true, undefined]], 0]);
    places = MOVED;
    await submit();
    assert.deepEqual([asks().places, made.length], [MOVED, 0]);
    await submit();
    assert.deepEqual([changes().at(-1), made.length], [[true, MOVED], 1]);
    // An agent that needs nothing is saved as before
    needed = {}; places = null; sent = [];
    const plain = mount(() => NewAgentDialog({ onClose: () => {}, onCreated: agent => made.push(agent) }) as any);
        await flowsApi.save({ text: 'x', format: 'yaml', permissions_confirmed: false, ...agreed(false) }).catch(() => {});
    assert.deepEqual(changes(), [[false, undefined]]);
    plain.unmount(); view.unmount();
});

test('the picked steps are saved as a new automation: asked again for a new place, never sent after a no', async () => {
    const asked: PermissionsAsked[] = [], save = (yes: any) => flowsApi.save({ text: 'x', format: 'yaml', overwrite: false, ...agreed(yes) });
    await sendAsking(save, question => { asked.push(question); if (asked.length === 1) places = MOVED; return true; });
    assert.deepEqual([asked.map(item => item.places), changes()], [[LINK, MOVED], [FIRST, [true, LINK], [true, MOVED]]]);
    sent = [];
    await assert.rejects(sendAsking(save, () => false));
    assert.equal(changes().length, 1);
});

test('one plain line per link', () => {
    assert.deepEqual([placeLines(LINK), placeLines({}), placeLines()], [['report.txt leads to C:\\data\\other.txt'], [], []]);
});

const triggers = (...list: object[]) => ({ ...flow(true), triggers: list }) as any;
test('the state of the triggers in plain words', async () => {
    const waiting = { id: 'a', kind: 'schedule', status: 'waiting_for_permission', message: 'the file asks for permissions not confirmed', next_at: '2026-01-01T00:00:00Z' };
    const active = { id: 'b', kind: 'schedule', status: 'active', next_at: '2026-02-01T00:00:00Z' };
    const wait = { title: 'Waiting for your permission', reason: waiting.message, needsYes: true };
    assert.deepEqual([triggerNotes(triggers(waiting)), nextRun(triggers(waiting))], [[wait], undefined]);
    assert.deepEqual([triggerNotes(triggers(active)), nextRun(triggers(active))], [[], active.next_at]);
    // Several with different states: each state once, and the time of the one that runs
    const many = triggers(waiting, { ...waiting, id: 'c' }, active, { id: 'd', kind: 'webhook', status: 'error', message: 'port is taken' }, { id: 'e', kind: 'file', status: 'held_back', message: 'too many runs' }, { id: 'f', kind: 'manual', status: 'manual' });
    assert.deepEqual([triggerNotes(many), nextRun(many)], [[wait, { title: 'Error', reason: 'port is taken', needsYes: false }, { title: 'Held back', reason: 'too many runs', needsYes: false }], active.next_at]);
    // An Engine without the state
    const old = triggers({ id: 'a', kind: 'schedule', next_at: active.next_at });
    assert.deepEqual([triggerNotes(old), nextRun(old), triggerNotes({ ...flow(), triggers: undefined } as any)], [[], active.next_at, []]);
});

test('"Review and allow" on a trigger that waits opens the confirm step, and nothing is confirmed before the yes', async () => {
    status = 'waiting_for_permission'; places = null;
    const view = mount(() => useFlows());
    await tick(30);
    const row = view.out.flows![0];
    assert.equal(triggerNotes(row)[0].needsYes, true);
    await view.out.setEnabled(row, true);
    assert.deepEqual([only(view.out.confirmation), changes()], [{ missing: NEEDED }, [FIRST]]);
    status = 'active';
    view.out.confirm();
    await tick(40);
    assert.deepEqual([changes().at(-1), triggerNotes(view.out.flows![0])], [YES, []]);
    view.unmount();
});
