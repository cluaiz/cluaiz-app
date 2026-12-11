import { createElement as h } from 'react';
import { TextArea } from '../../../sdk/src/ui/textarea/TextArea';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'textarea',
    title: 'TextArea',
    group: 'Inputs',
    description: 'A multi-line text box with the same look and error handling as Input. It can grow with its text between a row range. Accepts every native textarea attribute.',
    importLine: "import { TextArea } from '@cluaiz/sdk';",
    props: [
        { name: 'sizeVariant', type: "'sm' | 'default' | 'lg'", default: "'default'", description: 'Text size and padding.' },
        { name: 'error', type: 'string', description: 'Error text shown under the box; also sets aria-invalid.' },
        { name: 'autoResize', type: 'boolean', default: 'false', description: 'Grow and shrink with the text between minRows and maxRows.' },
        { name: 'minRows', type: 'number', default: 'rows, else 2', description: 'Smallest height in rows while autoResize is on.' },
        { name: 'maxRows', type: 'number', description: 'Largest height in rows while autoResize is on; past it the text scrolls.' },
        { name: 'wrapperClassName', type: 'string', description: 'Class for the outer wrapper div.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<TextArea placeholder="Write a note" rows={3} />',
            render: () => h(TextArea, { placeholder: 'Write a note', rows: 3 }),
        },
        {
            title: 'Auto resize',
            code: '<TextArea autoResize minRows={2} maxRows={6} placeholder="Type several lines" />',
            render: () => h(TextArea, { autoResize: true, minRows: 2, maxRows: 6, placeholder: 'Type several lines' }),
        },
        {
            title: 'Error',
            code: '<TextArea error="This field is required" />',
            render: () => h(TextArea, { error: 'This field is required' }),
        },
    ],
};

export default doc;
