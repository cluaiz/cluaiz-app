import { createElement as h, useState } from 'react';
import { Checkbox } from '../../../sdk/src/ui/choice/Checkbox';
import type { ComponentDoc } from '../types';

function Demo() {
    const [checked, setChecked] = useState(true);
    return h('label', { className: 'flex items-center gap-2' },
        h(Checkbox, { checked, onChange: event => setChecked(event.target.checked) }), 'Remember me');
}

const doc: ComponentDoc = {
    id: 'checkbox',
    title: 'Checkbox',
    group: 'Inputs',
    description: 'A controlled checkbox with an animated check mark. Accepts every native input attribute except type and defaultChecked.',
    importLine: "import { Checkbox } from '@cluaiz/sdk';",
    props: [
        { name: 'checked', type: 'boolean', description: 'Required. Whether the box is ticked.' },
        { name: 'onChange', type: '(event: ChangeEvent<HTMLInputElement>) => void', description: 'Called when the user toggles it.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes and dims the box.' },
        { name: 'className', type: 'string', description: 'Class for the outer span.' },
    ],
    examples: [
        {
            title: 'With label',
            code: [
                'const [checked, setChecked] = useState(true);',
                '<label className="flex items-center gap-2">',
                '    <Checkbox checked={checked} onChange={event => setChecked(event.target.checked)} />',
                '    Remember me',
                '</label>',
            ].join('\n'),
            render: () => h(Demo),
        },
        {
            title: 'Disabled',
            code: '<Checkbox checked disabled readOnly />',
            render: () => h(Checkbox, { checked: true, disabled: true, readOnly: true }),
        },
    ],
};

export default doc;
