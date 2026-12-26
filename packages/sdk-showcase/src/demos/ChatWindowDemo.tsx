import { useEffect, useRef, useState } from 'react';
import { ChatAgentPictures, ChatAgentProfile, ChatWindow, isJobRunning, useChatSession, type ChatResponder, type ChatWindowComposerHandle, type ChatCall, type ChatCallPhase, type ChatVoiceLook, type ChatJob, type ChatMenuItem, type ChatPendingApproval, type ChatModelPlacement, type ChatQueuedPrompt, type ChatWindowMessage, type ToolCallData, type ToolSource } from '@cluaiz/ui/chat';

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
    /** A chat between a website visitor, the AI and a team in place of the AI chat. */
    people: boolean;
    /** The Engine offline line with Retry in the composer. */
    engineOffline: boolean;
    /** Start the fake voice recording (no microphone). */
    recording: boolean;
    /** A sample call state: no microphone, no Engine, nothing is said or heard. */
    callPhase: 'none' | ChatCallPhase;
    /** The call finds out itself when the user talks; off shows the call with a talk button. */
    callHandsFree: boolean;
    /** A turn that failed: words and a button in place of the voice. */
    callNote: boolean;
    /** Sample agents that work beside the chat: how many, or all of them finished. */
    agents: 'none' | '1' | '3' | '4' | '8' | 'finished' | 'live';
    /** The profile of the first agent is open. */
    agentOpen: boolean;
    /** A call of the chat's own model that waits for a yes: one that a sentence can say, or one that shows its arguments. */
    waitingCall: 'none' | 'sentence' | 'arguments';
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

/** Loudness of a made-up sentence: syllables, with a stop between the words. */
const sampleVoice = (ms: number) => Math.sin(ms / 620) < -0.75 ? 0 : (0.2 + 0.8 * Math.abs(Math.sin(ms / 125))) * (0.65 + 0.35 * Math.sin(ms / 290));
const ago = (seconds: number) => Date.now() - seconds * 1000;
/** Sample agents, one for each state and one with a long name and task. */
const sampleAgents = (kind: ChatWindowDemoProps['agents']): ChatJob[] => {
    const all: ChatJob[] = [
        { id: 'j1', agent: 'Researcher', title: 'Compare three note apps', status: 'working', step: 'Reading example.com', startedAt: ago(74) },
        { id: 'j2', agent: 'Meeting notes summarizer', title: 'Summarize the meeting notes of the last two weeks and list every open question', status: 'working', step: 'Reading week-50.md', startedAt: ago(133) },
        { id: 'j3', agent: 'Translator', title: 'Translate the release notes', status: 'working', step: 'Writing notes-de.md', startedAt: ago(18) },
        { id: 'j4', agent: 'File keeper', title: 'Tidy the downloads folder', status: 'waiting', startedAt: ago(41), approval: { id: 'j4', toolName: 'move_file', parameters: { source: 'Downloads/holiday.zip', destination: 'Downloads/Pictures/holiday.zip', overwrite: true } } },
        { id: 'j5', agent: 'Researcher 2', title: 'Check the links in the user guide', status: 'done', startedAt: ago(200), endedAt: ago(20), made: [{ name: 'links.md' }] },
        { id: 'j6', agent: 'Photo helper', title: 'Convert the photos', status: 'failed', step: 'The disk is full', startedAt: ago(95), endedAt: ago(60) },
        { id: 'j7', agent: 'Trip planner', title: 'Find a train for Friday', status: 'stopped', startedAt: ago(52), endedAt: ago(30) },
        { id: 'j8', agent: 'Writer', title: 'Draft the weekly report', status: 'working', step: 'Thinking', startedAt: ago(6) },
    ];
    if (kind === 'finished') return all.slice(4, 7);
    return kind === 'none' || kind === 'live' ? [] : all.slice(0, Number(kind));
};
const RESULT = `**12 links** were checked, 11 work. The broken one is on the Settings page.

| Page | Link | Answer |
|---|---|---|
| Install | example.com/download | works |
| Settings | example.com/old-page | not found |

It was not changed.`;
const sampleSteps = async (): Promise<ToolCallData[]> => [{ id: 's1', name: 'web_search', arguments: '{"query":"note apps"}', status: 'completed', latencyMs: 640 }, { id: 's2', name: 'web_fetch', arguments: '{"url":"https://example.com/notes"}', status: 'running' }];
const HANDED_OUT = 'My agents are on it. You can go on talking; each one reports here when it is ready.';
const agentTalk = (job: ChatJob): ChatWindowMessage[] => {
    const running = isJobRunning(job.status);
    const step = (id: number, name: string, args: object, status: 'running' | 'completed' | 'failed' = 'completed', latencyMs?: number) =>
        ({ id: `${job.id}-${id}`, name, arguments: JSON.stringify(args), status, latencyMs, result: status === 'completed' ? '{"ok":true}' : undefined });
    return [{ id: `${job.id}-u`, role: 'user', text: job.title }, { id: `${job.id}-a`, role: 'assistant', streaming: running, text: job.status === 'done' ? RESULT : '', toolCalls: [
        step(1, 'web_search', { query: 'note apps with offline mode' }, 'completed', 640), step(2, 'web_fetch', { url: 'https://example.com/notes' }, 'completed', 1200),
        step(3, 'web_fetch', { url: 'https://example.org/pricing' }, 'failed', 3000), step(4, 'write_file', { path: 'research/notes.md' }, 'completed', 20),
        ...(running ? [step(5, 'web_fetch', { url: 'https://example.net/reviews' }, 'running')] : [])] }];
};
const WAITING: Record<ChatWindowDemoProps['waitingCall'], ChatPendingApproval[]> = { none: [], sentence: [{ id: 'w1', toolName: 'web_fetch', parameters: { url: 'https://example.com/notes/pricing' } }],
    arguments: [{ id: 'w2', toolName: 'run_command', parameters: { command: 'npm run build -- --mode production', cwd: 'C:/work/site', timeout_ms: 60000 } }] };

