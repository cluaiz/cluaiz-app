import { createElement as h, useState } from 'react';
import { Drawer, type DrawerProps } from '@cluaiz/ui/overlay';
import { Button } from '@cluaiz/ui/button';
import { changedProps, jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

type Side = NonNullable<DrawerProps['side']>;

function Demo({ side, size }: { side: Side; size?: DrawerProps['size'] }) {
    const [open, setOpen] = useState(false);
    return h('div', null,
        h(Button, { variant: 'outline', onClick: () => setOpen(true) }, size ? `Open ${size}` : `Open ${side}`),
        h(Drawer, { open, onClose: () => setOpen(false), side, size, title: 'Settings' }, h('p', { className: 'text-base' }, 'Drawer content.')));
}

const fields: ControlField[] = [
    { name: 'side', kind: 'select', options: ['right', 'left', 'top', 'bottom'], default: 'right' },
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg', 'full'], default: 'md' },
    { name: 'title', kind: 'text', default: 'Settings' },
    { name: 'showClose', kind: 'boolean', default: true },
    { name: 'dismissible', kind: 'boolean', default: true },
    { name: 'closeLabel', kind: 'text', default: 'Close' },
    { name: 'content', kind: 'text', default: 'Drawer content.' },
];

function CustomizeDemo({ values }: { values: ControlValues }) {
    const [open, setOpen] = useState(false);
    const props = changedProps(fields, values, ['content']) as Partial<DrawerProps>;
    return h('div', null,
        h(Button, { variant: 'outline', onClick: () => setOpen(true) }, 'Open drawer'),
        h(Drawer, { ...props, open, onClose: () => setOpen(false) },
            h('div', { className: 'flex flex-col gap-[var(--space-3)]' },
                h('p', { className: 'text-base' }, String(values.content)),
                values.dismissible === false || values.showClose === false
                    ? h(Button, { variant: 'outline', size: 'sm', onClick: () => setOpen(false) }, 'Close drawer')
                    : null)));
}

const doc: ComponentDoc = {
    id: 'drawer',
    title: 'Drawer',
    group: 'Overlays',
    description: 'A floating panel that slides in from the left, right, top or bottom edge over a dimmed overlay. It keeps a gap (--drawer-gap) from every window edge, starts below the desktop title bar (--overlay-top) and uses the radius of every floating surface (--radius-surface). It shares the Dialog close stack, closes on Escape and on an overlay click, traps Tab focus inside, and returns focus to the opener. With Reduce motion on it appears without sliding.',
    importLine: "import { Drawer } from '@cluaiz/ui/overlay';",
    props: [
        { name: 'open', type: 'boolean', description: 'Required. Shows the panel.' },
        { name: 'onClose', type: '() => void', description: 'Required. Escape, overlay click or close button.' },
        { name: 'side', type: "'left' | 'right' | 'top' | 'bottom'", default: "'right'", description: 'Edge the panel comes from.' },
        { name: 'size', type: "'sm' | 'md' | 'lg' | 'full'", default: "'md'", description: 'Width of a left or right drawer (20, 24, 32rem), height of a top or bottom one (16rem, 24rem, 70% of the window); full fills the free area.' },
        { name: 'title', type: 'ReactNode', description: 'Heading; also the accessible name of the panel.' },
        { name: 'aria-label', type: 'string', description: 'Accessible name when there is no visible title.' },
        { name: 'showClose', type: 'boolean', default: 'true', description: 'Shows the close button in the header.' },
        { name: 'dismissible', type: 'boolean', default: 'true', description: 'Escape and an overlay click close the drawer. With false only your own button closes it.' },
        { name: 'closeLabel', type: 'string', default: "'Close'", description: 'Label of the close button.' },
        { name: 'className', type: 'string', description: 'Extra classes on the panel, for example a width.' },
        { name: 'children', type: 'ReactNode', description: 'Panel content.' },
    ],
    examples: [
        {
            title: 'Sides',
            code: [
                'const [open, setOpen] = useState(false);',
                '<Button variant="outline" onClick={() => setOpen(true)}>Open right</Button>',
                '<Drawer open={open} onClose={() => setOpen(false)} side="right" title="Settings">',
                '    <p className="text-base">Drawer content.</p>',
                '</Drawer>',
                '// The same with side="left", side="top" and side="bottom".',
            ].join('\n'),
            render: () => (['right', 'left', 'top', 'bottom'] as const).map(side => h(Demo, { key: side, side })),
        },
        {
            title: 'Sizes',
            code: '<Drawer open={open} onClose={close} side="bottom" size="sm" title="Settings">...</Drawer>\n// size: sm, md (default), lg, full',
            render: () => (['sm', 'md', 'lg', 'full'] as const).map(size => h(Demo, { key: size, side: 'bottom', size })),
        },
    ],
    controls: {
        fields,
        render: values => h(CustomizeDemo, { values }),
        code: values => [
            'const [open, setOpen] = useState(false);',
            '<Button variant="outline" onClick={() => setOpen(true)}>Open drawer</Button>',
            `<Drawer open={open} onClose={() => setOpen(false)}${jsxAttrs(fields, values, ['content'])}>`,
            `    <p className="text-base">${values.content}</p>`,
            '</Drawer>',
        ].join('\n'),
    },
};

export default doc;
