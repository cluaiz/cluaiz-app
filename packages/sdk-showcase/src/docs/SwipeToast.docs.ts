import { createElement as h, useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';
import SwipeToast from '../../../sdk/src/ui/feedback/toast/SwipeToast';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'title', kind: 'text', default: 'Model downloaded' },
    { name: 'description', kind: 'text', default: 'qwen3-4b is ready to load.' },
    { name: 'actionLabel', kind: 'text', default: 'Load' },
    { name: 'fuse', kind: 'select', options: ['bottom', 'top', 'none'], default: 'bottom' },
    { name: 'duration', kind: 'range', min: 1000, max: 10000, step: 500, unit: 'ms', default: 5000 },
    { name: 'pauseOnHover', kind: 'boolean', default: true },
    { name: 'closeButton', kind: 'boolean', default: true },
    { name: 'dismissible', kind: 'boolean', default: true },
];

function Demo({ values }: { values: ControlValues }) {
    const [open, setOpen] = useState(true);
    const [reason, setReason] = useState('');
    return h('div', { className: 'flex min-h-[10rem] flex-col items-center gap-[var(--sc-s3)]' },
        h(SwipeToast, { ...values, inline: true, open, onAction: () => {}, onClose: (r: string) => { setOpen(false); setReason(r); } }),
        !open && h(Button, { size: 'sm', onClick: () => setOpen(true) }, `Show again (closed by ${reason})`));
}

const doc: ComponentDoc = {
    id: 'swipe-toast',
    title: 'SwipeToast',
    group: 'Overlays',
    description: 'One toast you can swipe away. A fuse line shows the time left, hover pauses it, and onClose tells you why it closed: timeout, swipe, action, close, escape or programmatic.',
    importLine: "import { useState } from 'react';\nimport { SwipeToast } from '@cluaiz/sdk';",
    props: [
        { name: 'title / description / icon', type: 'ReactNode', description: 'Content.' },
        { name: 'actionLabel / onAction', type: 'ReactNode / () => void', description: 'Optional action button; it closes with reason "action".' },
        { name: 'open', type: 'boolean', description: 'Shown while true.' },
        { name: 'onClose', type: '(reason: SwipeToastCloseReason) => void', description: 'Called once with why it closed.' },
        { name: 'duration', type: 'number', description: 'Ms before it closes by itself.' },
        { name: 'fuse', type: "'bottom' | 'top' | 'none'", description: 'Where the time-left line draws.' },
        { name: 'pauseOnHover / closeButton / dismissible', type: 'boolean', description: 'Hover pause, X button, swipe to close.' },
        { name: 'inline', type: 'boolean', description: 'Draw in place instead of fixed on screen.' },
        { name: 'background / color / fuseColor', type: 'string', description: 'CSS colours; theme variables work.' },
        { name: 'width / radius / slideMs / settleBounce / swipeDistance', type: 'number', description: 'Size and motion tuning.' },
    ],
    examples: [],
    controls: {
        fields,
        render: values => h(Demo, { key: JSON.stringify(values), values }),
        code: values => `const [open, setOpen] = useState(true);\n<SwipeToast open={open} onClose={reason => setOpen(false)} onAction={() => {}}${jsxAttrs(fields, values)} />`,
    },
};

export default doc;
