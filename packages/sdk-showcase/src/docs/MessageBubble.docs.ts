import { createElement as h } from 'react';
import { MessageBubble } from '../../../sdk/src/patterns/chat/MessageBubble';
import type { ComponentDoc } from '../types';

const col = (...children: React.ReactNode[]) => h('div', { className: 'flex flex-col gap-md w-full' }, ...children);

const doc: ComponentDoc = {
    id: 'message-bubble',
    title: 'MessageBubble',
    group: 'Chat patterns',
    description: 'One chat message drawn only from props. User messages are right-aligned cards, assistant messages are full-width text with a footer, system messages are a short centred line. status="error" adds an error mark; streaming with empty content shows typing dots.',
    importLine: "import { MessageBubble } from '@cluaiz/sdk';",
    props: [
        { name: 'role', type: "'user' | 'assistant' | 'system'", description: 'Required. Who wrote it.' },
        { name: 'content', type: 'ReactNode', description: 'Required. Drawn as given; a string keeps its line breaks.' },
        { name: 'status', type: "'streaming' | 'error' | 'done'", default: "'done'", description: 'Message state.' },
        { name: 'timestamp', type: 'ReactNode | Date | number', description: 'A Date or epoch ms is shown as local HH:MM.' },
        { name: 'avatar', type: 'ReactNode', description: 'Picture beside the message.' },
        { name: 'actions', type: 'ReactNode', description: 'Buttons such as copy or retry.' },
        { name: 'streamingLabel', type: 'string', default: "'Waiting for response'", description: 'Text beside the typing dots.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Roles',
            code: [
                '<MessageBubble role="system" content="Model loaded" />',
                '<MessageBubble role="user" content="What is llama.cpp?" timestamp="10:41" />',
                '<MessageBubble role="assistant" content="A C++ library that runs language models." timestamp="10:41" />',
            ].join('\n'),
            render: () => col(
                h(MessageBubble, { key: 1, role: 'system', content: 'Model loaded' }),
                h(MessageBubble, { key: 2, role: 'user', content: 'What is llama.cpp?', timestamp: '10:41' }),
                h(MessageBubble, { key: 3, role: 'assistant', content: 'A C++ library that runs language models.', timestamp: '10:41' })),
        },
        {
            title: 'Streaming and error',
            code: '<MessageBubble role="assistant" content="" status="streaming" />\n<MessageBubble role="assistant" content="The model stopped." status="error" />',
            render: () => col(
                h(MessageBubble, { key: 1, role: 'assistant', content: '', status: 'streaming' }),
                h(MessageBubble, { key: 2, role: 'assistant', content: 'The model stopped.', status: 'error' })),
        },
    ],
};

export default doc;
