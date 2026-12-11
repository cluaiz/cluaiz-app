import { createElement as h } from 'react';
import { Badge } from '../../../sdk/src/ui/display/Badge';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const variants = ['default', 'secondary', 'outline', 'destructive', 'cyber', 'pixel'] as const;

const badgeFields: ControlField[] = [
    { name: 'variant', kind: 'select', options: [...variants], default: 'default' },
    { name: 'label', kind: 'text', default: 'Ready' },
];

const doc: ComponentDoc = {
    id: 'badge',
    title: 'Badge',
    group: 'Display',
    description: 'A small label for a status or count. Accepts every native div attribute.',
    importLine: "import { Badge } from '@cluaiz/sdk';",
    props: [
        { name: 'variant', type: "'default' | 'secondary' | 'outline' | 'destructive' | 'cyber' | 'pixel'", default: "'default'", description: 'Visual style.' },
        { name: 'children', type: 'ReactNode', description: 'Label.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Variants',
            code: variants.map(v => `<Badge variant="${v}">${v}</Badge>`).join('\n'),
            render: () => variants.map(v => h(Badge, { key: v, variant: v }, v)),
        },
    ],
    controls: {
        fields: badgeFields,
        render: values => h(Badge, changedProps(badgeFields, values, ['label']), String(values.label)),
        code: values => `<Badge${jsxAttrs(badgeFields, values, ['label'])}>${values.label}</Badge>`,
    },
};

export default doc;
