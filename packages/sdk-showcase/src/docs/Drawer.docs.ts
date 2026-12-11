import { createElement as h, useState } from 'react';
import { Drawer } from '../../../sdk/src/ui/drawer/Drawer';
import { Button } from '../../../sdk/src/ui/button/Button';
import type { ComponentDoc } from '../types';

function Demo({ side }: { side: 'left' | 'right' | 'bottom' }) {
    const [open, setOpen] = useState(false);
    return h('div', null,
        h(Button, { variant: 'outline', onClick: () => setOpen(true) }, `Open ${side}`),
        h(Drawer, { open, onClose: () => setOpen(false), side, title: 'Settings' }, h('p', { className: 'text-sm' }, 'Drawer content.')));
}

const doc: ComponentDoc = {
    id: 'drawer',
    title: 'Drawer',
    group: 'Overlays',
    description: 'A panel that slides in from the left, right or bottom edge over a dimmed overlay. It shares the Dialog close stack, closes on Escape and on an overlay click, traps Tab focus inside, and returns focus to the opener. With Reduce motion on it appears without sliding.',
    importLine: "import { Drawer } from '@cluaiz/sdk';",
    props: [
        { name: 'open', type: 'boolean', description: 'Required. Shows the panel.' },
        { name: 'onClose', type: '() => void', description: 'Required. Escape, overlay click or close button.' },
        { name: 'side', type: "'left' | 'right' | 'bottom'", default: "'right'", description: 'Edge the panel comes from.' },
        { name: 'title', type: 'ReactNode', description: 'Heading; also the accessible name of the panel.' },
        { name: 'aria-label', type: 'string', description: 'Accessible name when there is no visible title.' },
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
                '    <p className="text-sm">Drawer content.</p>',
                '</Drawer>',
                '// The same with side="left" and side="bottom".',
            ].join('\n'),
            render: () => [h(Demo, { key: 1, side: 'right' }), h(Demo, { key: 2, side: 'left' }), h(Demo, { key: 3, side: 'bottom' })],
        },
    ],
};

export default doc;
