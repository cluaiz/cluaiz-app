import { createElement as h } from 'react';
import { AssistantTurn } from '../demos/ChatDemos';
import type { ComponentDoc, ControlField } from '../types';

const TEXT = 'The model stays loaded between turns, so the second answer starts faster.\n\nThe line below shows tokens per second, total time, time to first token and the token count.';
const fields: ControlField[] = [
    { name: 'text', kind: 'text', default: TEXT },
    { name: 'showTelemetry', kind: 'boolean', default: true },
    { name: 'tps', kind: 'text', default: '42.5' },
    { name: 'elapsed', kind: 'text', default: '3.2' },
    { name: 'ttft', kind: 'text', default: '0.4' },
    { name: 'tokens', kind: 'text', default: '136' },
    { name: 'time', kind: 'text', default: '10:42' },
    { name: 'starred', kind: 'boolean', default: false },
];
const tel = { tps: '42.5', elapsed: '3.2', ttft: '0.4', tokens: '136' };
const box = (node: ReturnType<typeof h>) => h('div', { className: 'w-full max-w-xl' }, node);

const doc: ComponentDoc = {
    id: 'assistant-message',
    title: 'AssistantMessage',
    group: 'Chat patterns',
    order: 2,
    description: "The answer in the App chat: no box, full width. AssistantMessageText holds the text at the chat font size; AssistantMessageFooter is the line under it with MessageTelemetry (TPS, time, TTFT, tokens) and reactions on the left, actions and time on the right. The telemetry shows only after the answer ends.",
    importLine: "import { AssistantMessage, AssistantMessageText, AssistantMessageFooter } from '@cluaiz/ui/chat';",
    props: [
        { name: 'AssistantMessage.children', type: 'ReactNode', description: 'Required. Text, tool cards, WaitingIndicator and the footer, in that order.' },
        { name: 'AssistantMessage.starred / replyTo / selectable / onContextMenu', type: '…', description: 'Same meaning as on UserMessageBubble.' },
        { name: 'AssistantMessageText', type: 'HTMLAttributes<div>', description: 'The text block; extra props (data-speech-root, onMouseUp) pass through.' },
        { name: 'AssistantMessageFooter.telemetry', type: '{ tps; elapsed; ttft; tokens }', description: 'MessageTelemetry values; leave out while streaming.' },
        { name: 'AssistantMessageFooter.reactions / actions / time', type: 'ReactNode', description: 'Reactions, buttons (Read aloud in the App) and the time.' },
    ],
    examples: [
        { title: 'Finished answer', code: '<AssistantMessage>\n  <AssistantMessageText>{markdown}</AssistantMessageText>\n  <AssistantMessageFooter telemetry={{ tps: 42.5, elapsed: "3.2", ttft: "0.4", tokens: 136 }} time="10:42" />\n</AssistantMessage>', render: () => box(h(AssistantTurn, { text: TEXT, telemetry: tel, time: '10:42' })) },
        { title: 'Waiting for the first token', code: '<AssistantMessage>\n  <WaitingIndicator label="Processing prompt" />\n  <AssistantMessageFooter />\n</AssistantMessage>', render: () => box(h(AssistantTurn, { waiting: true, waitingLabel: 'Processing prompt' })) },
    ],
    controls: {
        fields,
        render: v => box(h(AssistantTurn, {
            text: String(v.text), time: String(v.time), starred: Boolean(v.starred),
            telemetry: v.showTelemetry ? { tps: String(v.tps), elapsed: String(v.elapsed), ttft: String(v.ttft), tokens: String(v.tokens) } : undefined,
        })),
        code: v => `<AssistantMessage${v.starred ? ' starred' : ''}>\n  <AssistantMessageText>{markdown}</AssistantMessageText>\n  <AssistantMessageFooter${v.showTelemetry ? ` telemetry={{ tps: ${v.tps}, elapsed: "${v.elapsed}", ttft: "${v.ttft}", tokens: ${v.tokens} }}` : ''} time="${v.time}" />\n</AssistantMessage>`,
    },
};

export default doc;
