import { createElement as h, useState } from 'react';
import { SegmentedControl } from '../../../sdk/src/ui/segmented-control/SegmentedControl';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
    { name: 'disabled', kind: 'boolean', default: false },
];

const OPTIONS = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [value, setValue] = useState('week');
    return h(SegmentedControl, { 'aria-label': 'Range', options: OPTIONS, value, onChange: setValue, ...values });
}

const USAGE = (attrs = '') => `const [value, setValue] = useState('week');
<SegmentedControl aria-label="Range" value={value} onChange={setValue}${attrs}
    options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />`;

const doc: ComponentDoc = {
    id: 'segmented-control',
    title: 'SegmentedControl',
    group: 'Inputs',
    description: 'A row of short options where exactly one is picked. Arrow keys, Home and End move the choice.',
    importLine: "import { SegmentedControl } from '@cluaiz/sdk';",
    props: [
        { name: 'options', type: '{ value: string; label: ReactNode; icon?: ReactNode; disabled?: boolean }[]', description: 'Required. The choices.' },
        { name: 'value', type: 'string', description: 'Required. The picked value.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Required. Called with the new value.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Padding from the control padding tokens.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Disables every option.' },
        { name: 'aria-label', type: 'string', description: 'Name read by screen readers.' },
        { name: 'className', type: 'string', description: 'Classes on the group.' },
    ],
    examples: [{ title: 'Default', code: USAGE(), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
