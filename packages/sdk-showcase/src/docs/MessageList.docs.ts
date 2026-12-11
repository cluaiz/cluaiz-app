import { createElement as h } from 'react';
import { MessageList, type ChatMessageItem } from '../../../sdk/src/patterns/chat/MessageList';
import { EmptyState } from '../../../sdk/src/ui/empty-state/EmptyState';
import type { ComponentDoc } from '../types';

const messages: ChatMessageItem[] = Array.from({ length: 8 }, (_, i) => ({
    id: String(i),
    role: i % 2 ? 'assistant' : 'user',
    content: i % 2 ? `Answer number ${(i + 1) / 2}.` : `Question number ${i / 2 + 1}?`,
}));

const doc: ComponentDoc = {
    id: 'message-list',
    title: 'MessageList',
    group: 'Chat patterns',
    description: 'The scrolling column of chat messages. It sticks to the bottom while the reader is there; after scrolling up a "Jump to latest" button shows. The scroll area is role="log" with aria-live="polite".',
    importLine: "import { MessageList, type ChatMessageItem } from '@cluaiz/sdk';",
    props: [
        { name: 'messages', type: 'ChatMessageItem[]', description: 'Required. { id, role, content, status?, timestamp? }; extra fields go to renderMessage.' },
        { name: 'renderMessage', type: '(message, index) => ReactNode', default: 'MessageBubble', description: 'Draw one message.' },
        { name: 'emptyState', type: 'ReactNode', description: 'Shown when messages is empty.' },
        { name: 'autoScroll', type: 'boolean', default: 'true', description: 'Follow new content while at the bottom.' },
        { name: 'aria-label', type: 'string', default: "'Messages'", description: 'Accessible name of the log.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Messages',
            code: [
                'const messages = [',
                "    { id: '0', role: 'user', content: 'Question number 1?' },",
                "    { id: '1', role: 'assistant', content: 'Answer number 1.' },",
                '    // ... 8 messages in all',
                '];',
                '<MessageList messages={messages} />',
            ].join('\n'),
            render: () => h('div', { className: 'h-64 w-full border border-[var(--border-color)] rounded overflow-hidden flex flex-col' }, h(MessageList, { messages })),
        },
        {
            title: 'Empty',
            code: '<MessageList messages={[]} emptyState={<EmptyState title="No messages yet" />} />',
            render: () => h('div', { className: 'h-40 w-full border border-[var(--border-color)] rounded overflow-hidden flex flex-col' },
                h(MessageList, { messages: [], emptyState: h(EmptyState, { title: 'No messages yet' }) })),
        },
    ],
};

export default doc;
