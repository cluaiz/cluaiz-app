import { createElement as h } from 'react';
import { ComposerFrame } from '@cluaiz/ui/chat';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'floating', kind: 'boolean', default: false },
    { name: 'isPrivate', kind: 'boolean', default: false },
    { name: 'draggingOver', kind: 'boolean', default: false },
    { name: 'voiceActive', kind: 'boolean', default: false },
];

const body = () => h('p', { className: 'text-sm text-[var(--text-muted)] p-xs' }, 'Ask AI...');

const doc: ComponentDoc = {
    id: 'composer-frame',
    title: 'ComposerFrame',
    group: 'Chat patterns',
    description: "The App chat's input box, the same component ChatInput renders: a --radius-lg box with no glow (the glow shows only while voice input is on), file drop zone and a dashed border for a private chat. The prompt field and buttons go inside as children.",
    importLine: "import { ComposerFrame } from '@cluaiz/ui/chat';",
    props: [
        { name: 'children', type: 'ReactNode', description: 'Required. The prompt field and action row.' },
        { name: 'floating', type: 'boolean', default: 'false', description: 'Empty-chat box. Accepted for callers; it looks the same as the docked box.' },
        { name: 'isPrivate', type: 'boolean', default: 'false', description: 'Private chat: dashed muted border.' },
        { name: 'draggingOver', type: 'boolean', default: 'false', description: 'Files dragged over: accent border.' },
        { name: 'voiceActive', type: 'boolean', default: 'false', description: 'Voice input on: the glow follows voiceFrequency.' },
        { name: 'voiceFrequency', type: 'number', description: 'Voice level that drives the glow.' },
        { name: 'onDragOver / onDragLeave / onDrop', type: 'DragEventHandler', description: 'Drop zone handlers.' },
    ],
    examples: [
        { title: 'Default', code: '<ComposerFrame>{prompt}</ComposerFrame>', render: () => h(ComposerFrame, null, body()) },
        { title: 'Private chat', code: '<ComposerFrame isPrivate>{prompt}</ComposerFrame>', render: () => h(ComposerFrame, { isPrivate: true }, body()) },
    ],
    controls: {
        fields,
        render: values => h(ComposerFrame, changedProps(fields, values), body()),
        code: values => `<ComposerFrame${jsxAttrs(fields, values)}>{prompt}</ComposerFrame>`,
    },
};

export default doc;
