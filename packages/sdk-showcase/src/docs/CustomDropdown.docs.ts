import { createElement as h, useState } from 'react';
import { CustomDropdown } from '../../../sdk/src/ui/select/CustomDropdown';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const OPTIONS = [
    { value: 'qwen', label: 'Qwen 3 4B', description: 'General chat' },
    { value: 'llama', label: 'Llama 3.2 3B', description: 'Small and quick' },
    { value: 'gemma', label: 'Gemma 3 4B', description: 'Vision input' },
    { value: 'phi', label: 'Phi 4 mini', description: 'Not downloaded', disabled: true },
];

const fields: ControlField[] = [
    { name: 'placeholder', kind: 'text', default: 'Pick a model' },
    { name: 'allowCustomInput', kind: 'boolean', default: false },
    { name: 'floating', kind: 'boolean', default: false },
    { name: 'loading', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [value, setValue] = useState('');
    return h(CustomDropdown, { options: OPTIONS, value, onChange: setValue, className: 'w-60', ...values });
}

function MultiDemo() {
    const [values, setValues] = useState<string[]>(['qwen']);
    return h(CustomDropdown, { options: OPTIONS, selectedValues: values, onValuesChange: setValues, placeholder: 'Pick models', className: 'w-60' });
}

const OPTIONS_CODE = `const options = [
    { value: 'qwen', label: 'Qwen 3 4B', description: 'General chat' },
    { value: 'llama', label: 'Llama 3.2 3B', description: 'Small and quick' },
    { value: 'gemma', label: 'Gemma 3 4B', description: 'Vision input' },
    { value: 'phi', label: 'Phi 4 mini', description: 'Not downloaded', disabled: true },
];`;

const USAGE = (attrs: string) => `${OPTIONS_CODE}
const [value, setValue] = useState('');
<CustomDropdown options={options} value={value} onChange={setValue} className="w-60"${attrs} />`;

const doc: ComponentDoc = {
    id: 'custom-dropdown',
    title: 'CustomDropdown',
    group: 'Inputs',
    description: 'The dropdown under Select: options with descriptions, a search box from 10 options, an optional custom value row and an opt-in multi-select. Escape or a click outside closes it.',
    importLine: "import { CustomDropdown, type DropdownOption } from '@cluaiz/sdk';",
    props: [
        { name: 'options', type: '(string | DropdownOption)[]', description: 'Required. Strings, or { value, label, description?, fontFamily?, disabled? }.' },
        { name: 'value', type: 'string', description: 'Picked value (single mode).' },
        { name: 'onChange', type: '(value: string) => void', description: 'Called with the picked value; the list closes.' },
        { name: 'placeholder', type: 'string', default: "'Select option...'", description: 'Trigger text when nothing is picked.' },
        { name: 'selectedValues', type: 'string[]', description: 'Turns on multi-select; the list stays open while picking.' },
        { name: 'onValuesChange', type: '(values: string[]) => void', description: 'Called with the new list in multi-select.' },
        { name: 'allowCustomInput', type: 'boolean', default: 'false', description: 'Adds a row to type a value that is not in the list.' },
        { name: 'customInputPlaceholder', type: 'string', default: "'Type custom...'", description: 'Placeholder of that row.' },
        { name: 'floating', type: 'boolean', default: 'false', description: 'Opens the list in a portal so a clipped parent cannot cut it.' },
        { name: 'previewFont', type: 'boolean', default: 'false', description: 'Draws each option in its own font (font pickers).' },
        { name: 'loading', type: 'boolean', default: 'false', description: 'Spinner in the trigger; blocks opening.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks opening.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper (width).' },
        { name: 'triggerClassName', type: 'string', description: 'Classes on the trigger button.' },
        { name: 'triggerProps', type: 'ButtonHTMLAttributes', description: 'Extra trigger attributes, for example id and aria-* from a Field.' },
    ],
    examples: [
        { title: 'Default', code: USAGE(' placeholder="Pick a model"'), render: () => h(Demo, { values: { placeholder: 'Pick a model' } }) },
        {
            title: 'Multi-select',
            code: `${OPTIONS_CODE}\nconst [values, setValues] = useState(['qwen']);\n<CustomDropdown options={options} selectedValues={values} onValuesChange={setValues} placeholder="Pick models" />`,
            render: () => h(MultiDemo),
        },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
