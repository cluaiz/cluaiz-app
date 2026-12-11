import { createElement as h, useState } from 'react';
import { Select } from '../../../sdk/src/ui/select/Select';
import type { SelectProps } from '../../../sdk/src/ui/select/Select';
import type { ComponentDoc } from '../types';

const MODELS = [
    { value: 'qwen', label: 'Qwen 3 4B' },
    { value: 'llama', label: 'Llama 3.2 3B' },
    { value: 'gemma', label: 'Gemma 3 4B' },
    { value: 'phi', label: 'Phi 4 mini', disabled: true },
];

/** Keeps the selected value so the preview reacts like real usage. */
function Demo(props: Omit<SelectProps, 'options'>) {
    const [value, setValue] = useState(props.value ?? '');
    return h(Select, { ...props, options: MODELS, value, onChange: setValue, className: 'w-56' });
}

const OPTIONS_CODE = `const options = [
  { value: 'qwen', label: 'Qwen 3 4B' },
  { value: 'llama', label: 'Llama 3.2 3B' },
  { value: 'gemma', label: 'Gemma 3 4B' },
  { value: 'phi', label: 'Phi 4 mini', disabled: true },
];
const [value, setValue] = useState('');
`;

const doc: ComponentDoc = {
    id: 'select',
    title: 'Select',
    group: 'Inputs',
    description: 'A single-value select with sizes, an error state and search when the list has 10 or more options.',
    importLine: "import { Select } from '@cluaiz/sdk';",
    props: [
        { name: 'options', type: 'SelectOption[]', description: 'Items: { value, label, disabled? }.' },
        { name: 'value', type: 'string', description: 'Selected value (controlled).' },
        { name: 'onChange', type: '(value: string) => void', description: 'Called with the new value.' },
        { name: 'placeholder', type: 'string', description: 'Text shown when nothing is selected.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Control height token.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks opening.' },
        { name: 'error', type: 'string | boolean', description: 'Error text under the select, or true for the look only.' },
        { name: 'floating', type: 'boolean', description: 'Open the list in a portal so a clipped parent cannot cut it.' },
        { name: 'className', type: 'string', description: 'Classes on the outer wrapper (width, margin).' },
    ],
    examples: [
        {
            title: 'Default',
            code: OPTIONS_CODE + '\n<Select options={options} value={value} onChange={setValue} placeholder="Pick a model" />',
            render: () => h(Demo, { placeholder: 'Pick a model' }),
        },
        {
            title: 'Sizes',
            code: '<Select size="sm" options={options} value={value} onChange={setValue} />\n<Select size="lg" options={options} value={value} onChange={setValue} />',
            render: () => [h(Demo, { key: 1, size: 'sm', value: 'qwen' }), h(Demo, { key: 2, size: 'lg', value: 'qwen' })],
        },
        {
            title: 'Error',
            code: '<Select options={options} value="" onChange={setValue} error="Pick a model first" />',
            render: () => h(Demo, { error: 'Pick a model first', placeholder: 'Pick a model' }),
        },
        {
            title: 'Disabled',
            code: '<Select options={options} value="qwen" disabled />',
            render: () => h(Demo, { value: 'qwen', disabled: true }),
        },
    ],
};

export default doc;
