import { createElement as h } from 'react';
import { Field } from '../../../sdk/src/ui/field/Field';
import { Input } from '../../../sdk/src/ui/input/Input';
import { TextArea } from '../../../sdk/src/ui/textarea/TextArea';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'field',
    title: 'Field',
    group: 'Inputs',
    description: 'Wraps one form control with a label, an optional description and an error message. It links them to the control with id, htmlFor, aria-describedby, aria-invalid and aria-required.',
    importLine: "import { Field } from '@cluaiz/sdk';",
    props: [
        { name: 'label', type: 'ReactNode', description: 'Visible label text.' },
        { name: 'description', type: 'ReactNode', description: 'Help text under the label, linked with aria-describedby.' },
        { name: 'error', type: 'ReactNode', description: 'Error message; sets aria-invalid on the control.' },
        { name: 'required', type: 'boolean', default: 'false', description: 'Shows a required marker and sets aria-required.' },
        { name: 'id', type: 'string', default: "child's id, else generated", description: 'Id for the control.' },
        { name: 'className', type: 'string', description: 'Class for the wrapper.' },
        { name: 'children', type: 'ReactElement', description: 'Exactly one form control.' },
    ],
    examples: [
        {
            title: 'Label and description',
            code: '<Field label="Name" description="Shown on your profile" required>\n    <Input placeholder="Your name" />\n</Field>',
            render: () => h(Field, { label: 'Name', description: 'Shown on your profile', required: true, children: h(Input, { placeholder: 'Your name' }) }),
        },
        {
            title: 'Error',
            code: '<Field label="Notes" error="Notes are too long">\n    <TextArea rows={3} />\n</Field>',
            render: () => h(Field, { label: 'Notes', error: 'Notes are too long', children: h(TextArea, { rows: 3 }) }),
        },
    ],
};

export default doc;
