import { createElement as h } from 'react';
import { Tooltip } from '../../../sdk/src/ui/display/Tooltip';
import { Button } from '../../../sdk/src/ui/button/Button';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'tooltip',
    title: 'Tooltip',
    group: 'Overlays',
    description: 'A hover label with an optional second line, drawn in a portal and kept inside the window.',
    importLine: "import { Tooltip } from '@cluaiz/sdk';",
    props: [
        { name: 'title', type: 'string', description: 'Required. Main text.' },
        { name: 'subtitle', type: 'string', description: 'Second, muted line (for example a shortcut).' },
        { name: 'position', type: "'top' | 'bottom' | 'bottom-end' | 'left' | 'right'", default: "'top'", description: 'Preferred side; it flips when there is no room.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns the tooltip off.' },
        { name: 'className', type: 'string', description: 'Class for the trigger wrapper.' },
        { name: 'children', type: 'ReactNode', description: 'Required. The element that shows the tooltip on hover.' },
    ],
    examples: [
        {
            title: 'Default',
            code: '<Tooltip title="Save" subtitle="Ctrl+S">\n    <Button>Hover me</Button>\n</Tooltip>',
            render: () => h(Tooltip, { title: 'Save', subtitle: 'Ctrl+S', children: h(Button, null, 'Hover me') }),
        },
        {
            title: 'Positions',
            code: [
                '<Tooltip title="Top" position="top"><Button variant="outline">Top</Button></Tooltip>',
                '<Tooltip title="Bottom" position="bottom"><Button variant="outline">Bottom</Button></Tooltip>',
                '<Tooltip title="Right" position="right"><Button variant="outline">Right</Button></Tooltip>',
            ].join('\n'),
            render: () => (['top', 'bottom', 'right'] as const).map(p =>
                h(Tooltip, { key: p, title: p[0].toUpperCase() + p.slice(1), position: p, children: h(Button, { variant: 'outline' }, p[0].toUpperCase() + p.slice(1)) })),
        },
    ],
};

export default doc;
