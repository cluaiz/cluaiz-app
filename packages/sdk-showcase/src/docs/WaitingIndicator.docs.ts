import { createElement as h } from 'react';
import { WaitingIndicator } from '@cluaiz/ui/chat';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'label', kind: 'text', default: '' },
];

const doc: ComponentDoc = {
    id: 'waiting-indicator',
    title: 'WaitingIndicator',
    group: 'Chat patterns',
    description: "The App chat's waiting row before the first token: TypingDots and a status label (role=\"status\").",
    importLine: "import { WaitingIndicator } from '@cluaiz/ui/chat';",
    props: [
        { name: 'label', type: 'string', default: "'Waiting for response'", description: 'Status text.' },
    ],
    examples: [
        { title: 'Default', code: '<WaitingIndicator />', render: () => h(WaitingIndicator) },
        { title: 'Custom label', code: '<WaitingIndicator label="Loading model" />', render: () => h(WaitingIndicator, { label: 'Loading model' }) },
    ],
    controls: {
        fields,
        render: v => h(WaitingIndicator, v.label ? { label: String(v.label) } : {}),
        code: v => v.label ? `<WaitingIndicator label="${v.label}" />` : '<WaitingIndicator />',
    },
};

export default doc;
