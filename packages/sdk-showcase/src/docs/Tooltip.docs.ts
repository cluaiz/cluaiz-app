import { createElement as h } from 'react';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'title', kind: 'text', default: 'Save' },
    { name: 'subtitle', kind: 'text', default: 'Ctrl+S' },
    { name: 'position', kind: 'select', options: ['top', 'bottom', 'bottom-end', 'left', 'right'], default: 'top' },
    { name: 'delay', kind: 'range', min: 0, max: 1500, step: 50, unit: 'ms', default: 0 },
    { name: 'offset', kind: 'range', min: 0, max: 24, step: 1, unit: 'px', default: 8 },
    { name: 'arrow', kind: 'boolean', default: true },
    { name: 'disabled', kind: 'boolean', default: false },
    { name: 'label', kind: 'text', default: 'Hover me' },
];

const doc: ComponentDoc = {
    id: 'tooltip',
    title: 'Tooltip',
    group: 'Overlays',
    description: 'A hover label with an optional second line, drawn in a portal and kept inside the window. It flips to the other side when there is no room and has the look of every floating surface (--radius-surface, solid border, --shadow-md) on --bg-tertiary.',
    importLine: "import { Tooltip } from '@cluaiz/ui/feedback';",
    props: [
        { name: 'title', type: 'string', description: 'Required. Main text.' },
        { name: 'subtitle', type: 'string', description: 'Second, muted line (for example a shortcut).' },
        { name: 'position', type: "'top' | 'bottom' | 'bottom-end' | 'left' | 'right'", default: "'top'", description: 'Preferred side; it flips when there is no room. bottom-end lines up the right edges.' },
        { name: 'delay', type: 'number', default: '0', description: 'Ms the pointer rests on the trigger before the tooltip shows.' },
        { name: 'offset', type: 'number', default: '8', description: 'Px between the trigger and the tooltip.' },
        { name: 'arrow', type: 'boolean', default: 'true', description: 'Draws the small arrow that points at the trigger.' },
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
                '<Tooltip title="Left" position="left"><Button variant="outline">Left</Button></Tooltip>',
                '<Tooltip title="Right" position="right"><Button variant="outline">Right</Button></Tooltip>',
            ].join('\n'),
            render: () => (['top', 'bottom', 'left', 'right'] as const).map(p =>
                h(Tooltip, { key: p, title: p[0].toUpperCase() + p.slice(1), position: p, children: h(Button, { variant: 'outline' }, p[0].toUpperCase() + p.slice(1)) })),
        },
    ],
    controls: {
        fields,
        render: values => h(Tooltip, { ...changedProps(fields, values, ['label']), title: String(values.title), children: h(Button, { variant: 'outline' }, String(values.label)) }),
        code: values => `<Tooltip${jsxAttrs(fields, values, ['label'])}>\n    <Button variant="outline">${values.label}</Button>\n</Tooltip>`,
    },
};

export default doc;
