import { createElement as h } from 'react';
import { HoldButton } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'tone', kind: 'select', options: ['default', 'danger'], default: 'default' },
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
    { name: 'fillDirection', kind: 'select', options: ['right', 'up'], default: 'right' },
    { name: 'holdTime', kind: 'range', min: 500, max: 4000, step: 100, unit: 'ms', default: 2000 },
    { name: 'wave', kind: 'boolean', default: true },
    { name: 'glow', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
    { name: 'label', kind: 'text', default: 'Hold to delete' },
    { name: 'doneLabel', kind: 'text', default: 'Deleted' },
];

const done = () => toast.success('Held to the end');

const doc: ComponentDoc = {
    id: 'hold-button',
    title: 'HoldButton',
    group: 'Inputs',
    description: 'Press and hold to confirm a final action (delete, uninstall, cancel a download). The fill grows while held and drains back on an early release; a short tap can do something else. A click of a screen reader or of voice control cannot be held: it is the tap, or without one a second click within 5 seconds confirms.',
    importLine: "import { HoldButton } from '@cluaiz/ui/button';",
    props: [
        { name: 'onHold', type: '() => void', description: 'Called when the hold reaches the end.' },
        { name: 'onTap', type: '() => void', description: 'Called on a short tap (under 250 ms), for a second action such as Pause.' },
        { name: 'tone', type: "'default' | 'danger'", default: "'default'", description: 'Colour set: accent fill, or the red delete look with a 1.2 s hold.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'The Button heights and paddings.' },
        { name: 'holdTime', type: 'number', default: '2000 (danger 1200)', description: 'Milliseconds to hold.' },
        { name: 'fillDirection', type: "'right' | 'up'", default: "'right'", description: 'Which way the fill grows.' },
        { name: 'children / doneLabel', type: 'ReactNode', description: 'Label while idle and after the hold.' },
        { name: 'icon / doneIcon', type: 'ReactNode', description: 'Icon before each label.' },
        { name: 'wave / waveAmplitude', type: 'boolean / number', default: 'true / 6', description: 'Wavy fill edge.' },
        { name: 'glow', type: 'boolean', default: 'false', description: 'Fill-coloured glow while held.' },
        { name: 'resetAfter', type: 'number', default: '1200', description: 'Milliseconds before it returns to idle; 0 keeps the done face.' },
        { name: 'backgroundColor / fillColor / textColor / fillTextColor', type: 'string', description: 'Override single colours of the tone.' },
        { name: 'radius', type: 'number', default: '--radius-md', description: 'Corner radius in px.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks the hold and dims the button.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<HoldButton onHold={remove}>Hold to delete</HoldButton>',
            render: () => h(HoldButton, { onHold: done }, 'Hold to delete'),
        },
        {
            title: 'Danger, tap and hold',
            code: '<HoldButton tone="danger" size="sm" doneLabel="Cancelling…" onTap={pause} onHold={cancel}>Pause · 37%</HoldButton>',
            render: () => h(HoldButton, { tone: 'danger', size: 'sm', doneLabel: 'Cancelling…', onTap: () => toast.info('Tapped: pause'), onHold: done }, 'Pause · 37%'),
        },
    ],
    controls: {
        fields,
        render: values => h(HoldButton, { ...changedProps(fields, values, ['label']), onHold: done }, String(values.label)),
        code: values => `<HoldButton${jsxAttrs(fields, values, ['label'])} onHold={remove}>${values.label}</HoldButton>`,
    },
};

export default doc;
