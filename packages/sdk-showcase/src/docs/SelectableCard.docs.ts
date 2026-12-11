import { createElement as h, useState } from 'react';
import { SelectableCard } from '../../../sdk/src/ui/selectable-card/SelectableCard';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'title', kind: 'text', default: 'Local only' },
    { name: 'description', kind: 'text', default: 'Listen on this computer.' },
    { name: 'monoTitle', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [selected, setSelected] = useState(true);
    return h('div', { className: 'w-72' }, h(SelectableCard, { title: 'Local only', ...values, selected, onClick: () => setSelected(!selected) }));
}

function Group() {
    const [plan, setPlan] = useState('free');
    return h('div', { role: 'radiogroup', 'aria-label': 'Plan', className: 'grid w-full max-w-lg grid-cols-2 gap-[var(--space-3)]' },
        ['free', 'team'].map(id => h(SelectableCard, {
            key: id, role: 'radio', selected: plan === id, onClick: () => setPlan(id),
            title: id === 'free' ? 'Free' : 'Team', description: id === 'free' ? 'One user' : 'Up to 10 users',
        })));
}

const doc: ComponentDoc = {
    id: 'selectable-card',
    title: 'SelectableCard',
    group: 'Inputs',
    description: 'A card-shaped button with a selected state and a check mark. Alone it is a toggle; inside a radiogroup pass role="radio".',
    importLine: "import { SelectableCard } from '@cluaiz/sdk';",
    props: [
        { name: 'selected', type: 'boolean', description: 'Required. Shows the selected look and the check mark.' },
        { name: 'title', type: 'ReactNode', description: 'Required. Main line, bold.' },
        { name: 'description', type: 'ReactNode', description: 'Second line, small and muted.' },
        { name: 'icon', type: 'ReactNode', description: 'Shown before the title.' },
        { name: 'role', type: "'radio'", description: 'Set inside a role="radiogroup"; the card then uses aria-checked.' },
        { name: 'monoTitle', type: 'boolean', default: 'false', description: 'Title in the monospace font.' },
        { name: '...button props', type: 'ButtonHTMLAttributes', description: 'onClick, disabled and the other native button attributes.' },
    ],
    examples: [
        { title: 'Toggle', code: '<SelectableCard selected={on} onClick={() => setOn(!on)} title="Local only" />', render: () => h(Demo) },
        {
            title: 'Radio group',
            code: `<div role="radiogroup" aria-label="Plan">
    <SelectableCard role="radio" selected={plan === 'free'} onClick={() => setPlan('free')} title="Free" description="One user" />
    <SelectableCard role="radio" selected={plan === 'team'} onClick={() => setPlan('team')} title="Team" description="Up to 10 users" />
</div>`,
            render: () => h(Group),
        },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => `const [on, setOn] = useState(true);\n<SelectableCard selected={on} onClick={() => setOn(!on)}${jsxAttrs(fields, values)} />`,
    },
};

export default doc;
