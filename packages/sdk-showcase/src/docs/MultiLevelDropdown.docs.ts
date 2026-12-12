import { createElement as h, useState } from 'react';
import { MultiLevelDropdown } from '../../../sdk/src/ui/select/MultiLevelDropdown';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'triggerLabel', kind: 'text', default: 'Filters' },
    { name: 'iconOnly', kind: 'boolean', default: false },
    { name: 'submenuAlign', kind: 'select', options: ['left', 'right'], default: 'right' },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [size, setSize] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const toggle = (tag: string) => setTags(list => list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]);
    const categories = [
        {
            id: 'size', label: 'Size', selectedValue: size, onSelect: (value: string) => setSize(value === size ? '' : value),
            options: [{ value: 'small', label: 'Under 4B' }, { value: 'mid', label: '4B to 14B' }, { value: 'large', label: 'Over 14B' }],
        },
        {
            id: 'tags', label: 'Abilities', isMultiSelect: true, selectedValue: tags, onSelect: toggle,
            options: [{ value: 'vision', label: 'Vision' }, { value: 'tools', label: 'Tool calls' }, { value: 'reasoning', label: 'Reasoning' }],
        },
    ];
    const activeCount = (size ? 1 : 0) + tags.length;
    return h(MultiLevelDropdown, { categories, activeCount, onClearAll: () => { setSize(''); setTags([]); }, ...values });
}

const USAGE = (attrs: string) => `const [size, setSize] = useState('');
const [tags, setTags] = useState<string[]>([]);
const toggle = (tag: string) => setTags(list => list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]);
const categories: MultiLevelCategory[] = [
    {
        id: 'size', label: 'Size', selectedValue: size, onSelect: value => setSize(value === size ? '' : value),
        options: [{ value: 'small', label: 'Under 4B' }, { value: 'mid', label: '4B to 14B' }, { value: 'large', label: 'Over 14B' }],
    },
    {
        id: 'tags', label: 'Abilities', isMultiSelect: true, selectedValue: tags, onSelect: toggle,
        options: [{ value: 'vision', label: 'Vision' }, { value: 'tools', label: 'Tool calls' }, { value: 'reasoning', label: 'Reasoning' }],
    },
];
<MultiLevelDropdown categories={categories} activeCount={(size ? 1 : 0) + tags.length}
    onClearAll={() => { setSize(''); setTags([]); }}${attrs} />`;

const doc: ComponentDoc = {
    id: 'multi-level-dropdown',
    title: 'MultiLevelDropdown',
    group: 'Inputs',
    description: 'A filter button that opens a list of categories; hovering a category opens its options beside it. Each category is single or multi-select, and the button shows how many filters are on.',
    importLine: "import { MultiLevelDropdown, type MultiLevelCategory } from '@cluaiz/sdk';",
    props: [
        { name: 'categories', type: 'MultiLevelCategory[]', description: 'Required. { id, label, icon?, options, selectedValue?, isMultiSelect?, onSelect(value) }.' },
        { name: 'activeCount', type: 'number', default: '0', description: 'Count badge on the button; above 0 the button gets the accent look.' },
        { name: 'onClearAll', type: '() => void', description: 'Shows a clear row that calls it.' },
        { name: 'triggerLabel', type: 'string', default: "'Filters'", description: 'Button text.' },
        { name: 'iconOnly', type: 'boolean', default: 'false', description: 'Square button with the icon only.' },
        { name: 'submenuAlign', type: "'left' | 'right'", default: "'right'", description: 'Side the options open on.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper.' },
        { name: 'MultiLevelOption', type: '{ value: string; label: string; icon?: IconComponent }', description: 'One option inside a category.' },
    ],
    examples: [{ title: 'Filters', code: USAGE(''), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
