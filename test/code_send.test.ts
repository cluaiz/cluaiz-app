// Bundle like chat_waiting_send.test.ts. Only the network boundary is replaced.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { newWindow } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { projectsApi } from '../src/api/engine/projects/projects.api';
import { chatApi } from '../src/api';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { useProjectStore } from '../src/store/workspace/useProjectStore';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { useProfileAccess } from '../src/features/profile/ProfileAccessState';
import { cluaizEngine } from '../src/core/engine';
import { useChatControlsStore } from '../src/store/chat/useChatControlsStore';
import { codeRequest, codeTool } from '../src/features/chat/utils/codeRequest';

const root = 'C:/Example Project';
const prompt = 'Build the generator in @[pdf/]';
async function send(codeRoot: string | undefined, projectId = 'project', privateChat = false, mode = 'ok') {
    newWindow();
    const engine = new FakeVoiceEngine();
    globalThis.fetch = engine.fetch as typeof fetch;
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useEngineStore.setState({ permissions: { chat_models: { text: 'chat' } }, initEngineSettings: async () => {} } as any);
    useProjectStore.setState({ activeProjectId: 'project', projects: {
        project: { id: 'project', rootPath: root, activeFilePath: 'old/sample.txt',
            files: { 'old/sample.txt': { isModified: mode.endsWith('Unsaved') } } }
    }} as any);
    engine.logs.set('a', []);
    const retry = mode.startsWith('retry');
    const edit = mode.startsWith('edit');
    const identity = useProfileAccess.getState().identity;
    const messages = retry || edit ? [
        { id: 'q', sender: 'user', text: prompt },
        { id: 'r', sender: 'assistant', text: (mode === 'retryPartial' ? 'Checking files. ' : '') + 'Request failed: offline' },
    ] : [];
    useChatControlsStore.setState({ byChat: { a: { approvalMode: 'strict', systemPrompt: 'Respect the folder.' } } });
    useChatStore.setState({ activeSessionId: 'a', streamingSessionId: null, sessions: {
        a: { id: 'a', title: 'Example', engineProjectId: projectId, isIncognito: privateChat, messages, hasOlderMessages: false }
    }} as any);
    const sent: any[] = [];
    const original = chatApi.streamCompletion;
    const get = projectsApi.get;
    const epoch = useProfileAccess.getState().credentialEpoch;
    let reads = 0;
    projectsApi.get = async id => {
        reads++;
        if (mode === 'reconnect' && reads === 1) throw new TypeError('offline');
        if (mode === 'accountChange') useProfileAccess.setState({ credentialEpoch: epoch + 1 });
        if (mode === 'newChat') useChatStore.setState({ activeSessionId: null });
        if (mode.endsWith('Viewer')) useProfileAccess.setState({ identity: {
            working_org: 'org', orgs: [{ id: 'org', role: 'viewer' }],
        } } as any);
        if (mode === 'stop') {
            void cluaizEngine.stop();
            await new Promise(resolve => setTimeout(resolve, 10));
        }
        if (mode === 'switch') useProjectStore.setState({ activeProjectId: 'other' });
        if (mode === 'archive') useChatStore.getState().updateSession('a', row => ({ ...row, archived: true }));
        if (mode === 'retrySwitch') useChatStore.setState({ activeSessionId: null });
        if (mode === 'missing' || mode.endsWith('Missing')) throw new Error('Project removed');
        if (mode === 'moved') useChatStore.getState().updateSession('a', row => ({ ...row, engineProjectId: 'other' }));
        return { id, work_dir: mode === 'relinked' ? 'D:/other' : root } as any;
    };
    chatApi.streamCompletion = (async (data: any, hooks: any) => {
        sent.push(data);
        hooks.onDone();
    }) as any;
    const noop = () => {};
    const view = (runtime as any).mount(() => useChatSend({
        codeRoot, inputValue: prompt, setInputValue: noop, setReplyingTo: noop,
        replyingTo: null, messages: [], isIncognito: privateChat,
        telemetry: { startStreaming: noop, endStreaming: () => ({ tokens: 0 }), syncSessionTokens: noop } as any,
    }));
    try {
        if (edit) await view.out.handleSendMessage('Edited', {}, undefined, {
            rows: messages, apply: () => useChatStore.getState().deleteMessages('a', [0, 1]),
        });
        else if (mode === 'retryTwice') await Promise.all([view.out.handleRetryMessage(1), view.out.handleRetryMessage(1)]);
        else if (retry) await view.out.handleRetryMessage(1);
        else await view.out.handleSendMessage(prompt, { system_prompt: 'Keep replies short.', approval_mode: 'strict', tools: [{ id: 'other' }] });
        return sent;
    } finally {
        useProfileAccess.setState({ identity, credentialEpoch: epoch });
        projectsApi.get = get;
        chatApi.streamCompletion = original;
        view.unmount();
    }
}

