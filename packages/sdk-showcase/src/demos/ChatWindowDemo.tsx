import { useEffect, useRef, useState } from 'react';
import { ChatWindow, useChatSession, type ChatResponder, type ChatWindowComposerHandle, type ChatCall, type ChatCallPhase, type ChatMenuItem, type ChatModelPlacement, type ChatQueuedPrompt, type ChatWindowMessage, type ToolSource } from '@cluaiz/ui/chat';

import { Sparkles } from '@cluaiz/ui/icon/lucide';

/** Sample models for the picker: two local, two cloud. */
const LOCAL = [{ id: 'qwen3-4b:q4_k_m', label: 'Qwen3 4B' }, { id: 'llama-3.2-3b:q4_k_m', label: 'Llama 3.2 3B' }];
const CLOUD = [
    { model: 'gemini-2.5-flash', id: 'gemini-2.5-flash', provider: 'gemini' },
    { model: 'llama-3.3-70b-versatile', id: 'llama-3.3-70b-versatile', provider: 'groq' },
];
const TOOLS = { skills: [{ id: 'summarize', name: 'Summarize' }, { id: 'translate', name: 'Translate' }], plugins: [{ id: 'calculator', name: 'Calculator' }], mcp: [{ id: 'files', name: 'Files' }] };
const SOURCES: ToolSource[] = [
    { url: 'https://example.com/chat-ui', title: 'Chat UI notes', domain: 'example.com', snippet: 'How the chat draws a message.' },
    { url: 'https://example.org/markdown', title: 'Markdown guide', domain: 'example.org', snippet: 'Headings, lists, code.' },
];

