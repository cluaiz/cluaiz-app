import { createElement as h, useState, type ElementType } from 'react';
import { Input, PasswordInput, TextArea } from '@cluaiz/ui/input';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// One page for the one field box: Input, PasswordInput and TextArea draw through the same FieldFrame,
// so the Customize panel switches between them with `component` and every other control applies to all three.
const fields: ControlField[] = [
    { name: 'component', kind: 'select', options: ['Input', 'PasswordInput', 'TextArea'], default: 'Input' },
    { name: 'variant', kind: 'select', options: ['default', 'underline'], default: 'default' },
    { name: 'label', kind: 'text', default: 'Model name' },
    { name: 'labelPosition', kind: 'select', options: ['inline', 'stacked'], default: 'inline' },
    { name: 'sizeVariant', kind: 'select', options: ['sm', 'default', 'lg'], default: 'default' },
    { name: 'placeholder', kind: 'text', default: 'qwen3-4b' },
    { name: 'error', kind: 'text', default: '' },
    { name: 'leftIcon', kind: 'boolean', default: false },
    { name: 'clearable', kind: 'boolean', default: true },
    { name: 'disabled', kind: 'boolean', default: false },
];

const COMPONENTS = { Input, PasswordInput, TextArea } as const;

function Demo({ values }: { values: ControlValues }) {
    const [value, setValue] = useState('');
    const kind = String(values.component) as keyof typeof COMPONENTS;
    const props: Record<string, unknown> = {
        value,
        onChange: (event: { target: { value: string } }) => setValue(event.target.value),
        variant: values.variant,
        sizeVariant: values.sizeVariant,
        labelPosition: values.labelPosition,
        disabled: values.disabled === true,
        placeholder: String(values.placeholder) || undefined,
        label: String(values.label) || undefined,
        error: String(values.error) || undefined,
        'aria-label': String(values.label) ? undefined : 'Field',
    };
    if (kind !== 'TextArea') {
        if (values.leftIcon === true) props.leftIcon = h(Lucide.Search, { size: 14 });
        if (kind === 'Input' && values.clearable === true) Object.assign(props, { clearable: true, onClear: () => setValue('') });
    } else props.rows = 3;
    return h('div', { style: { width: 360 } }, h(COMPONENTS[kind] as ElementType, props));
}

function codeFor(values: ControlValues): string {
    const kind = String(values.component);
    const skip = ['component', 'leftIcon', 'clearable'];
    let attrs = jsxAttrs(fields, values, skip);
    if (kind !== 'TextArea' && values.leftIcon === true) attrs += ' leftIcon={<Lucide.Search size={14} />}';
    if (kind === 'Input' && values.clearable === true) attrs += " clearable onClear={() => setValue('')}";
    return `const [value, setValue] = useState('');\n<${kind} value={value} onChange={event => setValue(event.target.value)}${attrs} />`;
}

