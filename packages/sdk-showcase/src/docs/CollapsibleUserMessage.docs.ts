import { createElement as h } from 'react';
import { CollapsibleUserMessage } from '@cluaiz/ui/chat';
import type { ComponentDoc, ControlField } from '../types';

const long = Array.from({ length: 14 }, (_, i) => `Line ${i + 1} of a long pasted message.`).join('\n');
const fields: ControlField[] = [
    { name: 'text', kind: 'text', default: long },
];
const plain = (text: string) => h('span', { className: 'whitespace-pre-wrap' }, text);
const box = (text: string) => h('div', { className: 'max-w-md p-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]' },
    h(CollapsibleUserMessage, { text, renderContent: plain }));

const doc: ComponentDoc = {
    id: 'collapsible-user-message',
    title: 'CollapsibleUserMessage',
    group: 'Chat patterns',
    description: "The user message text from the App chat's MessageBubble. Past 180px it folds to 170px with a fade and a Show more / Show less toggle.",
    importLine: "import { CollapsibleUserMessage } from '@cluaiz/ui/chat';",
    props: [
        { name: 'text', type: 'string', description: 'Required. The message text.' },
        { name: 'renderContent', type: '(text, highlights?) => ReactNode', description: 'Required. Draws the text (the App adds highlights and chips).' },
        { name: 'highlights', type: 'string[]', description: 'Passed to renderContent.' },
        { name: 'onMouseUp', type: '() => void', description: 'Text selection handler.' },
    ],
    examples: [
        { title: 'Short', code: '<CollapsibleUserMessage text="Hello" renderContent={t => t} />', render: () => box('Hello, explain this file.') },
        { title: 'Long (folded)', code: '<CollapsibleUserMessage text={longText} renderContent={t => t} />', render: () => box(long) },
    ],
    controls: {
        fields,
        render: values => box(String(values.text)),
        code: () => '<CollapsibleUserMessage text={text} renderContent={t => t} />',
    },
};

export default doc;
