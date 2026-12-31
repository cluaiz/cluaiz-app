import { test } from 'node:test';
import assert from 'node:assert/strict';

// Where a chat belongs: the tabs of the Chats list, and the place a click opens. The Engine is a stand-in behind fetch.
const at = { url: 'http://app.test/' }, page = (globalThis as any).window ??= globalThis;
const steps: string[] = [];
const move = (how: string) => (_state: unknown, _title: string, to: string) => { at.url = new URL(to, at.url).href; steps.push(how); };
Object.defineProperty(page, 'location', { configurable: true, get: () => new URL(at.url) });
Object.defineProperty(page, 'history', { configurable: true, value: { state: null, pushState: move('push'), replaceState: move('replace') } });
const kept: Record<string, string> = {};
Object.defineProperty(page, 'localStorage', { configurable: true, value: { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => { kept[key] = value; }, removeItem: (key: string) => { delete kept[key]; } } });
page.addEventListener ??= () => undefined; page.dispatchEvent ??= () => true;
const automations = new Set(['p1/daily', '/hello']);
globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    const call = JSON.parse(init?.body ?? '{}'), of = call.params ?? {};
    const answer = (result: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id: call.id, result }), { headers: { 'content-type': 'application/json' } });
    if (call.method === 'projects.list') return answer({ projects: [{ id: 'p1', name: 'One' }] });
    if (call.method === 'automations.get' && automations.has(`${of.project ?? ''}/${of.name}`)) return answer({ automation: { name: of.name, project: '~', path: 'x', format: 'yaml', enabled: true, hash: 'h' }, format: 'yaml', text: '' });
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: call.id, error: { code: -32000, message: 'not found' } }), { headers: { 'content-type': 'application/json' } });
}) as typeof fetch;

const { chatTabs, filterAndSortSidebarChats, mapSessionsToSidebarChats, originTab } = await import('../src/components/layout/sidebarChatGrouping');
const { originOf, ownOrigins } = await import('../src/features/chat/origins/chatOrigins');
const { workspaceExtensions } = await import('../src/extensions/bundled');
const { openChat, sendToItsPlace } = await import('../src/features/chat/origins/openChat');
const { createSideChat, showSidebar } = await import('../src/features/chat/origins/sideChat');
const { openExtensionWorkspace } = await import('../src/extensions/navigation');
const { leaveEditor, useAgentsSide } = await import('../src/features/automation/chat/agentsChats');
const { useChatStore } = await import('../src/store/chat/useChatStore');
const { syncIndexToStorage } = await import('../src/store/chat/sessionStorageSync');
const { chatStorageManager } = await import('../src/services/storage/ChatStorageManager');
const { EngineChatStorageDriver } = await import('../src/services/storage/EngineChatStorageDriver');
const { chatRecordsApi } = await import('../src/api/engine/chat/chatHistory.api');

/** An app of the App itself that keeps chats beside its page */
const boardChat = createSideChat('/extensions/cluaiz.boards', () => undefined);
const openBoardChat = async (id: string, replace: boolean) => { openExtensionWorkspace({ extensionId: 'cluaiz.boards', viewId: 'main' }, replace); boardChat.show(id); showSidebar(); return true; };
const chat = (id: string, more: object = {}) => ({ id, title: id, tags: [], unread: 0, messages: [], messageCount: 2, createdAt: 1, updatedAt: 1, ...more }) as any;
const chats = [chat('plain'), chat('Automation report'), chat('byStep', { automation: 'daily', engineProjectId: 'p1' }), chat('inAgents', { section: 'agents' }), chat('goneStep', { automation: 'gone', engineProjectId: 'p1' }),
    chat('goneProject', { section: 'agents', engineProjectId: 'p9' }), chat('widget', { widget: 'w1' }), chat('removed', { extensionId: 'acme.removed' }), chat('notes', { extensionId: 'acme.notes' }), chat('strange', { section: 'nowhere' })];
const sessions = Object.fromEntries(chats.map(one => [one.id, one]));
const installed = [{ id: 'acme.notes', name: 'Notes' }], nameOf = (id: string) => originOf(sessions[id], installed)?.name;

test('without its app a chat is a chat like any other', async () => {
    assert.deepEqual(ownOrigins.map(({ name }) => name), ['Automation']);
    assert.equal(nameOf('widget'), undefined);
    useChatStore.setState({ sessions, isHydrated: true } as any);
    at.url = 'http://app.test/';
    await openChat('widget').catch(() => undefined);
    assert.equal(at.url, 'http://app.test/?c=widget');
    // From here on it is there: the tests below check an app of the App itself that keeps chats
    workspaceExtensions.registerBundled({
        manifest: { hub_type: 'extension', id: 'cluaiz.boards', name: 'Boards', version: '0.1.0', host_api: 1, capabilities: [], contributes: { views: [{ id: 'main', title: 'Boards', slot: 'workspace' }] } },
        grants: [], load: async () => ({ views: {} }),
        chats: { owns: chat => Boolean(chat.widget), open: async (one, replace) => openBoardChat(one.id, replace) },
    });
});

test('a chat belongs where its record says; a title, an unknown mark or a removed app gives no place', () => {
    assert.deepEqual(chats.map(one => nameOf(one.id)), [undefined, undefined, 'Automation', 'Automation', 'Automation', 'Automation', 'Boards', undefined, 'Notes', undefined]);
});

