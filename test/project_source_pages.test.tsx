import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { EndpointTest } from '../src/features/sources/EndpointTest';
import { SourcesPage } from '../src/features/sources/SourcesPage';
import { FORMAT } from '../src/features/sources/record';
import { DiskFolder } from '../src/features/notebook/disk/DiskFolder';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const element = (type: unknown, props: object) => ({ type, props });
// The hook runtime draws nothing: what a page would draw is read from its elements
Object.assign((runtime as any).default, { jsx: element, jsxs: element });
const mount = (page: () => unknown) => (runtime as any).mount(page);
const engine = fakeEngine();
beforeEach(() => engine.reset());
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const HOME = { base: '/home/workspace/shop', work: '/code/shop', projectId: 'shop', name: 'Shop' };

/** The first element of a drawing that fits */
function find(node: any, fits: (one: any) => boolean): any {
    if (!node || typeof node !== 'object') return undefined;
    if (Array.isArray(node)) { for (const one of node) { const found = find(one, fits); if (found) return found; } return undefined; }
    return node.props && (fits(node) ? node : find(node.props.children, fits));
}
const text = (node: any): string => node == null || typeof node === 'boolean' ? '' : Array.isArray(node) ? node.map(text).join('') : typeof node === 'object' ? text(node.props?.children) : String(node);
const press = (page: any, label: string) => find(page.out, one => one.props.onClick && text(one) === label).props.onClick();

const API = { base: 'https://a.com', sign_in: 'none' as const, methods: ['GET', 'POST'], endpoints: [] };
const openTest = (method = 'GET') => mount(() => EndpointTest({ home: HOME, api: API, endpoint: { name: 'x', method, path: '/x' }, onClose: () => undefined }));

test('an answer that cannot be shown says why, and the most the Engine gives is asked for', async () => {
    const says = async (answer: object) => {
        engine.on('web.request', () => ({ status: 'response', http_status: 200, headers: {}, truncated: false, ...answer }));
        const page = openTest(); press(page, 'Send'); await nap(30);
        const shown = text(find(page.out, one => one.props.role === 'status')); page.unmount(); return shown;
    };
    assert.match(await says({ content_type: 'application/json', truncated: true }), /^Answer 200.*larger than 64 KB/);
    assert.match(await says({ content_type: 'application/json', body_error: 'invalid_json' }), /not valid JSON/);
    assert.match(await says({ content_type: 'image/png', body_error: 'unsupported_content_type' }), /image\/png/);
    assert.match(await says({ content_type: 'application/json', json: { id: 7 } }), /"id": 7/);
    assert.match(await says({ content_type: 'text/plain', text: '' }), /No content/);
    assert.equal(engine.calls.find(([method]) => method === 'web.request')![1].max_bytes, 65536);
});

const asks = () => engine.on('web.request', () => { throw new EngineError(-32003, 'Approval required', { type: 'approval_required', approval_id: 'ap', target: 'POST x' }); });
const refused = () => engine.calls.filter(([method]) => method === 'approvals.reject').map(([, params]) => params.approval_id);
test('leaving a test answers its open question with no, once, also when the question comes after leaving', async () => {
    asks();
    const page = openTest('POST'); press(page, 'Send'); await nap(30);
    assert.match(text(find(page.out, one => one.props.role === 'alert')), /Allow this one call/);
    assert.deepEqual(refused(), []);
    page.unmount(); await nap(20);
    assert.deepEqual(refused(), ['ap']);
    engine.reset(); asks();
    const left = openTest('POST'); press(left, 'Send'); left.unmount(); await nap(30);
    assert.deepEqual(refused(), ['ap']);
});

test('leaving after the yes says no to nothing', async () => {
    asks();
    const page = openTest('POST'); press(page, 'Send'); await nap(30);
    engine.on('web.request', async () => { await nap(20); return { status: 'response', http_status: 200 }; });
    engine.on('approvals.approve', () => ({ approval: { id: 'ap', principal: 'owner', method: 'web.request', target: 'POST x', status: 'approved', created_at: '2026-12-23T00:00:00Z', expires_at: '2026-12-23T00:05:00Z' } }));
    press(page, 'Allow once and send'); await nap(5); page.unmount(); await nap(40);
    assert.deepEqual(refused(), []);
});

const put = (path: string, record: object | string) => engine.files.set(`${HOME.base}/sources/${path}/source.json`, typeof record === 'string' ? record : JSON.stringify({ format: FORMAT, note: '', created: '', ...record }));
const site = (file = '') => ({ name: 'Docs', kind: 'website', website: { start: 'https://acme.com/', include: [], exclude: [], depth: 1, max_pages: 5, pages: [{ url: 'https://acme.com/a', title: 'a', file }] } });
const openSourcesPage = (trail: string[]) => mount(() => SourcesPage({ home: HOME, route: { viewId: 'all', projectId: 'shop', trail, area: 'sources' }, onBack: () => undefined }));
const look = (page: any, name: string) => find(page.out, one => one.type === DiskFolder).props.look({ name, isFolder: true, path: '', length: 0, modified: '' });

test('an API whose record cannot be read is deleted with its key, and the last one leaves no empty list', async () => {
    put('apis/bad', '{');
    engine.settings.set('connection:shop:source-bad', 'x');
    const page = openSourcesPage(['apis']); await nap(60);
    const [remove, ...rest] = look(page, 'bad').menu;
    assert.deepEqual([remove.label, rest], ['Delete', []]);
    remove.onSelect(); await nap(5);
    const dialog = find(page.out, one => one.props.tone === 'danger');
    assert.equal(dialog.props.title, 'Delete bad?');
    dialog.props.actions[1].onClick(); await nap(120);
    assert.deepEqual([[...engine.files.keys()], [...engine.settings.keys()]], [[], []]);
    assert.equal(find(page.out, one => one.type?.name === 'NewApi') !== undefined, true);
    page.unmount();
});

test('the list of websites counts the copies on disk, also those made after it was opened', async () => {
    put('websites/docs', site());
    const page = openSourcesPage(['websites']); await nap(60);
    assert.deepEqual(await look(page, 'docs').inside(), ['0 pages']);
    put('websites/docs', site('a.md'));
    assert.deepEqual(await look(page, 'docs').inside(), ['1 page']);
    page.unmount();
});

test('a website with a wrong address stands in the list as one that cannot be read', async () => {
    put('websites/docs', { ...site(), website: { ...site().website, start: 'acme.com' } });
    const page = openSourcesPage(['websites']); await nap(60);
    assert.match(look(page, 'docs').text, /cannot be read/);
    assert.deepEqual(await look(page, 'docs').inside(), ['Cannot be read']);
    page.unmount();
});
