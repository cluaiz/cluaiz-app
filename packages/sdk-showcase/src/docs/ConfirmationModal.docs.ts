import { createElement as h, useState } from 'react';
import { ConfirmationModal } from '../../../sdk/src/ui/overlay/ConfirmationModal';
import { Button } from '../../../sdk/src/ui/button/Button';
import type { ComponentDoc } from '../types';

function Demo({ destructive }: { destructive?: boolean }) {
    const [open, setOpen] = useState(false);
    return h('div', null,
        h(Button, { variant: destructive ? 'destructive' : 'default', onClick: () => setOpen(true) }, destructive ? 'Delete chat' : 'Continue'),
        h(ConfirmationModal, destructive
            ? { open, title: 'Delete chat?', message: 'This removes the chat and its messages.', confirmText: 'Delete', isDestructive: true, onConfirm: () => setOpen(false), onCancel: () => setOpen(false) }
            : { open, title: 'Continue?', message: 'The model will be loaded now.', onConfirm: () => setOpen(false), onCancel: () => setOpen(false) }));
}

const doc: ComponentDoc = {
    id: 'confirmation-modal',
    title: 'ConfirmationModal',
    group: 'Overlays',
    description: 'A ready-made Dialog that asks the user to confirm or cancel one action, with an info or warning icon.',
    importLine: "import { ConfirmationModal } from '@cluaiz/sdk';",
    props: [
        { name: 'open', type: 'boolean', description: 'Required. Shows the modal.' },
        { name: 'title', type: 'string', description: 'Required. Heading.' },
        { name: 'message', type: 'string', description: 'Required. Body text.' },
        { name: 'onConfirm', type: '() => void', description: 'Required. Confirm button clicked.' },
        { name: 'onCancel', type: '() => void', description: 'Required. Cancel button or overlay clicked.' },
        { name: 'confirmText', type: 'string', default: "'Confirm'", description: 'Confirm button label.' },
        { name: 'cancelText', type: 'string', default: "'Cancel'", description: 'Cancel button label.' },
        { name: 'isDestructive', type: 'boolean', default: 'false', description: 'Warning icon and destructive confirm button.' },
    ],
    examples: [
        {
            title: 'Default',
            code: [
                'const [open, setOpen] = useState(false);',
                '<Button onClick={() => setOpen(true)}>Continue</Button>',
                '<ConfirmationModal open={open} title="Continue?" message="The model will be loaded now."',
                '    onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)} />',
            ].join('\n'),
            render: () => h(Demo),
        },
        {
            title: 'Destructive',
            code: [
                '<Button variant="destructive" onClick={() => setOpen(true)}>Delete chat</Button>',
                '<ConfirmationModal open={open} title="Delete chat?" message="This removes the chat and its messages."',
                '    confirmText="Delete" isDestructive onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)} />',
            ].join('\n'),
            render: () => h(Demo, { destructive: true }),
        },
    ],
};

export default doc;
