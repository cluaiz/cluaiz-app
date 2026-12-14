import { createElement as h } from 'react';
import { ChatWindowDemo, type ChatWindowDemoProps } from '../demos/ChatWindowDemo';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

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
    'showHeader', 'showSearch', 'showFilters', 'showSearchHighlight', 'showMenu', 'showClose',
    'showAttachments', 'showThinking', 'showTools', 'showSources', 'showTelemetry', 'showTime', 'showReactions', 'showSpeaker', 'showAudioDeck', 'showModelLoad', 'showApprovals', 'showCompaction',
    'showMessageMenu', 'showChatMenu', 'showSelectionPopover', 'showSelectionBar',
    'showMinimap', 'showScrollToBottom', 'showComposer', 'showAttach', 'showApproval', 'showEffort', 'showVoice', 'showSend', 'showContext', 'showContextDetails',
] as const;

const fields: ControlField[] = [
    { name: 'modelPlacement', kind: 'select', options: ['header', 'composer', 'none'], default: 'header' },
    { name: 'background', kind: 'color', default: 'var(--bg-primary)' },
    ...FLAGS.map(name => ({ name, kind: 'boolean' as const, default: true })),
    { name: 'searchShortcut', kind: 'boolean', default: true },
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
    ].join('');
    return `<ChatWindow
  messages={messages}            // { id, role, text, attachments, thinking, toolCalls, sources, telemetry, ... }
  streaming={streaming}
  onSend={send} onStop={stop}
  models={{ currentModel, local, cloud, onPick }}
  tools={{ skills, plugins, mcp }} onUpload={pickFile}
  menuItems={[{ id: 'export', label: 'Export', onSelect: exportChat }]}
  onClose={close} onSpeak={readAloud}
  onMessageAction={(action, message, index) => {}}   // edit, reply, pin, star, delete (copy and select are built in)
  onMessageReact={react} onChatAction={chatAction} onReplySelection={reply}
  onDeleteMessages={deleteMessages} canEditMessage={(m, i) => isLastOfYours(m, i)}
  context={{ used: 431, total: 1048576 }}${extra}${off}
/>`;
};

