import { createElement as h, useState } from 'react';
import { Composer } from '../../../sdk/src/patterns/chat/Composer';
import type { ComponentDoc } from '../types';

function Demo({ busy = false }: { busy?: boolean }) {
    const [value, setValue] = useState('');
    const [sent, setSent] = useState('');
    return h('div', { className: 'w-full' },
        h(Composer, { value, onChange: setValue, busy, onStop: () => {}, onSubmit: text => { setSent(text); setValue(''); } }),
        sent && h('p', { className: 'text-sm mt-sm' }, `Sent: ${sent}`));
}

const doc: ComponentDoc = {
    id: 'composer',
    title: 'Composer',
    group: 'Chat patterns',
    description: 'The chat input box. Enter sends, Shift+Enter adds a line, and Enter during IME composition never sends. The text area grows up to maxRows. While busy the send button becomes a stop button.',
    importLine: "import { Composer } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'string', description: 'Required. Current text.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Required. Text changed.' },
        { name: 'onSubmit', type: '(value: string) => void', description: 'Required. User sent; empty text is never sent.' },
        { name: 'onStop', type: '() => void', description: 'Stop button clicked while busy.' },
        { name: 'busy', type: 'boolean', default: 'false', description: 'Shows stop instead of send; Enter does not send.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks typing and sending.' },
        { name: 'placeholder', type: 'string', default: "'Ask AI...'", description: 'Placeholder text.' },
        { name: 'leftActions / rightActions', type: 'ReactNode', description: 'Buttons in the bottom row (attach, model picker).' },
        { name: 'maxRows', type: 'number', default: '7', description: 'Tallest height in rows before scrolling.' },
        { name: 'aria-label', type: 'string', default: "'Message'", description: 'Accessible name of the text area.' },
        { name: 'autoFocus', type: 'boolean', description: 'Focus on mount.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Default',
            code: [
                "const [value, setValue] = useState('');",
                "<Composer value={value} onChange={setValue} onSubmit={text => { send(text); setValue(''); }} />",
            ].join('\n'),
            render: () => h(Demo),
        },
        {
            title: 'Busy',
            code: '<Composer value={value} onChange={setValue} onSubmit={send} busy onStop={stop} />',
            render: () => h(Demo, { busy: true }),
        },
    ],
};

export default doc;