const AI = { kind: 'ai', name: 'Assistant' } as const, ASHA = { kind: 'team', name: 'Asha' } as const, VISITOR = { kind: 'visitor' } as const;
/** Each part of a chat between people once. */
const PEOPLE: ChatWindowMessage[] = [
    { id: 'p1', role: 'assistant', from: VISITOR, text: 'Hello, can I visit the flat this week?', time: '10:02' },
    { id: 'p2', role: 'user', from: AI, text: 'Yes. These days are free:\n\n- **Thursday**, 11:00 to 13:00\n- **Friday**, 16:00 to 18:00\n\nFill in the form and the visit is booked.', time: '10:02', delivery: 'read' },
    { id: 'p3', role: 'assistant', from: VISITOR, text: '', form: { title: 'Book a visit', rows: [{ label: 'Name', value: 'Ravi Kumar' }, { label: 'Day', value: 'Friday, 16:30' }, { label: 'Anything we should know?', value: '' }] }, time: '10:04' },
    { id: 'p4', role: 'assistant', system: true, text: 'Asha joined. The AI is paused.' },
    { id: 'p5', role: 'user', from: ASHA, privateNote: true, text: 'Asked about the same flat last month.', time: '10:05' },
    { id: 'p6', role: 'user', from: ASHA, text: 'Hi Ravi, Friday 16:30 works.', time: '10:06', delivery: 'read' },
    { id: 'p7', role: 'user', from: ASHA, text: 'Please bring an ID card.', time: '10:06', delivery: 'delivered' },
    { id: 'p8', role: 'assistant', from: VISITOR, text: 'Is there parking?', replyTo: { from: 'Asha', text: 'Hi Ravi, Friday 16:30 works.' }, time: '10:07' },
    { id: 'p9', role: 'user', from: ASHA, text: 'Yes, behind the house.', time: '10:08', failed: true, onRetry() {} },
];

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** The SDK ChatWindow with sample data: send a message and the answer streams in with thinking, a tool call and sources. */
export function ChatWindowDemo(props: ChatWindowDemoProps) {
    const { answer, thinking, streamSpeed, modelPlacement, background, placeholder, isPrivate, empty,
        stagedFile, editCard, replyCard, queueCard, failedAnswer, compactionRow, people, engineOffline, recording, callPhase, callHandsFree, callNote, agents, agentOpen, waitingCall, searchShortcut, customMenus, accept, withModels, withTools, withContext, withCallbacks, ...flags } = props;
    const on = <T,>(value: T) => withCallbacks ? value : undefined;
    const [paneOpen, setPaneOpen] = useState(false);
    const seed = (): ChatWindowMessage[] => empty ? [] : people ? PEOPLE : [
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
    useEffect(() => { reset(seed()); }, [empty, failedAnswer, compactionRow, people, answer, thinking]);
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
    // A host keeps the look of the voice
    const [look, setLook] = useState<ChatVoiceLook>();
    const callStart = useRef(0);
    const showPhase = (next: ChatCallPhase | null) => { if (next === 'starting' || !callStart.current) callStart.current = Date.now(); setTurnAt(Date.now()); setPhase(next); };
    useEffect(() => { showPhase(callPhase === 'none' ? null : callPhase); }, [callPhase]);
    const [jobs, setJobs] = useState<ChatJob[]>([]), [openJob, setOpenJob] = useState<string | null>(null), [listed, setListed] = useState(true), [cards, setCards] = useState<ChatPendingApproval[]>([]);
    useEffect(() => { setJobs(sampleAgents(agents)); setListed(true); }, [agents]);
    // Two agents start, one asks, and the other brings its result
    useEffect(() => {
        if (agents !== 'live') return;
        const sample = sampleAgents('4'), [first, , , asks] = sample, start = (job: ChatJob) => setJobs(list => [...list, { ...job, status: 'working', approval: undefined, startedAt: Date.now() }]);
        const steps: [number, () => void][] = [[300, () => start(first)], [900, () => start({ ...asks, step: 'Looking into Downloads' })],
            [3000, () => changeJob(asks.id, { status: 'waiting', step: undefined, approval: asks.approval })], [6000, () => changeJob(first.id, { status: 'done', step: undefined, endedAt: Date.now(), made: [{ name: 'notes.md' }] })]];
        const timers = steps.map(([at, run]) => setTimeout(run, at));
        return () => timers.forEach(clearTimeout);
    }, [agents]);
    useEffect(() => { setCards(WAITING[waitingCall] ?? []); }, [waitingCall]);
    useEffect(() => { setOpenJob(agentOpen ? sampleAgents(agents)[0]?.id ?? null : null); }, [agentOpen, agents]);
    const changeJob = (id: string, change: Partial<ChatJob>) => setJobs(list => list.map(job => job.id === id ? { ...job, ...change } : job));
    const stopJob = (id: string) => changeJob(id, { status: 'stopped', step: undefined, endedAt: Date.now() });
    const decide = (card: ChatPendingApproval, yes: boolean) => {
        changeJob(card.id, { status: 'working', step: yes ? 'Moving holiday.zip' : 'Thinking', approval: undefined });
        setCards(list => list.filter(item => item.id !== card.id));
    };
    // An agent is a row where it was given the work; the row of its result, further down, takes the place of that one
    const agentRows: ChatWindowMessage[] = !jobs.length ? [] : [{ id: 'g0', role: 'assistant', text: HANDED_OUT },
        ...jobs.filter(job => job.status !== 'done' && job.status !== 'failed').map(job => ({ id: `${job.id}-start`, role: 'assistant' as const, text: '', job: { ...job, part: 'start' as const, text: '', onOpen: () => setOpenJob(job.id) } })),
        ...jobs.filter(job => job.status === 'done' || job.status === 'failed').map(job => ({ id: `${job.id}-result`, role: 'assistant' as const, text: '',
            job: { agent: job.agent, title: job.title, status: job.status, text: job.status === 'done' ? RESULT : 'The disk is full. 14 of 60 photos were converted; the rest was not touched.', onOpen: () => setOpenJob(job.id) } }))];
    const shownJob = jobs.find(job => job.id === openJob);
    const call: ChatCall = { phase, connectedAt: callStart.current, turnAt, look, onLookChange: setLook, handsFree: callHandsFree,
        // A sample wave: a host gives the loudness of its microphone and its player
        level: () => phase === 'ready' ? 0 : sampleVoice(performance.now()),
        note: callNote && phase === 'ready' ? { title: 'The voice stopped half way', hint: 'The whole answer is in the chat', failed: true, action: { label: 'Try again', onSelect: () => showPhase('voicing') } }
            : phase === 'blocked' ? { title: 'Calls need a newer Engine', hint: 'The connected Engine offers no voice calls.' } : null,
        onStart: () => { callStart.current = 0; showPhase('ready'); }, onEnd: () => showPhase('ended'), onClose: () => showPhase(null),
        onPause: () => showPhase('paused'), onResume: () => showPhase('ready'), onStopTurn: () => showPhase('ready'),
        onTalk: action => showPhase(action === 'start' ? 'listening' : action === 'send' ? 'transcribing' : 'ready') };
    const local = LOCAL.find(m => m.id === model), cloud = CLOUD.find(m => m.model === model);
    const name = local?.label ?? cloud?.id ?? model;
    const used = messages.reduce((n, m) => n + Math.round(m.text.length / 4), 0);

    return <div className="w-full h-[640px] overflow-hidden flex flex-col">
        {notice && <div role="status">{notice}</div>}
        <ChatAgentPictures id={agents}><div className="flex-1 min-h-0 flex overflow-hidden">
        <ChatWindow typing={people ? { kind: 'visitor' } : undefined} className="flex-1 min-w-0 h-full" {...flags} {...(withCallbacks ? session.props : {})} messages={[...messages, ...agentRows]} composerRef={composer}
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
            jobs={listed ? jobs : []} onOpenJob={on(setOpenJob)} onStopJob={on(stopJob)} onDismissJobs={on(() => setListed(false))} loadJobSteps={withCallbacks ? sampleSteps : undefined}
            pendingApprovals={cards} onDecideApproval={decide}
            menuItems={customMenus ? rows => [...rows.filter(i => i.id !== 'search'), { id: 'custom', label: 'Summarize chat', icon: Sparkles, onSelect: summarize }] : undefined}
            onClose={on(clear)}
            offline={offline ? { onRetry: () => setOffline(false) } : null}
            context={!withContext ? undefined : { used, total: 1048576, liveStats: streaming ? { tps: '40.1', elapsed: '1.0', ttft: '0.4', tokens: used, isStreaming: true } : undefined }}
            contextDetails={!withContext ? undefined : { model: { label: name, cloud: !local }, breakdown: { total_context_limit: 1048576, model_native_context: 1048576,
                total_active_tokens: used, active_percentage: used / 10485.76, messages_tokens: Math.max(0, used - 300), messages_percentage: 0.01,
                system_prompt_tokens: 180, system_prompt_percentage: 0.02, skills_tokens: 60, skills_percentage: 0.01, plugins_tokens: 40, plugins_percentage: 0,
                mcp_tools_tokens: 20, mcp_tools_percentage: 0, free_space_tokens: 1048576 - used, free_space_percentage: 99.9 } }} />
        {shownJob && <ChatAgentProfile job={shownJob} call={call} messages={agentTalk(shownJob)} onClose={() => setOpenJob(null)} onDecideApproval={decide}
            notice={shownJob.status === 'failed' ? shownJob.step : null} onStop={() => stopJob(shownJob.id)}
            onSend={() => changeJob(shownJob.id, { status: 'working', step: 'Thinking', startedAt: Date.now(), endedAt: undefined })} />}
        </div></ChatAgentPictures>
    </div>;
}