const doc: ComponentDoc = {
    id: 'chat-window',
    title: 'Chat window',
    group: 'Chat patterns',
    order: 0,
    description: "The App's chat window as one component. The App renders this same ChatWindow. The header has the model (top-left, or in the composer, or hidden), Search this chat with its filter menu (what a message holds, starred, reactions, date), the ... menu and close. Messages show files, thinking, tool calls, Markdown, sources, the speed line, reactions and Read aloud. The composer has the + menu, approval, effort, voice and Send; without left toolbar parts (settings, model, approval, effort) it is one pill row, [+] [field] [voice] [Send], and eases back to the box radius when a left part shows or the text reaches two lines. Under it is the Context line. Every part has a show* prop, all on by default, and the big parts (header, message list, composer, context line) can be replaced by your own node.",
    importLine: "import { ChatWindow } from '@cluaiz/ui/chat';",
    props: [
        { name: 'messages', type: 'ChatWindowMessage[]', description: 'id, role, text, time, date, attachments, thinking, toolCalls, sources, telemetry, streaming, starred, reactions, replyTo.' },
        { name: 'onSend / onStop / streaming', type: 'function / boolean', description: 'Send a typed message, stop the answer, and whether one is streaming.' },
        { name: 'modelPlacement', type: "'header' | 'composer' | 'none'", default: "'header'", description: 'Where the model selector sits.' },
        { name: 'models / modelSelector', type: 'ChatWindowModels / ReactNode', description: 'Data for the built-in ChatModelSelector, or your own selector.' },
        { name: 'modelStatus', type: 'ReactNode', description: 'Next to the model in the header, e.g. a loaded-model line or Unload.' },
        { name: 'menuItems', type: 'ChatWindowMenuItem[]', description: 'Rows of the ... menu; Search comes first while showSearch is on.' },
        { name: 'onClose', type: '() => void', description: 'The close button in the header.' },
        { name: 'showMessageMenu / onMessageAction / onMessageReact / canEditMessage', type: 'boolean / function', default: 'true', description: 'Right-click on a message: reactions row (+ opens the emoji picker), Edit (when canEditMessage says so), Reply, Copy, Pin, Star, Select, Delete. Copy and Select are done by the window; every row also calls onMessageAction.' },
        { name: 'showChatMenu / onChatAction / chatMenu', type: 'boolean / function / { isArchived, isPrivateChat, allowArchive }', default: 'true', description: 'Right-click on the list outside a message, when onChatAction is given: AI Memory, Conversation Memory, Context Diagnostics, Archive, Close chat.' },
        { name: 'showSelectionPopover / onReplySelection', type: 'boolean / function', default: 'true', description: 'Selecting text in a message shows Copy and Reply above it.' },
        { name: 'showSelectionBar / selecting / selectedIndices / onDeleteMessages', type: 'boolean / boolean / number[] / function', default: 'true', description: 'Selection mode: a check box per message and the "N Selected" bar with Copy and Delete in place of the composer. Controlled or own state (onSelectingChange, onSelectedIndicesChange).' },
        { name: 'showSearchHighlight', type: 'boolean', default: 'true', description: 'Marks every hit of the search words inside the shown messages (CSS Highlight API; messages render unchanged).' },
        { name: 'showModelLoad / showApprovals / showCompaction', type: 'boolean', default: 'true', description: 'Message parts: modelLoad (ModelLoadCard, "Model loaded in 2.1s · GPU" opening to model, context, placement and load activity), approvals (PermissionApprovalCard per tool call that asked: waiting, Approved, Rejected with reason, expired) and a compaction row (CompactionCard with the summary).' },
        { name: 'messages[].highlights', type: 'string[]', description: 'Saved highlights in a user message: marker strokes, with `@[path]` and `@[path:L3-L9]` file chips inline (ChatUserText).' },
        { name: 'offline', type: '{ loading?, message?, onRetry } | null', description: 'The Engine is offline: "Cluaiz Engine is offline..." with Retry over the field (ChatOfflineNotice); "Connecting to Cluaiz Engine..." with a turning icon while loading.' },
        { name: 'readOnly', type: 'boolean', default: 'false', description: 'The message menu keeps only Copy and Select; no reactions, no Reply, no Delete.' },
        { name: 'searchShortcut', type: 'boolean', default: 'true', description: 'Ctrl+F opens and closes Search this chat while showSearch is on (not inside a Monaco editor).' },
        { name: 'showPaneToggle / paneOpen / paneSide / paneLabel / onPaneToggle', type: "boolean / boolean / 'left' | 'right' / string / function", default: "false / false / 'right' / 'project files'", description: 'A side-pane toggle in the header (the App uses it for the project files pane); the icon mirrors for the right side.' },
        { name: 'tools / onUpload / attachMenu', type: 'object / function / ReactNode', description: 'Skills, plugins and connectors of the + menu, the upload row, or your own menu.' },
        { name: 'approval / effort / voice', type: 'value + onChange / ReactNode', description: 'Controlled or own-state approval mode and effort; your own voice control or the ChatVoiceButton of the App (VoicePill with waveform, time and slide to cancel; voiceActive, voiceLevel, onVoiceStart, onVoiceStop). The demo fakes the recording level.' },
        { name: 'attachments / onRemoveAttachment / onPreviewAttachment / onDropFiles', type: 'StagedAttachment[] / function', description: 'Files waiting to be sent, drawn as the staging deck above the field (file cards, pasted text cards); drop files on the box.' },
        { name: 'editing / replyingTo / queue', type: 'object / object / ChatQueuedPrompt[]', description: 'Edit, Reply and queued prompt cards on top of the composer (ChatComposerTabs), with onCancelEdit, onCancelReply, onSteer, onEditQueued, onRemoveQueued.' },
        { name: 'chatSettings / onChatSettingsChange', type: 'ChatSamplingSettings / function', description: 'The ChatSettingsDialog opened from Chat settings in the + menu or the effort popover; it keeps its own values when not controlled.' },
        { name: 'renderMessage / listTop / showMinimap', type: 'function / ReactNode / boolean', description: 'Draw each message yourself, put a node over the list (the audio player), and the minimap rail with bookmarks.' },
        { name: 'showContextDetails / contextDetails', type: 'boolean / ContextWindowPopoverProps', default: 'true', description: 'The details popup of the context line: token breakdown (messages, system prompt, skills, plugins, MCP, free), the model and compaction. Hover opens it, a click keeps it open.' },
        { name: 'context / contextMeter', type: 'ChatContextMeterProps / ReactNode', description: '"Context: used / total" with live speed while streaming, or your own line.' },
        { name: 'onSpeak / speakingId', type: 'function / string', description: 'Read aloud under an answer.' },
        { name: 'showAudioDeck / audio', type: 'boolean / ChatAudioDeckProps & { messageId }', default: 'true', description: 'The sound bar over the list after Read aloud. Without audio the browser speechSynthesis reads the message; pass audio to drive it from your own TTS, or listTop to draw your own.' },
        { name: 'background', type: 'string', default: 'var(--bg-primary)', description: 'Any CSS background for the window.' },
        { name: 'header / messageList / composer / bottomBar / emptyState / overlay', type: 'ReactNode', description: 'Replace a part with your own node. The App uses the built-in list (renderMessage) and passes its ChatInput, which draws ChatComposer and ChatComposerContent, as composer.' },
        { name: FLAGS.join(', '), type: 'boolean', default: 'true', description: 'Show or hide each part.' },
    ],
    examples: [{ title: 'Chat window', code: code({}), render: () => h(ChatWindowDemo, DEFAULTS) }],
    controls: {
        fields,
        render: v => h(ChatWindowDemo, props(v)),
        code,
    },
};

export default doc;
