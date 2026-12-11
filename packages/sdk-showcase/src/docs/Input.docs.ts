import { createElement as h } from 'react';
import { Input } from '../../../sdk/src/ui/input/Input';
import * as Lucide from '../../../sdk/src/icons/lucide';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const inputFields: ControlField[] = [
    { name: 'sizeVariant', kind: 'select', options: ['sm', 'default', 'lg'], default: 'default' },
    { name: 'placeholder', kind: 'text', default: 'Model name' },
    { name: 'error', kind: 'text', default: '' },
    { name: 'disabled', kind: 'boolean', default: false },
];

const doc: ComponentDoc = {
    id: 'input',
    title: 'Input',
    group: 'Inputs',
    description: 'A one-line text field with sizes, a left icon, a right element and an error state. Accepts every native input attribute.',
    importLine: "import { Input } from '@cluaiz/sdk';",
    props: [
        { name: 'sizeVariant', type: "'sm' | 'default' | 'lg'", default: "'default'", description: 'Control height.' },
        { name: 'error', type: 'string', description: 'Error text shown under the field; also sets the error border.' },
        { name: 'leftIcon', type: 'ReactNode', description: 'Icon drawn inside the field on the left.' },
        { name: 'rightElement', type: 'ReactNode', description: 'Element drawn inside the field on the right.' },
        { name: 'wrapperClassName', type: 'string', description: 'Classes on the outer wrapper.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<Input placeholder="Model name" />',
            render: () => h(Input, { placeholder: 'Model name' }),
        },
        {
            title: 'Sizes',
            code: '<Input sizeVariant="sm" placeholder="Small" />\n<Input placeholder="Default" />\n<Input sizeVariant="lg" placeholder="Large" />',
            render: () => [
                h(Input, { key: 1, sizeVariant: 'sm', placeholder: 'Small' }),
                h(Input, { key: 2, placeholder: 'Default' }),
                h(Input, { key: 3, sizeVariant: 'lg', placeholder: 'Large' }),
            ],
        },
        {
            title: 'With icon',
            code: "import { Lucide } from '@cluaiz/sdk';\n\n<Input leftIcon={<Lucide.Sparkles size={14} />} placeholder=\"Ask anything\" />",
            render: () => h(Input, { leftIcon: h(Lucide.Sparkles, { size: 14 }), placeholder: 'Ask anything' }),
        },
        {
            title: 'Error',
            code: '<Input defaultValue="abc" error="Use at least 4 characters" />',
            render: () => h(Input, { defaultValue: 'abc', error: 'Use at least 4 characters' }),
        },
        {
            title: 'Disabled',
            code: '<Input disabled placeholder="Read only" />',
            render: () => h(Input, { disabled: true, placeholder: 'Read only' }),
        },
    ],
    controls: {
        fields: inputFields,
        render: values => h(Input, changedProps(inputFields, values)),
        code: values => `<Input${jsxAttrs(inputFields, values)} />`,
    },
};

export default doc;
