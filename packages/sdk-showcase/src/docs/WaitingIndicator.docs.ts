import { createElement as h } from 'react';
import { WaitingIndicator } from '@cluaiz/ui/chat';
import { AssistantTurn } from '../demos/ChatDemos';
import type { ComponentDoc, ControlField } from '../types';

// The labels the App shows: the Engine's processing stages (src/features/chat/utils/chatRequest.ts).
const STAGES = ['Waiting for response', 'Waiting for engine', 'Loading model', 'Reading attachment', 'Preparing attachment', 'Loading media encoder', 'Encoding attachment', 'Processing prompt', 'Generating answer', 'Finishing request'];
const fields: ControlField[] = [
    { name: 'label', kind: 'select', options: STAGES, default: STAGES[0] },
    { name: 'customLabel', kind: 'text', default: '' },
    { name: 'dots', kind: 'boolean', default: true },
    { name: 'dotSize', kind: 'select', options: ['w-2 h-2', 'w-1.5 h-1.5', 'w-2.5 h-2.5'], default: 'w-2 h-2' },
    { name: 'showTimer', kind: 'boolean', default: false },
];

const doc: ComponentDoc = {
    id: 'waiting-indicator',
    title: 'WaitingIndicator',
    group: 'Chat patterns',
    order: 4,
    description: "The App chat's waiting row, drawn inside AssistantMessage until the first token: bouncing TypingDots and the Engine's current stage as the label (role=\"status\"). showTimer adds the seconds waited.",
    importLine: "import { WaitingIndicator } from '@cluaiz/ui/chat';",
    props: [
        { name: 'label', type: 'string', default: "'Waiting for response'", description: "Status text; the App passes the stage, for example 'Loading model' or 'Processing prompt'." },
        { name: 'dots', type: 'boolean', default: 'true', description: 'Show the bouncing dots.' },
        { name: 'dotSize', type: 'string', default: "'w-2 h-2'", description: 'Dot width and height classes.' },
        { name: 'showTimer', type: 'boolean', default: 'false', description: 'Seconds waited after the label ("· 4s").' },
    ],
    examples: [
        { title: 'In the answer', code: '<AssistantMessage>\n  <WaitingIndicator label={stage} />\n  <AssistantMessageFooter />\n</AssistantMessage>', render: () => h('div', { className: 'w-full max-w-xl' }, h(AssistantTurn, { waiting: true, waitingLabel: 'Processing prompt' })) },
        { title: 'With timer', code: '<WaitingIndicator label="Loading model" showTimer />', render: () => h(WaitingIndicator, { label: 'Loading model', showTimer: true }) },
    ],
    controls: {
        fields,
        render: v => h(WaitingIndicator, { label: String(v.customLabel || v.label), dots: Boolean(v.dots), dotSize: String(v.dotSize), showTimer: Boolean(v.showTimer) }),
        code: v => `<WaitingIndicator label="${v.customLabel || v.label}"${v.dots ? '' : ' dots={false}'}${v.dotSize !== 'w-2 h-2' ? ` dotSize="${v.dotSize}"` : ''}${v.showTimer ? ' showTimer' : ''} />`,
    },
};

export default doc;