export interface ChatWindowDemoProps {
    answer: string;
    thinking: string;
    /** Characters added per 30 ms while the answer streams. */
    streamSpeed: number;
    modelPlacement: ChatModelPlacement;
    background: string;
    placeholder: string;
    isPrivate: boolean;
    empty: boolean;
    /** A file staged in the composer (the staging deck). */
    stagedFile: boolean;
    /** Edit, Reply and queued prompt cards on top of the composer. */
    editCard: boolean;
    replyCard: boolean;
    queueCard: boolean;
    /** The first answer failed: the error card with Retry. */
    failedAnswer: boolean;
    /** A compaction card row between the messages. */
    compactionRow: boolean;
    /** The Engine offline line with Retry in the composer. */
    engineOffline: boolean;
    /** Start the fake voice recording (no microphone). */
    recording: boolean;
    /** A sample call state: no microphone, no Engine, nothing is said or heard. */
    callPhase: 'none' | ChatCallPhase;
    searchShortcut: boolean;
    /** Every menu hides one built-in row and gets a custom "Summarize" row. */
    customMenus: boolean;
    /** Data switches: leave a list out and its part hides or disables on its own. */
    withModels: boolean;
    withTools: boolean;
    withContext: boolean;
    /** Pass the callbacks (onSend, onVoiceStart, onApprovalChange, ...); off shows what hides without them. */
    withCallbacks: boolean;
    /** + button: the menu or the file picker straight away. */
    attachMode: 'menu' | 'picker';
    /** File types the built-in picker allows ('' = every file). */
    accept: string;
    /** Private toggle on new chats only, or always. */
    privateToggleWhen: 'new-chat' | 'always';
    [flag: `show${string}`]: boolean;
}

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** The SDK ChatWindow with sample data: send a message and the answer streams in with thinking, a tool call and sources. */
export function ChatWindowDemo(props: ChatWindowDemoProps) {
    const { answer, thinking, streamSpeed, modelPlacement, background, placeholder, isPrivate, empty,
        stagedFile, editCard, replyCard, queueCard, failedAnswer, compactionRow, engineOffline, recording, callPhase, searchShortcut, customMenus, accept, withModels, withTools, withContext, withCallbacks, ...flags } = props;
    const on = <T,>(value: T) => withCallbacks ? value : undefined;
    const [paneOpen, setPaneOpen] = useState(false);
    const seed = (): ChatWindowMessage[] => empty ? [] : [
        { id: 'u1', role: 'user', text: 'What does the chat use to draw a message?', time: now(), date: Date.now(),
            attachments: [{ id: 'f1', name: 'notes.md', kind: 'document', size: 2048, type: 'text/markdown' }], reactions: ['👍', '🔥'] },
        { id: 'a1', role: 'assistant', text: answer, time: now(), date: Date.now(), thinking, thinkingDuration: '1.2',
            toolCalls: [{ id: 'call-0', name: 'web_search', arguments: '{"query":"chat message parts"}', status: 'completed', latencyMs: 380, result: '{"results":2}' }],
            sources: SOURCES, telemetry: { tps: 42.5, elapsed: '3.2', ttft: '0.4', tokens: 136 }, bookmarked: true,
            modelLoad: { status: 'loaded', model: 'qwen3-4b:q4_k_m', loadMs: 2140, steps: [{ kind: 'started', model: 'qwen3-4b:q4_k_m', n_ctx: 8192, n_gpu_layers: 37, vram_planned_gb: 2.6 }, { kind: 'loaded', model: 'qwen3-4b:q4_k_m', vram_taken_gb: 2.48, ms: 2140 }],
                plan: { total_layers: 36, n_gpu_layers: 37, n_ctx: 8192, cache_type: 'f16', offload_kqv: true } },
            approvals: [{ toolName: 'web_search', status: 'approved' }] },
        ...(compactionRow ? [{ id: 'c1', role: 'assistant' as const, text: '', compaction: { status: 'done' as const, replacedMessages: 12, auto: true, summary: 'The user asked which parts draw a message; the answer listed the header, the answer parts and the composer.' } }] : []),
        ...(failedAnswer ? [{ id: 'u2', role: 'user' as const, text: 'Try this example again' }, { id: 'a2', role: 'assistant' as const, text: 'Request failed: Engine connection failed', time: now(), date: Date.now(), failed: true }] : []),
    ];
    const [model, setModel] = useState(LOCAL[0].id);
    const [incognito, setIncognito] = useState(isPrivate);
    const [offline, setOffline] = useState(engineOffline);
    const [queue, setQueue] = useState<ChatQueuedPrompt[]>([]);
    const composer = useRef<ChatWindowComposerHandle>(null);
    const [notice, setNotice] = useState('');
    const sample: ChatResponder = (_, update, signal) => new Promise(resolve => {
        const start = performance.now();
        let cursor = 0;
        const finish = () => { clearInterval(timer); signal.removeEventListener('abort', finish); resolve(); };
        const timer = setInterval(() => {
            cursor += Math.max(1, streamSpeed);
            const shown = Math.max(0, cursor - thinking.length);
            const done = shown >= answer.length;
            const elapsed = (performance.now() - start) / 1000;
            const tokens = Math.ceil(answer.slice(0, shown).length / 4);
            update({ thinking: thinking.slice(0, cursor), text: answer.slice(0, shown),
                toolCalls: [{ id: 'sample-search', name: 'web_search', arguments: '{}', status: done ? 'completed' : 'running' }],
                sources: done ? SOURCES : undefined,
                telemetry: done ? { tps: (tokens / elapsed).toFixed(1), elapsed: elapsed.toFixed(1), tokens } : undefined });
            if (done) finish();
        }, 30);
        signal.addEventListener('abort', finish, { once: true });
    });
    const session = useChatSession(sample, seed(), incognito);
    const { messages, reset, edit, reply } = session;
    const streaming = session.props.streaming;
    useEffect(() => { reset(seed()); }, [empty, failedAnswer, compactionRow, answer, thinking]);
    useEffect(() => { setOffline(engineOffline); }, [engineOffline]);
    useEffect(() => { setIncognito(isPrivate); }, [isPrivate]);
    useEffect(() => { edit(editCard ? { messageIndex: 0, text: 'What does the chat use to draw a message?' } : null); }, [editCard]);
    useEffect(() => { reply(replyCard ? { messageIndex: 1, text: 'This window is ChatWindow' } : null); }, [replyCard]);
    useEffect(() => { setQueue(queueCard ? [{ id: 'q1', text: 'Then list the composer parts.' }] : []); }, [queueCard]);
    useEffect(() => {
        if (stagedFile) composer.current?.stageText('const answer = 42;', 'snippet');
    }, [stagedFile]);
    const summarize = () => composer.current?.setText('Summarize this conversation.');
    const customize = (hide: string, label: string) => (defaults: ChatMenuItem[]) => [
        ...defaults.filter(d => d.id !== hide), { id: 'custom', label, icon: Sparkles, onSelect: summarize }];
    const clear = () => { reset(); composer.current?.clear(); setQueue([]); setNotice(''); };
    const [phase, setPhase] = useState<ChatCallPhase | null>(null);
    const [turnAt, setTurnAt] = useState(0);
    const callStart = useRef(0);
    const showPhase = (next: ChatCallPhase | null) => { if (next === 'starting' || !callStart.current) callStart.current = Date.now(); setTurnAt(Date.now()); setPhase(next); };
    useEffect(() => { showPhase(callPhase === 'none' ? null : callPhase); }, [callPhase]);
    const call: ChatCall = { phase, connectedAt: callStart.current, turnAt,
        // A sample wave: a host gives the loudness of its microphone and its player
        level: () => Math.abs(Math.sin(performance.now() / 180) * Math.sin(performance.now() / 70)),
        note: phase === 'blocked' ? { title: 'Calls need a newer Engine', hint: 'The connected Engine offers no voice calls.' } : null,
        onStart: () => { callStart.current = 0; showPhase('ready'); }, onEnd: () => showPhase('ended'), onClose: () => showPhase(null),
        onPause: () => showPhase('paused'), onResume: () => showPhase('ready'), onStopTurn: () => showPhase('ready'),
        onTalk: action => showPhase(action === 'start' ? 'listening' : action === 'send' ? 'transcribing' : 'ready') };
    const local = LOCAL.find(m => m.id === model), cloud = CLOUD.find(m => m.model === model);
    const name = local?.label ?? cloud?.id ?? model;
    const used = messages.reduce((n, m) => n + Math.round(m.text.length / 4), 0);

    return <div className="w-full h-[640px] overflow-hidden flex flex-col">
        {notice && <div role="status">{notice}</div>}
        <div className="flex-1 min-h-0">
        <ChatWindow {...flags} {...(withCallbacks ? session.props : { messages })} composerRef={composer}
            searchShortcut={searchShortcut} paneOpen={paneOpen} onPaneToggle={on(() => setPaneOpen(o => !o))}
            background={background} modelPlacement={modelPlacement} placeholder={placeholder} isPrivate={incognito}
            queue={queue.length ? queue : undefined}
            onRemoveQueued={id => setQueue(list => list.filter(q => q.id !== id))}
            onEditQueued={q => { setQueue([]); composer.current?.setText(q.text); }}
            onSteer={q => { setQueue([]); session.props.onStop?.(); session.props.onSend?.(q.text, { attachments: [], files: [], skills: [] }); }}
            onPrivateChange={on(value => { clear(); setIncognito(value); })}
            onFilesRejected={(_, reason) => setNotice('File refused: ' + reason)}
            models={{ currentModel: { id: model, fullName: name, shortName: name, isCloud: !local }, local: withModels ? LOCAL : [], cloud: withModels ? CLOUD : [],
                onPick: id => { setModel(id); setNotice(''); } }}
            tools={withTools ? TOOLS : undefined} accept={accept || undefined}
            modelInputs={local ? { vision: false, maxFileBytes: 25_000_000 } : { isCloud: true, inputs: ['text', 'pdf', 'image', 'video', 'audio'], maxFileBytes: 25_000_000, docs: 'https://ai.google.dev/gemini-api/docs/models' }}
            messageMenuItems={customMenus ? customize('pin', 'Summarize') : undefined}
            chatMenuItems={customMenus ? customize('close', 'Summarize chat') : session.props.chatMenuItems}
            selectionMenuItems={customMenus ? customize('reply', 'Summarize') : undefined}
            attachMenuItems={customMenus ? customize('upload', 'Summarize chat') : undefined}
            voiceActive={recording} call={on(call)}
            menuItems={customMenus ? rows => [...rows.filter(i => i.id !== 'search'), { id: 'custom', label: 'Summarize chat', icon: Sparkles, onSelect: summarize }] : undefined}
            onClose={on(clear)}
            offline={offline ? { onRetry: () => setOffline(false) } : null}
            context={!withContext ? undefined : { used, total: 1048576, liveStats: streaming ? { tps: '40.1', elapsed: '1.0', ttft: '0.4', tokens: used, isStreaming: true } : undefined }}
            contextDetails={!withContext ? undefined : { model: { label: name, cloud: !local }, breakdown: { total_context_limit: 1048576, model_native_context: 1048576,
                total_active_tokens: used, active_percentage: used / 10485.76, messages_tokens: Math.max(0, used - 300), messages_percentage: 0.01,
                system_prompt_tokens: 180, system_prompt_percentage: 0.02, skills_tokens: 60, skills_percentage: 0.01, plugins_tokens: 40, plugins_percentage: 0,
                mcp_tools_tokens: 20, mcp_tools_percentage: 0, free_space_tokens: 1048576 - used, free_space_percentage: 99.9 } }} />
        </div>
    </div>;
}
