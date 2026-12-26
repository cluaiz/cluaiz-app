import { createElement as h } from 'react';
import { ChatWindowDemo, type ChatWindowDemoProps } from '../demos/ChatWindowDemo';
import type { ComponentDoc, ControlField, ControlValues } from '../types';
import { CHAT_WINDOW_PROPS, ROWS } from './ChatWindow.props';

const ANSWER = `This window is **ChatWindow** from \`@cluaiz/chat\`, the component the App's chat renders.

- The header holds the model, Search this chat with its filter menu, the ... menu and close.
- Each answer shows its thinking, tool calls, Markdown text, sources and the speed line.
- The composer is one pill row while it has no left toolbar parts ([+] [field] [voice] [Send]), and eases back to the box radius when a left part shows or the text reaches two lines.

\`\`\`ts
import { ChatWindow } from '@cluaiz/chat';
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
    { name: 'attachMode', kind: 'select', options: ['menu', 'picker'], default: 'menu' },
    { name: 'accept', kind: 'text', default: '' },
    { name: 'privateToggleWhen', kind: 'select', options: ['new-chat', 'always'], default: 'new-chat' },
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
    { name: 'callPhase', kind: 'select', options: ['none', 'starting', 'ready', 'listening', 'transcribing', 'thinking', 'voicing', 'speaking', 'paused', 'lost', 'blocked', 'ended'], default: 'none' },
    { name: 'callHandsFree', kind: 'boolean', default: true },
    { name: 'callNote', kind: 'boolean', default: false },
    { name: 'agents', kind: 'select', options: ['none', '1', '3', '4', '8', 'finished', 'live'], default: 'none' },
    { name: 'agentOpen', kind: 'boolean', default: false },
    { name: 'waitingCall', kind: 'select', options: ['none', 'sentence', 'arguments'], default: 'none' },
    { name: 'editCard', kind: 'boolean', default: false },
    { name: 'replyCard', kind: 'boolean', default: false },
    { name: 'queueCard', kind: 'boolean', default: false },
    { name: 'failedAnswer', kind: 'boolean', default: false },
    { name: 'compactionRow', kind: 'boolean', default: false },
    { name: 'people', kind: 'boolean', default: false },
    { name: 'engineOffline', kind: 'boolean', default: false },
    { name: 'empty', kind: 'boolean', default: false },
    { name: 'placeholder', kind: 'text', default: 'Ask AI...' },
    { name: 'answer', kind: 'text', default: ANSWER },
    { name: 'thinking', kind: 'text', default: THINKING },
    { name: 'streamSpeed', kind: 'range', min: 1, max: 40, step: 1, default: 6 },
];
const DEFAULTS = Object.fromEntries(fields.map(f => [f.name, f.default])) as unknown as ChatWindowDemoProps;

const props = (v: ControlValues) => ({ ...DEFAULTS, ...v, streamSpeed: Number(v.streamSpeed ?? DEFAULTS.streamSpeed) }) as ChatWindowDemoProps;

/** Use cases, from everything on to the smallest window: each one turns parts off with props or leaves data out. */
const off = (...names: (typeof FLAGS)[number][]) => Object.fromEntries(names.map(n => [n, false]));
const USE_CASES: [title: string, description: string, values: ControlValues][] = [
    ['2. Website chat widget', 'A support widget: + opens the file picker straight away (no menu, no skills, plugins, MCP or thinking mode: the developer fixes those). No model choice, thinking, tools, speed line, minimap, approval or effort.',
        { modelPlacement: 'none', attachMode: 'picker', withTools: false, ...off('showThinking', 'showTools', 'showTelemetry', 'showMinimap', 'showApproval', 'showEffort', 'showSettings', 'showContext', 'showPrivateToggle', 'showApprovals', 'showModelLoad', 'showCompaction') }],
    ['3. Notes or editor side panel', 'An assistant beside a document: no header, model in the composer, no voice, no minimap, no context ring.',
        { modelPlacement: 'composer', ...off('showHeader', 'showMinimap', 'showVoice', 'showContext', 'showAudioDeck', 'showSpeaker') }],
    ['4. Voice typing only', 'A command bar for a video or photo editor: only the composer with voice and Send. No header, no + menu, no settings.',
        { modelPlacement: 'none', empty: true, ...off('showHeader', 'showAttach', 'showSettings', 'showApproval', 'showEffort', 'showContext', 'showMinimap') }],
    ['5. Read-only transcript', 'A saved chat to read or share: no composer, no menus that change messages.',
        { readOnly: true, ...off('showComposer', 'showMessageMenu', 'showChatMenu', 'showSelectionBar', 'showMinimap') }],
    ['6. No data given', 'No models, no tools, no context, no callbacks: the selector and Send are disabled, the + menu sections, close, private, voice and context ring hide on their own.',
        { withModels: false, withTools: false, withContext: false, withCallbacks: false }],
    ['7. Custom menus', 'Every menu is a function of its built-in rows: here one row is hidden and a Summarize row is added in each.',
        { customMenus: true }],
    ['8. Private chat', 'isPrivate: the ghost greeting and private look, on an empty chat.', { isPrivate: true, empty: true }],
    ['9. Image upload only', 'The + button opens the file picker straight away and allows only images (attachMode="picker", accept="image/*"). No menu, no skills.',
        { attachMode: 'picker', accept: 'image/*', withTools: false }],
    ['10. Video upload only', 'Same, for videos only (accept="video/*").', { attachMode: 'picker', accept: 'video/*', withTools: false }],
    ['11. Fixed access, automatic effort', 'The host decides access and effort: no approval picker, no effort button, no settings. The user sees only +, the field, mic and Send.',
        { ...off('showApproval', 'showEffort', 'showSettings') }],
    ['12. No context ring, no speed line', 'The context ring in the tool row and the TPS speed line under answers are off.', { ...off('showContext', 'showTelemetry') }],
    ['13. Voice call with agents', 'A hands-free call: the voice stands on the box, the microphone and End are in it. Click the line for the large form and the icon beside it for style and colours. Four sample agents, each with a face and a name: answer the one that asks, open the list and a profile.',
        { callPhase: 'speaking', agents: '4' }],
];

/** Callbacks the demo passes while withCallbacks is on; every other callback is written as a commented line. */
const DEMO_CALLBACKS = new Set(['onSend', 'onStop', 'onPrivateChange', 'onFiles', 'onApprovalChange', 'onEffortChange', 'onThinkModeChange', 'onChatSettingsChange',
    'onVoiceStart', 'onVoiceStop', 'onClose', 'onMessageAction', 'onMessageReact', 'onChatAction', 'onDeleteMessages', 'canEditMessage',
    'onRemoveAttachment', 'onDropFiles', 'onRemoveQueued', 'onPaneToggle', 'onOpenJob', 'onStopJob', 'onDismissJobs']);
const MENUS = new Set(['menuItems', 'messageMenuItems', 'userMessageMenuItems', 'assistantMessageMenuItems', 'chatMenuItems', 'selectionMenuItems', 'attachMenuItems']);
/** Props written with their value from the controls. */
const LITERAL = ['modelPlacement', 'background', 'placeholder', 'readOnly', 'isPrivate', 'searchShortcut', 'attachMode', 'accept', 'privateToggleWhen', 'showPaneToggle'];
const SAMPLE: Record<string, string> = {
    typing: '{ kind, name? } | null', messages: 'messages', streaming: 'streaming', models: '{ currentModel, local, cloud, onPick }', tools: '{ skills, plugins, mcp }',
    context: '{ used, total }', contextDetails: '{ model, breakdown }', attachments: 'stagedFiles', queue: 'queue', voiceActive: 'recording', voiceLevel: 'level', call: 'call', jobs: 'agents',
    editing: 'editing', replyingTo: 'replyingTo', offline: 'offline', paneOpen: 'paneOpen',
};

/** Every prop of ChatWindow, one per line, with its value in this use case and, on the right, its default and what it does. A prop not used here is a commented line. */
const connectedExample = `import { ChatWindow, useAppChat } from '@cluaiz/chat';
import '@cluaiz/ui/styles.css';

