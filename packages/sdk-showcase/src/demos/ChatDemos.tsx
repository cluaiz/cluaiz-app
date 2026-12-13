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
export function AssistantTurn({ text, time, starred, telemetry, waiting, waitingLabel }: {
    text?: string; time?: string; starred?: boolean; telemetry?: MessageTelemetryProps;
    waiting?: boolean; waitingLabel?: string;
}) {
    return (
        <AssistantMessage starred={starred}>
            {text && <AssistantMessageText>{paragraphs(text)}</AssistantMessageText>}
            {waiting && !text && <WaitingIndicator label={waitingLabel} />}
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

export { ChatWindowDemo, type ChatWindowDemoProps } from './ChatWindowDemo';
