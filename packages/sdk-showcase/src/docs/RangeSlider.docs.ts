import { createElement as h, useState } from 'react';
import { RangeSlider } from '../../../sdk/src/ui/slider/RangeSlider';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'min', kind: 'range', min: 0, max: 50, step: 1, default: 0 },
    { name: 'max', kind: 'range', min: 60, max: 200, step: 10, default: 100 },
    { name: 'step', kind: 'range', min: 1, max: 20, step: 1, default: 1 },
    { name: 'accentColor', kind: 'color', default: 'var(--accent-color)' },
    { name: 'disabled', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [value, setValue] = useState(40);
    return h('div', { className: 'flex w-72 flex-col gap-[var(--space-2)]' },
        h(RangeSlider, { 'aria-label': 'Volume', ...values, value, onChange: event => setValue(Number(event.target.value)) }),
        h('span', { className: 'text-[length:var(--text-xs)] text-[var(--text-secondary)]' }, `Value: ${value}`));
}

const doc: ComponentDoc = {
    id: 'range-slider',
    title: 'RangeSlider',
    group: 'Inputs',
    description: 'A native range input with the SDK look. It keeps keyboard steps and the slider role for screen readers.',
    importLine: "import { RangeSlider } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'number', description: 'Current value (controlled).' },
        { name: 'onChange', type: '(event: ChangeEvent<HTMLInputElement>) => void', description: 'Read event.target.value.' },
        { name: 'min / max / step', type: 'number', default: '0 / 100 / 1', description: 'Native range limits.' },
        { name: 'accentColor', type: 'string', default: 'var(--accent-color)', description: 'Thumb and filled-track colour; any CSS colour or variable.' },
        { name: 'aria-label', type: 'string', description: 'Name it when no visible label points at it.' },
        { name: '...input props', type: 'InputHTMLAttributes', description: 'Every other native input attribute except type.' },
    ],
    examples: [{
        title: 'Default',
        code: 'const [value, setValue] = useState(40);\n<RangeSlider aria-label="Volume" value={value} onChange={event => setValue(Number(event.target.value))} />',
        render: () => h(Demo),
    }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => `const [value, setValue] = useState(40);\n<RangeSlider aria-label="Volume" value={value}\n    onChange={event => setValue(Number(event.target.value))}${jsxAttrs(fields, values)} />`,
    },
};

export default doc;
