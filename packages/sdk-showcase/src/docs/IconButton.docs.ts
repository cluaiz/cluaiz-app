import { createElement as h, useState } from 'react';
import { IconButton } from '../../../sdk/src/ui/icon-button/IconButton';
import { Icon } from '../../../sdk/src/icons/Icon';
import { Star, X } from '../../../sdk/src/icons/lucide';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

function ToggleDemo() {
    const [on, setOn] = useState(false);
    return h(IconButton, { 'aria-label': 'Favourite', active: on, onClick: () => setOn(!on) }, h(Icon, { icon: Star }));
}

const iconButtonFields: ControlField[] = [
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
    { name: 'active', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
    { name: 'iconSize', kind: 'range', min: 10, max: 28, step: 1, unit: 'px', default: 16 },
];

const doc: ComponentDoc = {
    id: 'icon-button',
    title: 'IconButton',
    group: 'Inputs',
    description: 'A square button that shows only an icon. aria-label is required because there is no visible text. Accepts every native button attribute.',
    importLine: "import { IconButton } from '@cluaiz/sdk';",
    props: [
        { name: 'aria-label', type: 'string', description: 'Required. What the button does, read by screen readers.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Width and height from the control height tokens.' },
        { name: 'active', type: 'boolean', description: 'When set, the button is a toggle: aria-pressed follows it and true adds the accent look.' },
        { name: 'type', type: "'button' | 'submit' | 'reset'", default: "'button'", description: 'Native button type.' },
        { name: 'children', type: 'ReactNode', description: 'The icon.' },
    ],
    examples: [
        {
            title: 'Sizes',
            code: [
                '<IconButton aria-label="Close" size="sm"><Icon icon={Lucide.X} /></IconButton>',
                '<IconButton aria-label="Close"><Icon icon={Lucide.X} /></IconButton>',
                '<IconButton aria-label="Close" size="lg"><Icon icon={Lucide.X} /></IconButton>',
            ].join('\n'),
            render: () => [
                h(IconButton, { key: 1, 'aria-label': 'Close', size: 'sm' }, h(Icon, { icon: X })),
                h(IconButton, { key: 2, 'aria-label': 'Close' }, h(Icon, { icon: X })),
                h(IconButton, { key: 3, 'aria-label': 'Close', size: 'lg' }, h(Icon, { icon: X })),
            ],
        },
        {
            title: 'Toggle',
            code: [
                'const [on, setOn] = useState(false);',
                '<IconButton aria-label="Favourite" active={on} onClick={() => setOn(!on)}>',
                '    <Icon icon={Lucide.Star} />',
                '</IconButton>',
            ].join('\n'),
            render: () => h(ToggleDemo),
        },
    ],
    controls: {
        fields: iconButtonFields,
        render: values => h(IconButton, { 'aria-label': 'Favourite', ...changedProps(iconButtonFields, values) }, h(Icon, { icon: Star })),
        code: values => `<IconButton aria-label="Favourite"${jsxAttrs(iconButtonFields, values)}><Icon icon={Lucide.Star} /></IconButton>`,
    },
};

export default doc;
