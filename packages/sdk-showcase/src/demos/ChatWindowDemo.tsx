import { useEffect, useRef, useState } from 'react';
import { ChatWindow, PrivateGreeting, type ChatMenuItem, type ChatModelPlacement, type ChatQueuedPrompt, type ChatWindowMessage, type StagedAttachment, type ToolSource } from '@cluaiz/ui/chat';
import { FileText, Trash2 } from '@cluaiz/ui/icon';
import { Sparkles } from '@cluaiz/ui/icon/lucide';

/** The demo's custom row, added to every menu by the customMenus switch. */
const custom = (label: string): ChatMenuItem => ({ id: 'custom', label, icon: Sparkles, onSelect: () => {} });
/** Hides one built-in row and adds the custom row at the end. */
const customize = (hide: string, label: string) => (defaults: ChatMenuItem[]) => [...defaults.filter(d => d.id !== hide), custom(label)];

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
    /** A saved highlight and a file chip in the user message. */
    userHighlight: boolean;
    /** The Engine offline line with Retry in the composer. */
    engineOffline: boolean;
    /** Start the fake voice recording (no microphone). */
    recording: boolean;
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
        stagedFile, editCard, replyCard, queueCard, failedAnswer, compactionRow, userHighlight, engineOffline, recording, searchShortcut, customMenus, accept, withModels, withTools, withContext, withCallbacks, ...flags } = props;
    const on = <T,>(value: T) => withCallbacks ? value : undefined;
    const [paneOpen, setPaneOpen] = useState(false);
    const seed = (): ChatWindowMessage[] => empty ? [] : [
        { id: 'u1', role: 'user', text: userHighlight ? 'What does the chat use to draw a message? See @[src/chat/Message.tsx:L3-L9]' : 'What does the chat use to draw a message?',
            highlights: userHighlight ? ['draw a message'] : undefined, time: now(), date: Date.now(),
            attachments: [{ id: 'f1', name: 'notes.md', kind: 'document', size: 2048, type: 'text/markdown' }], reactions: ['👍', '🔥'] },
        { id: 'a1', role: 'assistant', text: answer, time: now(), date: Date.now(), thinking, thinkingDuration: '1.2',
            toolCalls: [{ id: 'call-0', name: 'web_search', arguments: '{"query":"chat message parts"}', status: 'completed', latencyMs: 380, result: '{"results":2}' }],
            sources: SOURCES, telemetry: { tps: 42.5, elapsed: '3.2', ttft: '0.4', tokens: 136 }, starred: true,
            modelLoad: { status: 'loaded', model: 'qwen3-4b:q4_k_m', loadMs: 2140, steps: [{ kind: 'started', model: 'qwen3-4b:q4_k_m', n_ctx: 8192, n_gpu_layers: 37, vram_planned_gb: 2.6 }, { kind: 'loaded', model: 'qwen3-4b:q4_k_m', vram_taken_gb: 2.48, ms: 2140 }],
                plan: { total_layers: 36, n_gpu_layers: 37, n_ctx: 8192, cache_type: 'f16', offload_kqv: true } },
            approvals: [{ toolName: 'web_search', status: 'approved' }] },
        ...(compactionRow ? [{ id: 'c1', role: 'assistant' as const, text: '', compaction: { status: 'done' as const, replacedMessages: 12, auto: true, summary: 'The user asked which parts draw a message; the answer listed the header, the answer parts and the composer.' } }] : []),
        ...(failedAnswer ? [{ id: 'a2', role: 'assistant' as const, text: 'Request failed: Engine connection failed', time: now(), date: Date.now(), onRetry: () => {} }] : []),
    ];
    const [messages, setMessages] = useState<ChatWindowMessage[]>(seed);
    const [model, setModel] = useState(LOCAL[0].id);
    const [voice, setVoice] = useState(false);
    const [level, setLevel] = useState(0);
    // Fake recording: no microphone, a level that rises and falls like speech
    useEffect(() => {
        if (!voice) { setLevel(0); return; }
        const started = performance.now();
        const id = setInterval(() => { const t = (performance.now() - started) / 1000; setLevel(0.35 + 0.3 * Math.sin(t * 7) * Math.sin(t * 1.3)); }, 60);
        return () => clearInterval(id);
    }, [voice]);
    const timer = useRef<ReturnType<typeof setInterval>>(undefined);
    const streaming = messages.some(m => m.streaming);
    useEffect(() => () => clearInterval(timer.current), []);
    useEffect(() => { setMessages(seed()); }, [empty, failedAnswer, compactionRow, userHighlight]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setVoice(recording); }, [recording]);
    const [staged, setStaged] = useState<StagedAttachment[]>([]);
    useEffect(() => { setStaged(stagedFile ? [{ id: 's1', name: 'report.pdf', size: 184320, type: 'application/pdf' },
        { id: 's2', name: 'snippet', size: 120, type: 'text/plain', isPastedText: true, pastedContent: 'const answer = 42;', lineCount: 1 }] : []); }, [stagedFile]);
    const [queue, setQueue] = useState<ChatQueuedPrompt[]>([]);
    useEffect(() => { setQueue(queueCard ? [{ id: 'q1', text: 'Then list the composer parts.' }] : []); }, [queueCard]);
    const [incognito, setIncognito] = useState(isPrivate);
    useEffect(() => { setIncognito(isPrivate); }, [isPrivate]);

    const send = (text: string) => {
        setStaged([]);
        const id = String(Date.now()), started = performance.now();
        setMessages(list => [...list, { id: `u${id}`, role: 'user', text, time: now(), date: Date.now() },
            { id, role: 'assistant', text: '', time: now(), streaming: true, thinking: '',
                toolCalls: [{ id: `t${id}`, name: 'web_search', arguments: '{"query":"chat message parts"}', status: 'running' }] }]);
        let thought = 0, shown = 0, ttft = 0;
        const step = Math.max(1, streamSpeed);
        clearInterval(timer.current);
        timer.current = setInterval(() => {
            if (thought < thinking.length) thought = Math.min(thinking.length, thought + step);
            else { if (!ttft) ttft = performance.now() - started; shown = Math.min(answer.length, shown + step); }
            const done = shown >= answer.length, seconds = (performance.now() - started) / 1000, tokens = Math.max(1, Math.round(shown / 4));
            setMessages(list => list.map(m => m.id !== id ? m : {
                ...m, thinking: thinking.slice(0, thought), text: answer.slice(0, shown), streaming: !done,
                toolCalls: m.toolCalls?.map(c => shown > 0 ? { ...c, status: 'completed', latencyMs: Math.round(ttft), result: '{"results":2}' } : c),
                sources: done ? SOURCES : undefined,
                telemetry: done ? { tps: (tokens / seconds).toFixed(1), elapsed: seconds.toFixed(1), ttft: (ttft / 1000).toFixed(1), tokens } : undefined,
            }));
            if (done) clearInterval(timer.current);
        }, 30);
    };
    const stop = () => { clearInterval(timer.current); setMessages(list => list.map(m => m.streaming ? { ...m, streaming: false } : m)); };
    const local = LOCAL.find(m => m.id === model), cloud = CLOUD.find(m => m.model === model);
    const name = local?.label ?? cloud?.id ?? model;
    const used = messages.reduce((n, m) => n + Math.round(m.text.length / 4), 0);

    return <div className="w-full h-[640px] rounded-[var(--radius-lg)] border border-[var(--border-color)] overflow-hidden">
        <ChatWindow {...flags} searchShortcut={searchShortcut} paneOpen={paneOpen} onPaneToggle={() => setPaneOpen(o => !o)} background={background} modelPlacement={modelPlacement} placeholder={placeholder} isPrivate={incognito}
            attachments={staged} onRemoveAttachment={id => setStaged(list => list.filter(a => a.id !== id))}
            onDropFiles={files => setStaged(list => [...files.map((f, i) => ({ id: `d${Date.now()}${i}`, name: f.name, size: f.size, type: f.type, file: f })), ...list])}
            editing={editCard ? { messageIndex: 0, text: 'What does the chat use to draw a message?' } : null}
            replyingTo={replyCard ? { messageIndex: 1, text: 'This window is ChatWindow' } : null}
            queue={queue} onRemoveQueued={id => setQueue(list => list.filter(q => q.id !== id))}
            onPrivateChange={on(setIncognito)}
            messages={messages} streaming={streaming} onSend={on(send)} onStop={on(stop)}
            models={{ currentModel: { id: model, fullName: name, shortName: name, isCloud: !local }, local: withModels ? LOCAL : [], cloud: withModels ? CLOUD : [],
                onPick: id => setModel(id), onOpenModelsPage: () => {} }}
            tools={withTools ? TOOLS : undefined} accept={accept || undefined}
            onFiles={on((files: File[]) => setStaged(list => [...files.map((f, i) => ({ id: `p${Date.now()}${i}`, name: f.name, size: f.size, type: f.type, file: f })), ...list]))}
            onApprovalChange={on(() => {})} onEffortChange={on(() => {})} onThinkModeChange={on(() => {})} onChatSettingsChange={on(() => {})}
            messageMenuItems={customMenus ? customize('pin', 'Summarize') : undefined}
            chatMenuItems={customMenus ? customize('context_diagnostics', 'Summarize chat') : undefined}
            selectionMenuItems={customMenus ? customize('reply', 'Summarize') : undefined}
            attachMenuItems={customMenus ? customize('upload', 'Summarize chat') : undefined}
            voiceActive={voice} voiceLevel={level} onVoiceStart={on(() => setVoice(true))} onVoiceStop={() => setVoice(false)}
            menuItems={customMenus ? d => [...d.filter(i => !('id' in i && i.id === 'search')), { id: 'custom', label: 'Summarize chat', icon: Sparkles, onSelect: () => {} }] : [{ separator: true }, { id: 'export', label: 'Export as Markdown', icon: <FileText size={14} />, onSelect: () => {} },
                { id: 'clear', label: 'Clear chat', danger: true, icon: <Trash2 size={14} />, onSelect: () => setMessages([]) }]}
            onClose={on(() => setMessages([]))}
            offline={engineOffline ? { onRetry: () => {} } : null}
            canEditMessage={(m, i) => m.role === 'user' && !messages.slice(i + 1).some(n => n.role === 'user')}
            onMessageAction={on((action: string, _: ChatWindowMessage, i: number) => {
                if (action === 'delete') setMessages(list => list.filter((_, j) => j !== i));
                if (action === 'pin' || action === 'star') setMessages(list => list.map((m, j) => j !== i ? m : action === 'pin' ? { ...m, pinned: !m.pinned } : { ...m, starred: !m.starred }));
            })}
            onMessageReact={on((emoji: string, _: ChatWindowMessage, i: number) => setMessages(list => list.map((m, j) => j !== i ? m : { ...m, reactions: m.reactions?.includes(emoji) ? [] : [emoji] })))}
            onChatAction={on(() => {})} onReplySelection={on(() => {})}
            onDeleteMessages={on((indices: number[]) => setMessages(list => list.filter((_, j) => !indices.includes(j))))}
            emptyState={incognito ? <PrivateGreeting /> : <h2 className="mb-lg text-2xl font-semibold text-[var(--text-primary)]">What can I help with?</h2>}
            context={!withContext ? undefined : { used, total: 1048576, liveStats: streaming ? { tps: '40.1', elapsed: '1.0', ttft: '0.4', tokens: used, isStreaming: true } : undefined }}
            contextDetails={!withContext ? undefined : { model: { label: 'Qwen3 4B', cloud: false }, breakdown: { total_context_limit: 1048576, model_native_context: 1048576,
                total_active_tokens: used, active_percentage: used / 10485.76, messages_tokens: Math.max(0, used - 300), messages_percentage: 0.01,
                system_prompt_tokens: 180, system_prompt_percentage: 0.02, skills_tokens: 60, skills_percentage: 0.01, plugins_tokens: 40, plugins_percentage: 0,
                mcp_tools_tokens: 20, mcp_tools_percentage: 0, free_space_tokens: 1048576 - used, free_space_percentage: 99.9 } }} />
    </div>;
}
