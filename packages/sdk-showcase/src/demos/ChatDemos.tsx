import { useEffect, useRef, useState } from 'react';
import {
    AssistantMessage, AssistantMessageFooter, AssistantMessageText, CollapsibleUserMessage, ComposerAttachButton,
    ComposerFrame, ComposerSendButton, ComposerToolbar, InlinePromptInput, UserMessageBubble, WaitingIndicator,
    type InlinePromptInputHandle, type MessageTelemetryProps,
} from '@cluaiz/ui/chat';

/** The answer text as paragraphs. The App draws Markdown here (MarkdownRenderer); plain paragraphs keep the demo light. */
export const paragraphs = (text: string) => text.split(/\n{2,}/).map((p, i) => <p key={i} className="my-xs whitespace-pre-wrap">{p}</p>);
const plain = (text: string) => <span className="whitespace-pre-wrap">{text}</span>;

/** One user message, as the App draws it: the bubble with the collapsible text inside. */
export function UserTurn({ text, time, starred, replyTo }: { text: string; time?: string; starred?: boolean; replyTo?: string }) {
    return (
        <div className="flex w-full justify-end">
            <div className="flex flex-col items-end max-w-[85%] min-w-0">
                <UserMessageBubble time={time} starred={starred} replyTo={replyTo ? { from: 'Assistant', text: replyTo } : undefined}>
                    <CollapsibleUserMessage text={text} renderContent={plain} />
                </UserMessageBubble>
            </div>
        </div>
    );
}

/** One answer, as the App draws it: text (or the waiting row) and the footer with MessageTelemetry inside. */
export function AssistantTurn({ text, time, starred, telemetry, waiting, waitingLabel, showTimer }: {
    text?: string; time?: string; starred?: boolean; telemetry?: MessageTelemetryProps;
    waiting?: boolean; waitingLabel?: string; showTimer?: boolean;
}) {
    return (
        <AssistantMessage starred={starred}>
            {text && <AssistantMessageText>{paragraphs(text)}</AssistantMessageText>}
            {waiting && !text && <WaitingIndicator label={waitingLabel} showTimer={showTimer} />}
            <AssistantMessageFooter telemetry={telemetry} time={time} />
        </AssistantMessage>
    );
}

export interface ComposerDemoProps {
    placeholder?: string;
    isPrivate?: boolean;
    draggingOver?: boolean;
    voiceActive?: boolean;
    streaming?: boolean;
    onSend?: (text: string) => void;
    onStop?: () => void;
}

/** The App's input box: ComposerFrame, the real prompt field and the toolbar. Typing, Enter and Send all work. */
export function ComposerDemo({ placeholder = 'Ask AI...', isPrivate, draggingOver, voiceActive, streaming = false, onSend, onStop }: ComposerDemoProps) {
    const input = useRef<InlinePromptInputHandle>(null);
    const [text, setText] = useState('');
    const [attachOpen, setAttachOpen] = useState(false);
    const [sent, setSent] = useState<string | null>(null);
    const send = (value: string) => {
        if (!value.trim() || streaming) return;
        if (onSend) onSend(value.trim()); else setSent(value.trim());
        input.current?.clear();
        setText('');
    };
    return (
        <div className="@container/chat w-full flex flex-col gap-sm">
            <ComposerFrame isPrivate={isPrivate} draggingOver={draggingOver} voiceActive={voiceActive} voiceFrequency={voiceActive ? 0.6 : 0}>
                <InlinePromptInput ref={input} placeholder={placeholder} onTextChange={setText}
                    onSubmit={value => send(value)} minHeight="22px" maxHeight="160px" />
                <ComposerToolbar
                    left={<ComposerAttachButton open={attachOpen} onClick={() => setAttachOpen(o => !o)} />}
                    right={<ComposerSendButton streaming={streaming} canSend={Boolean(text.trim())}
                        onSend={() => send(input.current?.getSerializedContent().text ?? text)} onStop={onStop} />}
                />
            </ComposerFrame>
            {!onSend && sent !== null && <p className="text-xs text-[var(--text-muted)]">Sent: {sent}</p>}
        </div>
    );
}

interface Turn { id: number; sender: 'user' | 'assistant'; text: string; telemetry?: MessageTelemetryProps; time: string }

export interface ChatWindowDemoProps {
    answer: string;
    waitingLabel: string;
    waitMs: number;
    showTimer: boolean;
    showTelemetry: boolean;
    isPrivate: boolean;
    placeholder: string;
}

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** A whole chat built from the @cluaiz/ui/chat pieces: send a message, see the waiting row, then the answer. */
export function ChatWindowDemo({ answer, waitingLabel, waitMs, showTimer, showTelemetry, isPrivate, placeholder }: ChatWindowDemoProps) {
    const [turns, setTurns] = useState<Turn[]>([
        { id: 1, sender: 'user', text: 'What does the chat use to draw a message?', time: now() },
        { id: 2, sender: 'assistant', text: answer, time: now(), telemetry: { tps: 42.5, elapsed: '3.2', ttft: '0.4', tokens: 136 } },
    ]);
    const [waiting, setWaiting] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [turns, waiting]);

    const send = (text: string) => {
        setTurns(t => [...t, { id: Date.now(), sender: 'user', text, time: now() }]);
        setWaiting(true);
        timer.current = setTimeout(() => {
            const tokens = answer.split(/\s+/).length;
            const seconds = Math.max(waitMs / 1000, 0.1);
            setTurns(t => [...t, { id: Date.now(), sender: 'assistant', text: answer, time: now(),
                telemetry: { tps: (tokens / seconds).toFixed(1), elapsed: seconds.toFixed(1), ttft: (seconds * 0.4).toFixed(1), tokens } }]);
            setWaiting(false);
        }, waitMs);
    };
    const stop = () => { clearTimeout(timer.current); setWaiting(false); };

    return (
        <div className="@container/chat w-full max-w-2xl flex flex-col h-[520px] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <div ref={list} className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-lg p-md">
                {turns.map(t => t.sender === 'user'
                    ? <UserTurn key={t.id} text={t.text} time={t.time} />
                    : <AssistantTurn key={t.id} text={t.text} time={t.time} telemetry={showTelemetry ? t.telemetry : undefined} />)}
                {waiting && <AssistantTurn waiting waitingLabel={waitingLabel} showTimer={showTimer} />}
            </div>
            <div className="p-sm">
                <ComposerDemo placeholder={placeholder} isPrivate={isPrivate} streaming={waiting} onSend={send} onStop={stop} />
            </div>
        </div>
    );
}