// Pass the App connection and an installed model ID. Use ai.stream permission for sending.
export function Conversation({ sdk, model }) {
    const { props, issue } = useAppChat(sdk, model);
    return <div style={{ height: '100%' }}>
        {issue && <div role="alert">{issue}</div>}
        <ChatWindow {...props} />
    </div>;
}`;

const code = (input: ControlValues) => {
    const v = { ...DEFAULTS, ...input } as unknown as Record<string, unknown>;
    const lines = ROWS.flatMap(([names, , def, description]) => {
        const list = names.split(' / ');
        const defs = (def ?? '-').split(' / ');
        return list.map((name, i) => {
            const d = list.length === defs.length ? defs[i] : (i === 0 ? defs[0] : '-');
            const note = `// default ${d}${i === 0 ? `. ${description.split('. ')[0].replace(/\.$/, '')}` : ''}`;
            let value: string | undefined;
            if ((FLAGS as readonly string[]).includes(name)) value = `{${v[name] !== false}}`;
            else if (LITERAL.includes(name)) value = typeof v[name] === 'string' ? (v[name] ? `"${v[name]}"` : undefined) : `{${Boolean(v[name])}}`;
            else if (name === 'models') value = `{{ currentModel, local: ${v.withModels === false ? '[]' : 'local'}, cloud: ${v.withModels === false ? '[]' : 'cloud'}, onPick }}`;
            else if (name === 'tools') value = v.withTools === false ? undefined : `{${SAMPLE.tools}}`;
            else if (name === 'context' || name === 'contextDetails') value = v.withContext === false ? undefined : `{${SAMPLE[name]}}`;
            else if (MENUS.has(name)) value = v.customMenus ? '{d => [...d.filter(i => i.id !== hidden), summarize]}' : undefined;
            else if (DEMO_CALLBACKS.has(name)) value = v.withCallbacks === false && !['onVoiceStop', 'onRemoveAttachment', 'onDropFiles', 'onRemoveQueued', 'onPaneToggle', 'canEditMessage'].includes(name) ? undefined : `{${name}}`;
            else if (SAMPLE[name]) value = `{${SAMPLE[name]}}`;
            const line = value === undefined ? `  // ${name}={...}` : `  ${name}=${value}`;
            return `${line.padEnd(52)} ${note}`;
        });
    });
    return `${connectedExample}\n\n// Controlled window reference\n<ChatWindow\n${lines.join('\n')}\n/>`;
};

