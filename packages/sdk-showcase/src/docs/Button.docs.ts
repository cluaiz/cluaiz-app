import { createElement as h } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const buttonFields: ControlField[] = [
    { name: 'variant', kind: 'select', options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'], default: 'default' },
    { name: 'size', kind: 'select', options: ['sm', 'default', 'lg'], default: 'default' },
    { name: 'disabled', kind: 'boolean', default: false },
    { name: 'label', kind: 'text', default: 'Save' },
];

const doc: ComponentDoc = {
    id: 'button',
    title: 'Button',
    group: 'Inputs',
    description: 'A clickable action with visual variants and sizes. Accepts every native button attribute.',
    importLine: "import { Button } from '@cluaiz/sdk';",
    props: [
        { name: 'variant', type: "'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'cyber' | 'pixel'", default: "'default'", description: 'Visual style.' },
        { name: 'size', type: "'default' | 'sm' | 'lg' | 'icon'", default: "'default'", description: 'Height and padding.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks clicks and dims the button.' },
        { name: 'children', type: 'ReactNode', description: 'Label or icon.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<Button>Save</Button>',
            render: () => h(Button, null, 'Save'),
        },
        {
            title: 'Variants',
            code: [
                '<Button variant="default">Default</Button>',
                '<Button variant="secondary">Secondary</Button>',
                '<Button variant="outline">Outline</Button>',
                '<Button variant="ghost">Ghost</Button>',
                '<Button variant="destructive">Delete</Button>',
                '<Button variant="link">Link</Button>',
            ].join('\n'),
            render: () => [
                h(Button, { key: 1, variant: 'default' }, 'Default'),
                h(Button, { key: 2, variant: 'secondary' }, 'Secondary'),
                h(Button, { key: 3, variant: 'outline' }, 'Outline'),
                h(Button, { key: 4, variant: 'ghost' }, 'Ghost'),
                h(Button, { key: 5, variant: 'destructive' }, 'Delete'),
                h(Button, { key: 6, variant: 'link' }, 'Link'),
            ],
        },
        {
            title: 'Sizes',
            code: '<Button size="sm">Small</Button>\n<Button>Default</Button>\n<Button size="lg">Large</Button>',
            render: () => [
                h(Button, { key: 1, size: 'sm' }, 'Small'),
                h(Button, { key: 2 }, 'Default'),
                h(Button, { key: 3, size: 'lg' }, 'Large'),
            ],
        },
        {
            title: 'Disabled',
            code: '<Button disabled>Save</Button>',
            render: () => h(Button, { disabled: true }, 'Save'),
        },
    ],
    controls: {
        fields: buttonFields,
        render: values => h(Button, changedProps(buttonFields, values, ['label']), String(values.label)),
        code: values => `<Button${jsxAttrs(buttonFields, values, ['label'])}>${values.label}</Button>`,
    },
};

export default doc;