test('Code sends the folder, project, selected tools and approval without persisting a tool binding', async () => {
    const sent = await send(root);
    assert.equal(sent.length, 1);
    const [request] = sent;
    assert.equal(request.project_id, 'project');
    assert.equal(request.approval_mode, 'strict');
    assert.deepEqual(request.tools, [{ id: 'other' }, { id: 'code-interpreter', name: 'code-interpreter' }]);
    assert.match(request.messages[0].content, /^Keep replies short[.]/);
    assert.match(request.messages[0].content, /old\/sample.txt/);
    assert.equal(request.messages.at(-1).content, prompt);
});
test('ordinary project chat has no editor prompt or added tools', async () => {
    const [request] = await send(undefined);
    assert.deepEqual(request.tools, [{ id: 'other' }]);
    assert.equal(request.messages[0].content, 'Keep replies short.');
});
test('wrong project, stale folder and private session send nothing', async () => {
    assert.deepEqual(await send(root, 'other'), []);
    assert.deepEqual(await send(root + '/nested'), []);
    assert.deepEqual(await send(root, 'project', true), []);
});
test('tool selection is idempotent and file names stay quoted', () => {
    for (const tool of ['code-interpreter', { id: 'code-interpreter' }, { name: 'code-interpreter' }]) {
        const tools = Object.freeze([tool]);
        const result = codeRequest('a"\nb', { tools: [...tools] });
        assert.deepEqual(result.tools, tools);
        assert.ok(result.system_prompt.endsWith(JSON.stringify('a"\nb')));
    }
    assert.equal(codeRequest(null).tools.length, 1);
});

for (const mode of ['missing', 'moved', 'relinked']) test('no dispatch when project is ' + mode, async () => {
    assert.deepEqual(await send(root, 'project', false, mode), []);
    assert.match(useChatStore.getState().sessions.a.messages.at(-1)?.text ?? '', /Project removed|project changed/);
});

for (const mode of ['retry', 'retryPartial']) test(mode + ' keeps strict approval and the chat instructions', async () => {
    const sent = await send(root, 'project', false, mode);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].approval_mode, 'strict');
    assert.match(sent[0].messages[0].content, /^Respect the folder[.]/);
    assert.equal(sent[0].project_id, 'project');
    assert.equal(sent[0].tools.filter((t: any) => t.id === 'code-interpreter').length, 1);
    if (mode === 'retry') assert.equal(sent[0].messages.at(-1).content, prompt);
    else assert.match(sent[0].messages.at(-1).content, /Checking files/);
});
for (const mode of ['retryMissing', 'retrySwitch', 'retryStale']) test(mode + ' leaves failed conversation intact', async () => {
    assert.deepEqual(await send(mode === 'retryStale' ? root + '/other' : root, 'project', false, mode), []);
    assert.deepEqual(useChatStore.getState().sessions.a.messages.map(m => m.id), ['q', 'r']);
});
for (const mode of ['switch', 'archive', 'stop']) test(mode + ' while checking the project prevents dispatch', async () => {
    assert.deepEqual(await send(root, 'project', false, mode), []);
    assert.equal(useChatStore.getState().streamingSessionId, null);
});
test('Code without a folder cannot fall back to regular chat', async () => {
    assert.deepEqual(await send(''), []);
});

for (const mode of ['editMissing', 'editViewer', 'retryViewer']) test(mode + ' preserves both messages', async () => {
    assert.deepEqual(await send(root, 'project', false, mode), []);
    assert.deepEqual(useChatStore.getState().sessions.a.messages.map(m => m.id), ['q', 'r']);
});
test('an authorized edit sends only the replacement', async () => {
    const sent = await send(root, 'project', false, 'edit');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].messages.at(-1).content, 'Edited');
    assert.ok(!sent[0].messages.some((m: any) => m.content === prompt));
});

test('two simultaneous retries replace a turn once', async () => {
    const sent = await send(root, 'project', false, 'retryTwice');
    assert.equal(sent.length, 1);
    assert.equal(useChatStore.getState().sessions.a.messages.filter(m => m.text === prompt).length, 1);
});

test('a lost project read retries before sending exactly once', async () => {
    const sent = await send(root, 'project', false, 'reconnect');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].project_id, 'project');
});
for (const mode of ['accountChange', 'newChat']) test(mode + ' during validation stops the pending Code request', async () => {
    assert.deepEqual(await send(root, 'project', false, mode), []);
});

for (const mode of ['sendUnsaved','editUnsaved','retryUnsaved']) test(mode + ' does not send stale disk content', async () => {
    assert.deepEqual(await send(root, 'project', false, mode), []);
    if (mode !== 'sendUnsaved') assert.deepEqual(useChatStore.getState().sessions.a.messages.map(m => m.id), ['q','r']);
});

test('the installed tool decides what the Code chat may promise', () => {
    const on = (id: string) => ({ id, enabled: true });
    assert.equal(codeTool([on('code-interpreter'), on('project-code')]), 'project-code');
    assert.equal(codeTool([on('code-interpreter'), { id: 'project-code', enabled: false }]), 'code-interpreter');
    assert.equal(codeTool([on('visuals')]), 'none');
    const none = codeRequest('a.ts', { tools: [{ id: 'other' }] } as any, 'none');
    assert.deepEqual(none.tools, [{ id: 'other' }]);
    assert.match(none.system_prompt, /Never say that a file was created/);
});
