import { useEffect, useRef, useState } from 'react';
import {
    AssistantMessage, AssistantMessageFooter, AssistantMessageText, ChatApprovalPicker, ChatAttachMenu, ChatComposerContent,
    ChatEffortPopover, ChatModelSelector, ComposerFrame, InlinePromptInput, SourcesList, ThoughtProcessCard,
    ToolCallAccordion, WaitingIndicator,
    type ChatApprovalMode, type InlinePromptInputHandle, type MentionItem, type MessageTelemetryProps, type ToolCallData, type ToolSource,
} from '@cluaiz/ui/chat';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';
import { UserTurn } from './ChatDemos';

/** Sample models for the picker: two local, two cloud. */
const LOCAL = [
    { id: 'qwen3-4b:q4_k_m', label: 'Qwen3 4B' },
    { id: 'llama-3.2-3b:q4_k_m', label: 'Llama 3.2 3B' },
];
const CLOUD = [
    { model: 'gemini-2.5-flash', id: 'gemini-2.5-flash', provider: 'gemini' },
    { model: 'llama-3.3-70b-versatile', id: 'llama-3.3-70b-versatile', provider: 'groq' },
];
const SKILLS = [{ id: 'summarize', name: 'Summarize' }, { id: 'translate', name: 'Translate' }];
const PLUGINS = [{ id: 'calculator', name: 'Calculator' }];
const MCP = [{ id: 'files', name: 'Files' }];
const MENTIONS: MentionItem[] = [...SKILLS.map(s => ({ ...s, kind: 'Skill' })), ...PLUGINS.map(p => ({ ...p, kind: 'Plugin' }))];
const SOURCES: ToolSource[] = [
    { url: 'https://example.com/chat-ui', title: 'Chat UI notes', domain: 'example.com', snippet: 'How the chat draws a message.' },
    { url: 'https://example.org/markdown', title: 'Markdown guide', domain: 'example.org', snippet: 'Headings, lists, code.' },
];

interface Turn {
    id: number; sender: 'user' | 'assistant'; text: string; time: string;
    thinking?: string; tool?: ToolCallData; sources?: ToolSource[]; telemetry?: MessageTelemetryProps; streaming?: boolean;
}

export interface ChatWindowDemoProps {
    /** The answer, in Markdown. */
    answer: string;
    thinking: string;
    /** Characters added per 30 ms while the answer streams. */
    streamSpeed: number;
    showThinking: boolean;
    showToolCall: boolean;
    showSources: boolean;
    showTelemetry: boolean;
    showAttach: boolean;
    showModelSelector: boolean;
    showEffort: boolean;
    showApproval: boolean;
    showSend: boolean;
    isPrivate: boolean;
    placeholder: string;
}

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const markdown = (text: string) => <MarkdownRenderer content={text} />;

/** One answer, as the App's MessageBubble draws it: thinking card, tool call, Markdown text, sources, footer. */
function AnswerTurn({ turn, showTelemetry }: { turn: Turn; showTelemetry: boolean }) {
    return (
        <AssistantMessage>
            {turn.thinking && <ThoughtProcessCard thinking={turn.thinking} isStreaming={turn.streaming && !turn.text} duration={turn.telemetry?.elapsed} />}
            {turn.tool && <ToolCallAccordion toolCall={turn.tool} />}
            {turn.text && <AssistantMessageText>{markdown(turn.text)}</AssistantMessageText>}
            {turn.streaming && !turn.text && !turn.thinking && <WaitingIndicator />}
            {turn.sources && !turn.streaming && <SourcesList sources={turn.sources} />}
            {!turn.streaming && <AssistantMessageFooter telemetry={showTelemetry ? turn.telemetry : undefined} time={turn.time} />}
        </AssistantMessage>
    );
}

/**
 * The App's chat window built from @cluaiz/ui/chat: ComposerFrame with ChatComposerContent and the App's own + menu,
 * model selector, effort popover and approval picker; answers stream in with thinking, a tool call, Markdown and
 * sources. Every part is shown or hidden by a prop.
 */
