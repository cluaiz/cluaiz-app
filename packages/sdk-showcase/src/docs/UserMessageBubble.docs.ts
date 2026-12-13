import { createElement as h } from 'react';
import { UserTurn } from '../demos/ChatDemos';
import type { ComponentDoc, ControlField } from '../types';

const LONG = Array.from({ length: 14 }, (_, i) => `Line ${i + 1} of a long pasted message.`).join('\n');
const fields: ControlField[] = [
    { name: 'text', kind: 'text', default: 'Explain this file in two lines.' },
    { name: 'time', kind: 'text', default: '10:42' },
    { name: 'starred', kind: 'boolean', default: false },
    { name: 'replyTo', kind: 'text', default: '' },
];
const turn = (text: string, time = '10:42', starred = false, replyTo = '') => h('div', { className: 'w-full max-w-xl' }, h(UserTurn, { text, time, starred, replyTo }));

const doc: ComponentDoc = {
    id: 'user-message-bubble',
    title: 'UserMessageBubble',
    group: 'Chat patterns',
    order: 1,
    description: "The user message in the App chat: a --bg-secondary bubble with a top-right tail, an optional reply quote, the time and reactions. The App puts CollapsibleUserMessage inside, so a long message folds at 170px with a fade and Show more / Show less.",
    importLine: "import { UserMessageBubble, CollapsibleUserMessage } from '@cluaiz/ui/chat';",
    props: [
        { name: 'children', type: 'ReactNode', description: 'Required. The text, usually <CollapsibleUserMessage text renderContent />.' },
        { name: 'time', type: 'ReactNode', description: 'Time at the bottom right, already formatted.' },
        { name: 'starred', type: 'boolean', default: 'false', description: 'Star badge on the top-left corner.' },
        { name: 'replyTo', type: '{ from: string; text: string }', description: 'Quote of the message this one replies to.' },
        { name: 'reactions', type: 'ReactNode', description: 'Emojis over the bottom edge.' },
        { name: 'selectable', type: 'boolean', default: 'false', description: 'Selection mode: grows a little on hover.' },
        { name: 'onContextMenu', type: 'MouseEventHandler', description: 'Right-click menu.' },
        { name: 'CollapsibleUserMessage.text / renderContent', type: 'string / (text, highlights?) => ReactNode', description: 'The message text and how to draw it (the App adds highlights and file chips).' },
    ],
    examples: [
        { title: 'Short', code: '<UserMessageBubble time="10:42">\n  <CollapsibleUserMessage text={text} renderContent={t => t} />\n</UserMessageBubble>', render: () => turn('Explain this file in two lines.') },
        { title: 'Long (folds with Show more)', code: '<UserMessageBubble time="10:42">\n  <CollapsibleUserMessage text={longText} renderContent={t => t} />\n</UserMessageBubble>', render: () => turn(LONG) },
        { title: 'Reply and star', code: '<UserMessageBubble time="10:42" starred replyTo={{ from: "Assistant", text: quote }}>…</UserMessageBubble>', render: () => turn('Why is that faster?', '10:43', true, 'The engine keeps the model in memory between turns.') },
    ],
    controls: {
        fields,
        render: v => turn(String(v.text) || ' ', String(v.time), Boolean(v.starred), String(v.replyTo)),
        code: v => `<UserMessageBubble time="${v.time}"${v.starred ? ' starred' : ''}${v.replyTo ? ` replyTo={{ from: "Assistant", text: "${v.replyTo}" }}` : ''}>\n  <CollapsibleUserMessage text={text} renderContent={t => t} />\n</UserMessageBubble>`,
    },
};

export default doc;