/** A use case's code: only what differs from the defaults, plus the data it gives. A prop left at its default is not written. */
const shortCode = (input: ControlValues) => {
    const v = { ...DEFAULTS, ...input } as unknown as Record<string, unknown>;
    const calls = v.withCallbacks !== false;
    const lines = ['messages={messages}', calls && 'onSend={send}',
        v.modelPlacement !== 'none' && v.withModels !== false && 'models={{ currentModel, local, cloud, onPick }}',
        v.withTools !== false && v.attachMode !== 'picker' && 'tools={{ skills, plugins, mcp }}',
        v.withContext !== false && v.showContext !== false && 'context={{ used, total }}',
        calls && v.showVoice !== false && 'onVoiceStart={record} onVoiceStop={stopRecording}',
        calls && v.attachMode === 'picker' && 'onFiles={addFiles}',
        calls && v.callPhase !== 'none' && 'call={{ phase, handsFree, connectedAt, level, onStart, onEnd, onClose, onPause, onResume, onStopTurn }}',
        v.agents !== 'none' && 'jobs={agents} onOpenJob={openAgent} onStopJob={stopAgent} onDismissJobs={clearAgents}',
        ...LITERAL.filter(n => v[n] !== (DEFAULTS as unknown as Record<string, unknown>)[n]).map(n => typeof v[n] === 'string' ? `${n}="${v[n]}"` : v[n] === true ? n : `${n}={false}`),
        v.customMenus && 'messageMenuItems={d => [...d.filter(i => i.id !== \'pin\'), summarize]}',
        ...FLAGS.filter(f => v[f] === false).map(f => `${f}={false}`),
    ].filter(Boolean);
    return `<ChatWindow\n${lines.map(l => `  ${l}`).join('\n')}\n/>`;
};

const doc: ComponentDoc = {
    id: 'chat-window',
    fill: true,
    title: 'Chat window',
    group: 'Chat patterns',
    order: 0,
    description: "The App's chat window. Every part is a prop. The Code tab lists every prop with its default.",
    importLine: "import { ChatWindow } from '@cluaiz/chat';",
    props: CHAT_WINDOW_PROPS,
    examples: [{ title: '1. Chat with sample data', description: 'Try the controls with a sample response. The code example connects to the App.', code: code({}), render: () => h(ChatWindowDemo, DEFAULTS) }, ...USE_CASES.map(([title, description, v]) => ({
        title, description, code: shortCode(v), render: () => h(ChatWindowDemo, props(v)),
    }))],
    controls: {
        fields,
        render: v => h(ChatWindowDemo, props(v)),
        code,
    },
};

export default doc;