export function ChatWindowDemo(props: ChatWindowDemoProps) {
    const { answer, thinking, streamSpeed, showThinking, showToolCall, showSources, showTelemetry,
        showAttach, showModelSelector, showEffort, showApproval, showSend, isPrivate, placeholder } = props;
    const [turns, setTurns] = useState<Turn[]>([
        { id: 1, sender: 'user', text: 'What does the chat use to draw a message?', time: now() },
        { id: 2, sender: 'assistant', text: answer, time: now(), thinking: showThinking ? thinking : undefined,
            sources: showSources ? SOURCES : undefined, telemetry: { tps: 42.5, elapsed: '3.2', ttft: '0.4', tokens: 136 } },
    ]);
    const [text, setText] = useState('');
    const [attachOpen, setAttachOpen] = useState(false);
    const [modelOpen, setModelOpen] = useState(false);
    const [effortOpen, setEffortOpen] = useState(false);
    const [model, setModel] = useState(LOCAL[0].id);
    const [effort, setEffort] = useState<string | number>('medium');
    const [approval, setApproval] = useState<ChatApprovalMode>('');
    const [thinkMode, setThinkMode] = useState('auto');
    const [skills, setSkills] = useState<string[]>([]);
    const input = useRef<InlinePromptInputHandle>(null);
    const timer = useRef<ReturnType<typeof setInterval>>(undefined);
    const list = useRef<HTMLDivElement>(null);
    const attachMenuRef = useRef<HTMLDivElement>(null);
    const attachButtonRef = useRef<HTMLButtonElement>(null);
    const effortRef = useRef<HTMLDivElement>(null);
    const streaming = turns.some(t => t.streaming);

    useEffect(() => () => clearInterval(timer.current), []);
    useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [turns]);
    // The + menu and the effort popover close on a click outside, as in the App
    useEffect(() => {
        if (!attachOpen && !effortOpen) return;
        const away = (event: MouseEvent) => {
            const target = event.target as Node;
            if (attachOpen && !attachMenuRef.current?.contains(target) && !attachButtonRef.current?.contains(target)) setAttachOpen(false);
            if (effortOpen && !effortRef.current?.contains(target)) setEffortOpen(false);
        };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [attachOpen, effortOpen]);

    const send = (value: string) => {
        if (!value.trim() || streaming) return;
        const started = performance.now();
        const id = Date.now();
        setTurns(t => [...t, { id, sender: 'user', text: value.trim(), time: now() },
            { id: id + 1, sender: 'assistant', text: '', time: now(), streaming: true,
                thinking: showThinking ? '' : undefined,
                tool: showToolCall ? { id: 'call-1', name: 'web_search', arguments: '{"query":"chat message parts"}', status: 'running' } : undefined }]);
        input.current?.clear();
        setText('');
        let shownThought = 0, shown = 0, ttft = 0;
        const step = Math.max(1, streamSpeed);
        timer.current = setInterval(() => {
            if (showThinking && shownThought < thinking.length) shownThought = Math.min(thinking.length, shownThought + step);
            else { if (!ttft) ttft = performance.now() - started; shown = Math.min(answer.length, shown + step); }
            const done = shown >= answer.length;
            const seconds = (performance.now() - started) / 1000;
            const tokens = Math.max(1, Math.round(shown / 4));
            setTurns(t => t.map(turn => turn.id !== id + 1 ? turn : {
                ...turn,
                thinking: showThinking ? thinking.slice(0, shownThought) : undefined,
                text: answer.slice(0, shown),
                tool: turn.tool && shown > 0 ? { ...turn.tool, status: 'completed', latencyMs: Math.round(ttft), result: '{"results":2}' } : turn.tool,
                streaming: !done,
                sources: done && showSources ? SOURCES : undefined,
                telemetry: done ? { tps: (tokens / seconds).toFixed(1), elapsed: seconds.toFixed(1), ttft: (ttft / 1000).toFixed(1), tokens } : undefined,
            }));
            if (done) clearInterval(timer.current);
        }, 30);
    };
    const stop = () => {
        clearInterval(timer.current);
        setTurns(t => t.map(turn => turn.streaming ? { ...turn, streaming: false } : turn));
    };
    const toggleSkill = (name: string) => {
        input.current?.insertChip({ type: 'skill', name });
        setSkills(s => s.includes(name) ? s.filter(x => x !== name) : [...s, name]);
        setAttachOpen(false);
    };

    const current = LOCAL.find(m => m.id === model);
    const cloud = CLOUD.find(m => m.model === model);
    const currentModel = { id: model, fullName: current?.label ?? cloud?.id ?? model, shortName: current?.label ?? cloud?.id ?? model, isCloud: !current };

    return (
        <div className="@container/chat w-full max-w-2xl flex flex-col h-[620px] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <div ref={list} className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-lg p-md">
                {turns.map(t => t.sender === 'user'
                    ? <UserTurn key={t.id} text={t.text} time={t.time} />
                    : <AnswerTurn key={t.id} turn={t} showTelemetry={showTelemetry} />)}
            </div>
            <div className="group/composer p-xs pb-sm relative">
                <ComposerFrame isPrivate={isPrivate}>
                    <ChatComposerContent
                        input={<InlinePromptInput ref={input} placeholder={placeholder} mentionItems={MENTIONS}
                            onMentionPick={item => toggleSkill(item.name)} onTextChange={setText}
                            onSubmit={value => send(value)} minHeight="22px" maxHeight="160px" />}
                        showAttach={showAttach}
                        attachButtonRef={attachButtonRef}
                        attachOpen={attachOpen}
                        onToggleAttach={() => { setAttachOpen(o => !o); setModelOpen(false); setEffortOpen(false); }}
                        attachMenu={<ChatAttachMenu attachMenuRef={attachMenuRef} onUpload={() => {}} onClose={() => setAttachOpen(false)}
                            onBrowse={() => {}} onOpenSettings={() => {}}
                            backendTools={{ skills: SKILLS, plugins: PLUGINS, mcp: MCP }} selectedSkills={skills} onToggleSkill={toggleSkill}
                            isWebSearchInstalled isDeepResearchInstalled={false} thinkMode={thinkMode}
                            onChangeThinkMode={setThinkMode} />}
                        modelSelector={showModelSelector && <ChatModelSelector isModelOpen={modelOpen}
                            onToggleOpen={() => { setModelOpen(o => !o); setAttachOpen(false); setEffortOpen(false); }}
                            onClose={() => setModelOpen(false)} currentModel={currentModel} local={LOCAL} cloud={CLOUD}
                            onPick={id => { setModel(id); setModelOpen(false); }} onOpenModelsPage={() => {}} />}
                        approval={showApproval && <ChatApprovalPicker value={approval} onChange={setApproval} />}
                        effort={showEffort && <ChatEffortPopover effortRef={effortRef} effort={effort} isOpen={effortOpen}
                            onToggle={() => { setEffortOpen(o => !o); setAttachOpen(false); setModelOpen(false); }}
                            onClose={() => setEffortOpen(false)} onChooseEffort={setEffort} onOpenSettings={() => {}} />}
                        showSend={showSend}
                        streaming={streaming}
                        canSend={Boolean(text.trim())}
                        onSend={() => send(input.current?.getSerializedContent().text ?? text)}
                        onStop={stop}
                    />
                </ComposerFrame>
            </div>
        </div>
    );
}
