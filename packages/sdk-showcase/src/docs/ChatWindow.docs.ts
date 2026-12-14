import { createElement as h } from 'react';
import { ChatWindowDemo, type ChatWindowDemoProps } from '../demos/ChatWindowDemo';
import type { ComponentDoc, ControlField, ControlValues } from '../types';
import { CHAT_WINDOW_PROPS } from './ChatWindow.props';

const ANSWER = `This window is **ChatWindow** from \`@cluaiz/ui/chat\`, the component the App's chat renders.

- The header holds the model, Search this chat with its filter menu, the ... menu and close.
- Each answer shows its thinking, tool calls, Markdown text, sources and the speed line.
- The composer is one pill row while it has no left toolbar parts ([+] [field] [voice] [Send]), and eases back to the box radius when a left part shows or the text reaches two lines.

\`\`\`ts
import { ChatWindow } from '@cluaiz/ui/chat';
\`\`\``;
const THINKING = 'The user asks which parts draw a message. List the header, the answer parts and the composer.';

/** Every show* prop of ChatWindow, all on by default. */
const FLAGS = [
    'showHeader', 'showSearch', 'showFilters', 'showSearchHighlight', 'showMenu', 'showPrivateToggle', 'showClose',
    'showAttachments', 'showThinking', 'showTools', 'showSources', 'showTelemetry', 'showTime', 'showReactions', 'showSpeaker', 'showAudioDeck', 'showModelLoad', 'showApprovals', 'showCompaction',
    'showMessageMenu', 'showMessageMenuReactions', 'showChatMenu', 'showSelectionPopover', 'showSelectionBar',
    'showMinimap', 'showScrollToBottom', 'showComposer', 'showAttach', 'showSettings', 'showApproval', 'showEffort', 'showVoice', 'showSend', 'showContext', 'showContextDetails',
] as const;

const fields: ControlField[] = [
    { name: 'modelPlacement', kind: 'select', options: ['header', 'composer', 'none'], default: 'header' },
    { name: 'background', kind: 'color', default: 'var(--bg-primary)' },
    ...FLAGS.map(name => ({ name, kind: 'boolean' as const, default: true })),
    { name: 'searchShortcut', kind: 'boolean', default: true },
    { name: 'customMenus', kind: 'boolean', default: false },
    { name: 'withModels', kind: 'boolean', default: true },
    { name: 'withTools', kind: 'boolean', default: true },
    { name: 'withContext', kind: 'boolean', default: true },
    { name: 'withCallbacks', kind: 'boolean', default: true },
    { name: 'showPaneToggle', kind: 'boolean', default: false },
    { name: 'readOnly', kind: 'boolean', default: false },
    { name: 'isPrivate', kind: 'boolean', default: false },
    { name: 'stagedFile', kind: 'boolean', default: false },
    { name: 'recording', kind: 'boolean', default: false },
    { name: 'editCard', kind: 'boolean', default: false },
    { name: 'replyCard', kind: 'boolean', default: false },
    { name: 'queueCard', kind: 'boolean', default: false },
    { name: 'failedAnswer', kind: 'boolean', default: false },
    { name: 'compactionRow', kind: 'boolean', default: false },
    { name: 'engineOffline', kind: 'boolean', default: false },
    { name: 'userHighlight', kind: 'boolean', default: false },
    { name: 'empty', kind: 'boolean', default: false },
    { name: 'placeholder', kind: 'text', default: 'Ask AI...' },
    { name: 'answer', kind: 'text', default: ANSWER },
    { name: 'thinking', kind: 'text', default: THINKING },
    { name: 'streamSpeed', kind: 'range', min: 1, max: 40, step: 1, default: 6 },
];
const DEFAULTS = Object.fromEntries(fields.map(f => [f.name, f.default])) as unknown as ChatWindowDemoProps;

const props = (v: ControlValues) => ({ ...DEFAULTS, ...v, streamSpeed: Number(v.streamSpeed ?? DEFAULTS.streamSpeed) }) as ChatWindowDemoProps;