const doc: ComponentDoc = {
    id: 'input',
    title: 'Input',
    group: 'Inputs',
    description: 'The one text field box, shared by Input, PasswordInput and TextArea: the same box as Button, the Dropdown field trigger and ElasticSlider (--control-h tall, --radius-md, --bg-secondary fill, no border at rest, the focus ring on focus). The label sits inline at the left with the value at the right, above the box (stacked), or is left out.',
    importLine: "import { Input, PasswordInput, TextArea } from '@cluaiz/ui/input';",
    props: [
        { name: 'label', type: 'ReactNode', description: 'What the field sets. Without it there is no label; give aria-label then.' },
        { name: 'labelPosition', type: "'inline' | 'stacked'", default: "'inline' (TextArea: 'stacked')", description: 'inline: label at the left, value at the right, one box. stacked: label above the box.' },
        { name: 'sizeVariant', type: "'sm' | 'default' | 'lg'", default: "'default'", description: 'Box height: --control-h-sm, --control-h, --control-h-lg.' },
        { name: 'error', type: 'string', description: 'Error text under the box; the ring turns red and aria-invalid is set.' },
        { name: 'leftIcon', type: 'ReactNode', description: 'Input, PasswordInput: icon inside the box before the value.' },
        { name: 'rightElement', type: 'ReactNode', description: 'Input: element inside the box after the value (a unit, a button). PasswordInput puts its show and hide button here.' },
        { name: 'clearable', type: 'boolean', default: 'false', description: 'Input: a clear button while there is a value. Calls onClear.' },
        { name: 'onClear', type: '() => void', description: 'Input: called by the clear button.' },
        { name: 'clearLabel', type: 'string', default: "'Clear'", description: 'Input: accessible name of the clear button.' },
        { name: 'defaultVisible', type: 'boolean', default: 'false', description: 'PasswordInput: start with the value shown.' },
        { name: 'showLabel / hideLabel', type: 'string', default: "'Show password' / 'Hide password'", description: 'PasswordInput: accessible names of the toggle.' },
        { name: 'autoResize', type: 'boolean', default: 'false', description: 'TextArea: grow and shrink with the text between minRows and maxRows.' },
        { name: 'minRows / maxRows', type: 'number', description: 'TextArea: row limits while autoResize is on.' },
        { name: 'variant', type: "'default' | 'bare' | 'underline'", default: "'default'", description: 'underline is text on a line: it inherits the font and takes the room of the text, for a heading or a paragraph that is edited where it stands. bare draws no box, for a field inside another control (the chat composer, a hidden colour input).' },
        { name: 'wrapperClassName', type: 'string', description: 'Classes on the outer wrapper (width, margins, flex).' },
    ],
    examples: [
        {
            title: 'Inline label',
            code: '<Input label="Model name" placeholder="qwen3-4b" />',
            render: () => h('div', { style: { width: 360 } }, h(Input, { label: 'Model name', placeholder: 'qwen3-4b' })),
        },
        {
            title: 'Stacked label',
            code: '<Input label="Organization name" labelPosition="stacked" placeholder="Acme" />',
            render: () => h('div', { style: { width: 360 } }, h(Input, { label: 'Organization name', labelPosition: 'stacked', placeholder: 'Acme' })),
        },
        {
            title: 'No label, icon',
            code: "import { Lucide } from '@cluaiz/icon';\n\n<Input aria-label=\"Search\" leftIcon={<Lucide.Search size={14} />} placeholder=\"Search\" />",
            render: () => h('div', { style: { width: 360 } }, h(Input, { 'aria-label': 'Search', leftIcon: h(Lucide.Search, { size: 14 }), placeholder: 'Search' })),
        },
        {
            title: 'Sizes',
            code: '<Input sizeVariant="sm" label="Small" />\n<Input label="Default" />\n<Input sizeVariant="lg" label="Large" />',
            render: () => h('div', { style: { width: 360, display: 'grid', gap: 8 } },
                h(Input, { sizeVariant: 'sm', label: 'Small' }), h(Input, { label: 'Default' }), h(Input, { sizeVariant: 'lg', label: 'Large' })),
        },
        {
            title: 'Error',
            code: '<Input label="Port" defaultValue="80" error="Use a port between 1024 and 65535" />',
            render: () => h('div', { style: { width: 360 } }, h(Input, { label: 'Port', defaultValue: '80', error: 'Use a port between 1024 and 65535' })),
        },
        {
            title: 'PasswordInput',
            code: '<PasswordInput label="API key" placeholder="sk-..." />',
            render: () => h('div', { style: { width: 360 } }, h(PasswordInput, { label: 'API key', placeholder: 'sk-...' })),
        },
        {
            title: 'TextArea',
            code: '<TextArea label="Instructions" autoResize minRows={2} maxRows={6} placeholder="Answer in short sentences" />',
            render: () => h('div', { style: { width: 360 } }, h(TextArea, { label: 'Instructions', autoResize: true, minRows: 2, maxRows: 6, placeholder: 'Answer in short sentences' })),
        },
        {
            title: 'Underline',
            code: '<h2><Input variant="underline" aria-label="Name" defaultValue="Garden plan" /></h2>\n<TextArea variant="underline" aria-label="About" placeholder="What it is about" />',
            render: () => h('div', { style: { width: 360, display: 'grid', gap: 16 } },
                h('h2', { style: { fontSize: 24, fontWeight: 700 } }, h(Input, { variant: 'underline', 'aria-label': 'Name', defaultValue: 'Garden plan' })),
                h(TextArea, { variant: 'underline', 'aria-label': 'About', placeholder: 'What it is about' })),
        },
        {
            title: 'Disabled',
            code: '<Input label="Port" disabled value="8000" />',
            render: () => h('div', { style: { width: 360 } }, h(Input, { label: 'Port', disabled: true, value: '8000', readOnly: true })),
        },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: codeFor,
    },
};

export default doc;
