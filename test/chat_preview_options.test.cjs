const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');
const { namedIcons } = require('./helpers/animated_icons_stub.cjs');
// chatRequest reads SAMPLING_KEYS through the chat controls store; load the real store and its sampling list.
const controls = load('src/store/chat/useChatControlsStore.ts', {
  zustand: require('zustand'), '../../api/engine/chat/sampling': load('src/api/engine/chat/sampling.ts', {}),
});
const request = load('src/features/chat/utils/chatRequest.ts', { '../../../store/chat/useChatControlsStore': controls });
// The hook reads the open chat's run settings; the real reader gets the real controls store and a chat store with no open chat.
const activeControls = load('src/store/chat/activeChatControls.ts', {
  './useChatStore': { useChatStore: { getState: () => ({ activeSessionId: null }) } },
  './useChatControlsStore': controls,
});

test('explicit preview reads live composer tools/settings and releases its reader on unmount', () => {
  const effects = [], target = { current: null };
  let skills = ['first-tool', 'Think Deep'];
  // The SDK composer handle (ChatWindowComposerHandle.getContent) gives the picked tools
  const input = { current: { getContent: () => ({ text: '', files: [], skills }) } };
  const { useChatPreviewOptions } = load('src/features/chat/hooks/useChatPreviewOptions.ts', {
    react: { useEffect: effect => effects.push(effect) },
    '../utils/chatRequest': request,
    '../../../store/chat/activeChatControls': activeControls,
  });
  useChatPreviewOptions(target, input, 'selected-model', 'off', 512);
  const cleanup = effects.pop()();
  const sent = request.chatComposerOptions('selected-model', 'off', 512, skills);
  assert.deepEqual(target.current(), sent);
  skills = ['another-tool'];
  assert.equal(target.current().tools[0].id, 'another-tool');
  cleanup();
  assert.equal(target.current, null);
});

// The open chat has only its newest message loaded; the saved chat holds two older ones, as a reopened chat does
const LOADED = [{ sender: 'user', text: 'newest loaded message' }];
const SAVED = [{ sender: 'user', text: 'existing conversation' }, { sender: 'assistant', text: 'an older reply' }, ...LOADED];
const settle = () => new Promise(resolve => setImmediate(resolve));

function previewPanel(privateChat = false, readError = null, soundOptions = async () => ({})) {
  const sent = [], reads = [];
  const jsx = (type, props) => ({ type, props });
  const react = {
    useState: value => [value === 'reports' ? 'preview' : value, () => {}],
    useEffect: () => {}, useId: () => 'preview-test', useRef: () => ({ current: null }),
  };
  const lucide = { Activity: 'Activity', Cpu: 'Cpu', Play: 'Play', RefreshCw: 'RefreshCw', X: 'X' };
  const imports = {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'lucide-react': lucide,
    '../icon': namedIcons(lucide),
    '../icon/lucide': namedIcons(lucide),
    '../overlay': { Dialog: 'Dialog', DialogTitle: 'DialogTitle' },
    '../button': { Button: 'Button' },
    '../input': { Input: 'Input' },
    '../display': { Badge: 'Badge' },
    '../navigation': { Tabs: 'Tabs' },
    '../feedback': { useToastWhen: () => {} },
    '../select': { Dropdown: 'Dropdown', FLOATING_MENU_ATTR: 'data-floating' },
  };
  // The App's data hook builds the preview request; the SDK dialog only draws and calls runPreview
  // A small state store, so a value set by the hook is read again on the next call (a re-render)
  const state = [];
  let slot = 0;
  const useState = value => { const at = slot++; if (!(at in state)) state[at] = value; return [state[at], next => { state[at] = next; }]; };
  const store = { historyMessages: async chatId => { reads.push(chatId); if (readError) throw new Error(readError); return SAVED; } };
  const { useChatPanels } = load('src/features/chat/hooks/useChatPanels.ts', {
    react: { useState, useEffect: () => {} },
    '../../../store/chat/useChatStore': { useChatStore: { getState: () => store } },
    '../../../api/client/errors': { errorMessage: reason => reason.message },
    '../utils/chatRequest': request,
    '../utils/modelSound': { soundOptions },
    '../../../store/cloud/useProvidersStore': { chatRequestModel: model => model },
    '../../../store/engine/useEngineStore': { useEngineStore: { getState: () => ({}) } },
    './useAiMemory': { useAiMemory: () => ({}) },
    './useConversationMemory': { useConversationMemory: () => ({}) },
    './useContextDetails': { useContextDetails: () => ({ connection: 'controlled', reportIds: [], runPreview: r => sent.push(r) }) },
  });
  const render = () => { slot = 0; return useChatPanels({ enabled: true, chatId: 'chat-a', privateChat, draftText: '',
    messages: LOADED,
    getRequestOptions: () => request.chatComposerOptions('selected-model', 'off', 512, ['actual-tool']),
  }); };
  const { panels } = render();
  const { ChatContextDiagnosticsDialog } = load('packages/ui/src/chat/ChatContextDiagnosticsDialog.tsx', imports);
  const tree = ChatContextDiagnosticsDialog({ open: true, onClose: () => {}, chatId: 'chat-a', privateChat,
    diagnostics: panels.contextDiagnostics,
  });
  function find(node) {
    if (Array.isArray(node)) return node.map(find).find(Boolean);
    if (!node || typeof node !== 'object') return;
    if (node.props?.['data-testid'] === 'ctx-run-preview-btn') return node;
    return find(node.props?.children);
  }
  return { sent, reads, button: find(tree), rerender: () => render().panels };
}

test('actual Preview button uses saved-chat adaptive policy and current composer settings', () => {
  const { sent, reads, button } = previewPanel();
  assert.ok(button);
  button.props.onClick();
  // The preview reads the saved chat first, so the request is sent a moment later
  return settle().then(() => {
  assert.deepEqual(reads, ['chat-a']);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].history_mode, 'adaptive');
  assert.equal(sent[0].model, 'selected-model');
  assert.equal(sent[0].think_mode, 'off');
  assert.equal(sent[0].reasoning_effort, 512);
  assert.equal(sent[0].tools[0].id, 'actual-tool');
  assert.equal(sent[0].messages[0].content, 'existing conversation');
  // The request carries the whole saved chat, not only the loaded page
  assert.deepEqual([...sent[0].messages.slice(0, 3).map(message => message.content)], SAVED.map(message => message.text));
});
});

test('the preview asks for the model of the composer what a send would do with old sound', async () => {
  const asked = [];
  const { sent, button } = previewPanel(false, null, async (list, model) => { asked.push([list.length, model]); return { withoutSound: {} }; });
  button.props.onClick();
  await settle();
  assert.deepEqual(asked, [[SAVED.length, 'selected-model']]);
  assert.equal(sent.length, 1);
});

test('a failed read of the saved chat shows the error and sends no preview', async () => {
  const { sent, reads, button, rerender } = previewPanel(false, 'disk unavailable');
  button.props.onClick();
  await settle();
  assert.deepEqual(reads, ['chat-a']);
  assert.equal(sent.length, 0);
  assert.equal(rerender().contextDiagnostics.previewError, 'The saved chat could not be read: disk unavailable');
});

test('private chats offer no Preview button and retain the temporary send policy', () => {
  const { sent, button } = previewPanel(true);
  assert.equal(button, undefined);
  assert.equal(sent.length, 0);
  const policy = request.chatHistoryOptions(undefined, true);
  assert.equal(policy.temporary_chat, 'lite');
  assert.equal(policy.history_mode, undefined);
});