const code = (v: ControlValues) => {
    const off = FLAGS.filter(f => v[f] === false).map(f => `\n  ${f}={false}`).join('');
    const extra = [
        v.modelPlacement && v.modelPlacement !== 'header' ? `\n  modelPlacement="${v.modelPlacement}"` : '',
        v.background && v.background !== 'var(--bg-primary)' ? `\n  background="${v.background}"` : '',
        v.searchShortcut === false ? '\n  searchShortcut={false}' : '',
        v.showPaneToggle ? '\n  showPaneToggle paneOpen={paneOpen} paneSide="right" onPaneToggle={togglePane}' : '',
        v.readOnly ? '\n  readOnly' : '',
        v.isPrivate ? '\n  isPrivate' : '',
        v.customMenus ? `\n  menuItems={d => [...d.filter(i => i.id !== 'search'), summarize]}
  messageMenuItems={(d, message, index) => [...d.filter(i => i.id !== 'pin'), summarize]}
  userMessageMenuItems={(d, message, index) => d}
  assistantMessageMenuItems={(d, message, index) => d}
  chatMenuItems={d => [...d.filter(i => i.id !== 'context_diagnostics'), summarize]}
  selectionMenuItems={(d, text, index) => [...d.filter(i => i.id !== 'reply'), summarize]}
  attachMenuItems={d => [...d.filter(i => i.id !== 'upload'), summarize]}   // summarize = { id, label, icon, onSelect, disabled? }` : '',
    ].join('');
    const call = (line: string) => v.withCallbacks === false ? '' : line;
    return `<ChatWindow
  messages={messages}            // { id, role, text, attachments, thinking, toolCalls, sources, telemetry, ... }
  streaming={streaming}${call('\n  onSend={send} onStop={stop}')}
  models={{ currentModel, local: ${v.withModels === false ? '[]' : 'local'}, cloud: ${v.withModels === false ? '[]' : 'cloud'}, onPick }}${v.withModels === false ? '   // no models: the selector is disabled' : ''}${v.withTools === false ? '' : '\n  tools={{ skills, plugins, mcp }}'}${call(`
  onUpload={pickFile} onPrivateChange={setPrivate}
  onApprovalChange={setApproval} onEffortChange={setEffort} onThinkModeChange={setThinkMode} onChatSettingsChange={saveSettings}
  onVoiceStart={record} onVoiceStop={stopRecording}
  onClose={close}
  onMessageAction={(action, message, index) => {}}   // edit, reply, pin, star, delete (copy and select are built in)
  onMessageReact={react} onChatAction={chatAction} onReplySelection={reply}
  onDeleteMessages={deleteMessages} canEditMessage={(m, i) => isLastOfYours(m, i)}`)}${v.withContext === false ? '' : '\n  context={{ used: 431, total: 1048576 }} contextDetails={{ model, breakdown }}'}${extra}${off}
/>`;
};

const doc: ComponentDoc = {
    id: 'chat-window',
    title: 'Chat window',
    group: 'Chat patterns',
    order: 0,
    description: "The App's chat window as one component. The App renders this same ChatWindow. The header has the model (top-left, or in the composer, or hidden), Search this chat with its filter menu (what a message holds, starred, reactions, date), the ... menu and close. Messages show files, thinking, tool calls, Markdown, sources, the speed line, reactions and Read aloud. The composer has the + menu, approval, effort, voice and Send; without left toolbar parts (settings, model, approval, effort) it is one pill row, [+] [field] [voice] [Send], and eases back to the box radius when a left part shows or the text reaches two lines. Under it is the Context line. Every part has a show* prop, all on by default, and the big parts (header, message list, composer, context line) can be replaced by your own node. One rule decides the rest: a part is drawn only when its show prop is not false and its data or callback is given, so leaving data out hides it (no tools list: that + menu section is hidden; no context: no line; no onSend: Send is disabled; no models: the selector is disabled). Every menu (..., message menus per role, chat menu, selection popover, + menu) takes a list or a function of its built-in rows to hide, reorder or add rows.",
    importLine: "import { ChatWindow } from '@cluaiz/ui/chat';",
    props: CHAT_WINDOW_PROPS,
    examples: [{ title: 'Chat window', code: code({}), render: () => h(ChatWindowDemo, DEFAULTS) }],
    controls: {
        fields,
        render: v => h(ChatWindowDemo, props(v)),
        code,
    },
};

export default doc;
