import { createElement as h } from 'react';
import { PasswordInput } from '../../../sdk/src/ui/input/PasswordInput';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'passwordinput',
    title: 'PasswordInput',
    group: 'Inputs',
    description: 'An Input for secrets with a show and hide button. Takes every Input prop except type and rightElement.',
    importLine: "import { PasswordInput } from '@cluaiz/sdk';",
    props: [
        { name: 'defaultVisible', type: 'boolean', default: 'false', description: 'Start with the value shown.' },
        { name: 'showLabel', type: 'string', default: "'Show password'", description: 'Accessible label of the button while hidden.' },
        { name: 'hideLabel', type: 'string', default: "'Hide password'", description: 'Accessible label of the button while shown.' },
        { name: 'sizeVariant', type: "'sm' | 'default' | 'lg'", default: "'default'", description: 'Control height (from Input).' },
        { name: 'error', type: 'string', description: 'Error text under the field (from Input).' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<PasswordInput placeholder="API key" />',
            render: () => h(PasswordInput, { placeholder: 'API key' }),
        },
        {
            title: 'Shown at start',
            code: '<PasswordInput defaultVisible defaultValue="sk-demo-123" />',
            render: () => h(PasswordInput, { defaultVisible: true, defaultValue: 'sk-demo-123' }),
        },
        {
            title: 'Error',
            code: '<PasswordInput defaultValue="123" error="Key is too short" />',
            render: () => h(PasswordInput, { defaultValue: '123', error: 'Key is too short' }),
        },
    ],
};

export default doc;
