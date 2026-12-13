import { createElement as h } from 'react';
import { Spinner } from '@cluaiz/ui/feedback';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const spinnerFields: ControlField[] = [
    { name: 'variant', kind: 'select', options: ['ring', 'dots'], default: 'ring' },
    { name: 'size', kind: 'select', options: ['xs', 'sm', 'md', 'lg'], default: 'md' },
    { name: 'aria-label', kind: 'text', default: 'Loading' },
    { name: 'color', kind: 'color', default: 'var(--accent-color)' },
];

const doc: ComponentDoc = {
    id: 'spinner',
    title: 'Spinner',
    group: 'Display',
    description: 'The one loading sign: a turning ring, or three bouncing dots (the chat waiting sign). Colour comes from the parent text colour. Screen readers announce its aria-label.',
    importLine: "import { Spinner } from '@cluaiz/ui/feedback';",
    props: [
        { name: 'variant', type: "'ring' | 'dots'", default: "'ring'", description: 'ring: a turning ring. dots: three dots bouncing one after another.' },
        { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Icon token size.' },
        { name: 'aria-label', type: 'string', default: "'Loading'", description: 'Text read by screen readers.' },
        { name: 'className', type: 'string', description: 'Classes on the outer span, for example a text colour.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<Spinner />',
            render: () => h(Spinner),
        },
        {
            title: 'Sizes',
            code: '<Spinner size="xs" />\n<Spinner size="sm" />\n<Spinner size="md" />\n<Spinner size="lg" />',
            render: () => (['xs', 'sm', 'md', 'lg'] as const).map(size => h(Spinner, { key: size, size })),
        },
        {
            title: 'Dots',
            code: '<Spinner variant="dots" className="text-[var(--accent-color)]" aria-label="Waiting for response" />',
            render: () => h(Spinner, { variant: 'dots', className: 'text-[var(--accent-color)]', 'aria-label': 'Waiting for response' }),
        },
        {
            title: 'Accent colour',
            code: '<Spinner className="text-[var(--accent-color)]" aria-label="Loading model" />',
            render: () => h(Spinner, { className: 'text-[var(--accent-color)]', 'aria-label': 'Loading model' }),
        },
    ],
    controls: {
        fields: spinnerFields,
        // The spinner takes its colour from the parent text colour, so the colour control sets it on a wrapper.
        render: values => h('span', { style: { color: String(values.color) } }, h(Spinner, changedProps(spinnerFields, values, ['color']))),
        code: values => {
            const spinner = `<Spinner${jsxAttrs(spinnerFields, values, ['color'])} />`;
            return `<span style={{ color: '${values.color}' }}>\n    ${spinner}\n</span>`;
        },
    },
};

export default doc;
