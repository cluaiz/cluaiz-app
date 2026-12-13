import { createElement as h } from 'react';
import { ChatWindowDemo } from '../demos/ChatDemos';
import type { ComponentDoc, ControlField } from '../types';

const ANSWER = 'Each message is a piece from @cluaiz/ui/chat.\n\nYour text sits in UserMessageBubble with CollapsibleUserMessage inside. This answer is AssistantMessage, and the speed line under it is MessageTelemetry in AssistantMessageFooter.';
const STAGES = ['Waiting for response', 'Waiting for engine', 'Loading model', 'Reading attachment', 'Processing prompt', 'Generating answer'];

const fields: ControlField[] = [
    { name: 'answer', kind: 'text', default: ANSWER },
    { name: 'waitingLabel', kind: 'select', options: STAGES, default: STAGES[0] },
    { name: 'waitMs', kind: 'range', min: 300, max: 6000, step: 100, unit: 'ms', default: 1500 },
    { name: 'showTimer', kind: 'boolean', default: false },
    { name: 'showTelemetry', kind: 'boolean', default: true },
    { name: 'isPrivate', kind: 'boolean', default: false },
    { name: 'placeholder', kind: 'text', default: 'Ask AI...' },
];

const CODE = `import {
  AssistantMessage, AssistantMessageFooter, AssistantMessageText, CollapsibleUserMessage,
  ComposerAttachButton, ComposerFrame, ComposerSendButton, ComposerToolbar,
  InlinePromptInput, UserMessageBubble, WaitingIndicator,
} from '@cluaiz/ui/chat';

{messages.map(m => m.sender === 'user' ? (
  <UserMessageBubble key={m.id} time={m.time}>
    <CollapsibleUserMessage text={m.text} renderContent={t => t} />
  </UserMessageBubble>
) : (
  <AssistantMessage key={m.id}>
    <AssistantMessageText>{m.text}</AssistantMessageText>
    <AssistantMessageFooter telemetry={m.telemetry} time={m.time} />
  </AssistantMessage>
))}
{waiting && <AssistantMessage><WaitingIndicator label={stage} /></AssistantMessage>}

<ComposerFrame isPrivate={isPrivate}>
  <InlinePromptInput ref={input} onTextChange={setText} onSubmit={send} />
  <ComposerToolbar
    left={<ComposerAttachButton open={menuOpen} onClick={toggleMenu} />}
    right={<ComposerSendButton streaming={waiting} canSend={!!text.trim()} onSend={sendNow} onStop={stop} />}
  />
</ComposerFrame>`;

const doc: ComponentDoc = {
    id: 'chat-window',
    title: 'Chat window',
    group: 'Chat patterns',
    order: 0,
    description: "A working chat made only from @cluaiz/ui/chat, the same pieces the App chat renders. Type and press Enter or Send: your message appears, the waiting row shows until the answer arrives, and the answer carries its speed line. Stop ends the wait. The App draws the answer with MarkdownRenderer; this demo uses plain paragraphs.",
    importLine: "import { UserMessageBubble, AssistantMessage, ComposerFrame, InlinePromptInput } from '@cluaiz/ui/chat';",
    props: [
        { name: 'UserMessageBubble', type: 'component', description: 'The user bubble: tail, reply quote, time, reactions.' },
        { name: 'CollapsibleUserMessage', type: 'component', description: 'The text inside the bubble; long text folds with Show more.' },
        { name: 'AssistantMessage / AssistantMessageText / AssistantMessageFooter', type: 'components', description: 'The answer, its text and the footer with MessageTelemetry and time.' },
        { name: 'WaitingIndicator', type: 'component', description: 'Shown inside AssistantMessage until the first token.' },
        { name: 'ComposerFrame / InlinePromptInput / ComposerToolbar', type: 'components', description: 'The input box, the prompt field and the row of buttons.' },
    ],
    examples: [
        { title: 'Chat', code: CODE, render: () => h(ChatWindowDemo, { answer: ANSWER, waitingLabel: STAGES[0], waitMs: 1500, showTimer: false, showTelemetry: true, isPrivate: false, placeholder: 'Ask AI...' }) },
    ],
    controls: {
        fields,
        render: v => h(ChatWindowDemo, {
            answer: String(v.answer), waitingLabel: String(v.waitingLabel), waitMs: Number(v.waitMs),
            showTimer: Boolean(v.showTimer), showTelemetry: Boolean(v.showTelemetry), isPrivate: Boolean(v.isPrivate), placeholder: String(v.placeholder),
        }),
        code: () => CODE,
    },
};

export default doc;