test('tabs: Pinned only with pinned chats, then Old, Archive, Project, Automation, the apps by name, labels', () => {
    const items = mapSessionsToSidebarChats(sessions, one => originOf(one, installed));
    const origins = new Map([['cluaiz.boards', 'Boards'], ['acme.notes', 'Notes'], ['automation', 'Automation'], ['acme.empty', 'Empty']]);
    const labels = (list: typeof items, own: string[] = [], inProject = false) => chatTabs(list, origins, own, inProject).map(tab => tab.label);
    assert.deepEqual(labels(items), ['All', 'Old', 'Archive', 'Project', 'Automation', 'Notes', 'Boards']);
    const labelled = items.map(item => item.id === 'plain' ? { ...item, pinned: true, tags: ['Automation:#f00'] } : item);
    assert.deepEqual(labels(labelled, ['Automation:#f00', 'Unused:#0f0']), ['All', 'Pinned', 'Old', 'Archive', 'Project', 'Automation', 'Notes', 'Boards', 'Automation']);
    assert.equal(new Set(chatTabs(labelled, origins, ['Automation:#f00']).map(tab => tab.id)).size, 9, 'a label of the same name is another tab');
    assert.deepEqual(labels(items, [], true), ['All', 'Old', 'Archive'], 'the chats of one project');
    assert.ok(!labels(items.map(item => item.id === 'widget' ? { ...item, archived: true } : item)).includes('Boards'), 'a tab goes with its last chat');
    const always = (list: typeof items, inProject = false) => chatTabs(list, origins, ['Test:#888'], inProject, ['automation', 'cluaiz.boards']).map(tab => tab.label);
    assert.deepEqual(always([]), ['All', 'Old', 'Archive', 'Project', 'Automation', 'Boards'], 'the places of the App itself, also without a chat; an installed app only with chats');
    assert.deepEqual(always([], true), ['All', 'Old', 'Archive']);
    const shown = (tab: string) => filterAndSortSidebarChats(items, '', tab).map(item => item.id).sort();
    assert.deepEqual(shown(originTab('automation')), ['byStep', 'goneProject', 'goneStep', 'inAgents']);
    assert.equal(shown('All').length, chats.length, 'every chat stays under All');
});

test('a chat opens where it belongs, and in the normal window when that place is gone', async () => {
    useChatStore.setState({ sessions, isHydrated: true, streamingSessionId: 'byStep' } as any);
    const opened = async (id: string) => { at.url = 'http://app.test/'; steps.length = 0; await openChat(id).catch(() => undefined); return at.url.slice('http://app.test'.length); };
    assert.equal(await opened('byStep'), '/automation?s=workflows&home=p1&flow=daily&c=byStep');
    assert.equal(steps.filter(how => how === 'push').length, 1, 'one step for Back');
    assert.equal(useAgentsSide.getState().side, 'chat');
    assert.equal(useChatStore.getState().streamingSessionId, 'byStep', 'an answer that is written goes on');
    assert.match(await opened('inAgents'), /^\/automation\?.*c=inAgents$/);
    assert.match(await opened('widget'), /^\/extensions\/cluaiz\.boards\/main\?.*c=widget$/);
    for (const id of ['plain', 'goneStep', 'goneProject', 'removed', 'strange']) assert.equal(await opened(id), `/?c=${id}`, id);
});

test('unsaved changes are asked about first, and a start of the App adds no step for Back', async () => {
    at.url = 'http://app.test/automation?s=workflows&flow=hello';
    leaveEditor.ask = () => false;
    for (const id of ['plain', 'widget', 'byStep']) await openChat(id);
    assert.equal(at.url, 'http://app.test/automation?s=workflows&flow=hello');
    leaveEditor.ask = () => true;
    at.url = 'http://app.test/?c=inAgents'; steps.length = 0;
    sendToItsPlace('inAgents');
    await new Promise(done => setTimeout(done, 20));
    assert.match(at.url, /\/automation\?.*c=inAgents$/);
    assert.ok(!steps.includes('push'));
});

test('a chat that was never opened keeps an unknown length, and a saved 0 beside written lines is not believed', async () => {
    let saved: any;
    const real = chatStorageManager.saveSessionsIndex;
    chatStorageManager.saveSessionsIndex = async index => { saved = index; };
    syncIndexToStorage({ a: chat('a', { messageCount: undefined, section: 'agents' }), b: chat('b', { messageCount: 0 }) }, null);
    chatStorageManager.saveSessionsIndex = real;
    assert.deepEqual(saved.sessions.map((one: any) => [one.messageCount, one.section]), [[undefined, 'agents'], [0, undefined]]);
    const list = chatRecordsApi.list;
    chatRecordsApi.list = async () => ({ sessions: [{ id: 'x', last_seq: 4, app: { messageCount: 0 } }, { id: 'y', last_seq: 0, app: {} }, { id: 'z', last_seq: 4, app: { messageCount: 3 } }] }) as any;
    const read = await new EngineChatStorageDriver().loadSessionsIndex();
    chatRecordsApi.list = list;
    assert.deepEqual(read.sessions.map(one => one.messageCount), [undefined, 0, 3]);
});
