import { createElement as h, useState } from 'react';
import { ChatWindow } from '../../../sdk/src/patterns/chat/ChatWindow';
import type { ChatMessageItem } from '../../../sdk/src/patterns/chat/MessageList';
import type { ComponentDoc } from '../types';

function Demo() {
    const [messages, setMessages] = useState<ChatMessageItem[]>([
        { id: '1', role: 'user', content: 'Hello' },
        { id: '2', role: 'assistant', content: 'Hi. How can I help?' },
    ]);
    const [value, setValue] = useState('');
    return h('div', { className: 'h-96 w-full border border-[var(--border-color)] rounded-sm overflow-hidden flex flex-col' }, h(ChatWindow, {
        header: h('span', { className: 'text-base font-semibold' }, 'New chat'),
        messages, value, onChange: setValue,
        onSubmit: text => {
            setMessages(list => [...list,
                { id: `${list.length + 1}`, role: 'user', content: text },
                { id: `${list.length + 2}`, role: 'assistant', content: `You said: ${text}` }]);
            setValue('');
        },
    }));
}

const doc: ComponentDoc = {
    id: 'chat-window',
    title: 'ChatWindow',
    group: 'Chat patterns',
    description: 'A whole chat surface from props: an optional header, MessageList and Composer. The caller owns the messages, the input text and what sending does; ChatWindow keeps no state.',
    importLine: "import { ChatWindow } from '@cluaiz/sdk';",
    props: [
        { name: 'messages', type: 'ChatMessageItem[]', description: 'Required. Passed to MessageList.' },
        { name: 'value / onChange / onSubmit', type: 'see Composer', description: 'Required. Passed to Composer.' },
        { name: 'renderMessage / emptyState / autoScroll', type: 'see MessageList', description: 'Passed to MessageList.' },
        { name: 'onStop / disabled / busy / placeholder / leftActions / rightActions / maxRows', type: 'see Composer', description: 'Passed to Composer.' },
        { name: 'header', type: 'ReactNode', description: 'Top bar, such as a title and a model picker.' },
        { name: 'footer', type: 'ReactNode', description: 'Content under the composer.' },
        { name: 'messagesLabel', type: 'string', default: "'Messages'", description: 'Accessible name of the message log.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Echo chat',
            code: [
                "const [messages, setMessages] = useState([{ id: '1', role: 'user', content: 'Hello' }, { id: '2', role: 'assistant', content: 'Hi. How can I help?' }]);",
                "const [value, setValue] = useState('');",
                '<ChatWindow header={<span className="text-base font-semibold">New chat</span>}',
                '    messages={messages} value={value} onChange={setValue}',
                '    onSubmit={text => {',
                '        setMessages(list => [...list,',
                "            { id: `${list.length + 1}`, role: 'user', content: text },",
                "            { id: `${list.length + 2}`, role: 'assistant', content: `You said: ${text}` }]);",
                "        setValue('');",
                '    }} />',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
