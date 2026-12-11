import { createElement as h, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../sdk/src/ui/overlay/Dialog';
import { Button } from '../../../sdk/src/ui/button/Button';
import type { ComponentDoc } from '../types';

function Demo() {
    const [open, setOpen] = useState(false);
    return h('div', null,
        h(Button, { onClick: () => setOpen(true) }, 'Open dialog'),
        h(Dialog, { open, onOpenChange: setOpen, children:
            h(DialogContent, null,
                h(DialogHeader, null, h(DialogTitle, null, 'Rename chat')),
                h('p', { className: 'text-sm p-4' }, 'Dialog body goes here.'),
                h(DialogFooter, null, h(Button, { onClick: () => setOpen(false) }, 'Done'))) }));
}

const doc: ComponentDoc = {
    id: 'dialog',
    title: 'Dialog',
    group: 'Overlays',
    description: 'A modal window portalled to the body over a dimmed overlay. It closes on an overlay click and joins the shared close stack, so closeTopDialog() (the App Escape shortcut) closes the newest one first. Build the window with DialogContent, DialogHeader, DialogTitle and DialogFooter.',
    importLine: "import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, closeTopDialog } from '@cluaiz/sdk';",
    props: [
        { name: 'open', type: 'boolean', description: 'Shows the dialog when true.' },
        { name: 'onOpenChange', type: '(open: boolean) => void', description: 'Called with false on an overlay click or closeTopDialog().' },
        { name: 'children', type: 'ReactNode', description: 'Usually one DialogContent.' },
        { name: 'className (parts)', type: 'string', description: 'DialogContent, DialogHeader, DialogTitle and DialogFooter each take children and an optional className.' },
    ],
    examples: [
        {
            title: 'Default',
            code: [
                'const [open, setOpen] = useState(false);',
                '<Button onClick={() => setOpen(true)}>Open dialog</Button>',
                '<Dialog open={open} onOpenChange={setOpen}>',
                '    <DialogContent>',
                '        <DialogHeader><DialogTitle>Rename chat</DialogTitle></DialogHeader>',
                '        <p className="text-sm p-4">Dialog body goes here.</p>',
                '        <DialogFooter><Button onClick={() => setOpen(false)}>Done</Button></DialogFooter>',
                '    </DialogContent>',
                '</Dialog>',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
