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

function previewPanel(privateChat = false) {
  const sent = [];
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
  const { useChatPanels } = load('src/features/chat/hooks/useChatPanels.ts', {
    react: { useState: value => [value, () => {}] },
    '../utils/chatRequest': request,
    './useAiMemory': { useAiMemory: () => ({}) },
    './useConversationMemory': { useConversationMemory: () => ({}) },
    './useContextDetails': { useContextDetails: () => ({ connection: 'controlled', reportIds: [], runPreview: r => sent.push(r) }) },
  });
  const { panels } = useChatPanels({ enabled: true, chatId: 'chat-a', privateChat, draftText: '',
    messages: [{ sender: 'user', text: 'existing conversation' }],
    getRequestOptions: () => request.chatComposerOptions('selected-model', 'off', 512, ['actual-tool']),
  });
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
  return { sent, button: find(tree) };
}

test('actual Preview button uses saved-chat adaptive policy and current composer settings', () => {
  const { sent, button } = previewPanel();
  assert.ok(button);
  button.props.onClick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].history_mode, 'adaptive');
  assert.equal(sent[0].model, 'selected-model');
  assert.equal(sent[0].think_mode, 'off');
  assert.equal(sent[0].reasoning_effort, 512);
  assert.equal(sent[0].tools[0].id, 'actual-tool');
  assert.equal(sent[0].messages[0].content, 'existing conversation');
});

test('private chats offer no Preview button and retain the temporary send policy', () => {
  const { sent, button } = previewPanel(true);
  assert.equal(button, undefined);
  assert.equal(sent.length, 0);
  const policy = request.chatHistoryOptions(undefined, true);
  assert.equal(policy.temporary_chat, 'lite');
  assert.equal(policy.history_mode, undefined);
});
