import { createElement as h, useRef, useState } from 'react';
import { ActionDropdown, ActionDropdownItem } from '../../../sdk/src/ui/select/ActionDropdown';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Copy, Sparkles, X } from '../../../sdk/src/icons/lucide';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'align', kind: 'select', options: ['left', 'right'], default: 'right' },
    { name: 'floating', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [open, setOpen] = useState(false);
    const [last, setLast] = useState('none');
    const triggerRef = useRef<HTMLButtonElement>(null);
    const pick = (name: string) => () => { setLast(name); setOpen(false); };
    return h('div', { className: 'flex items-center gap-3' },
        h('div', { className: 'relative' },
            h(Button, { ref: triggerRef, variant: 'outline', size: 'sm', onClick: () => setOpen(!open) }, 'Actions'),
            h(ActionDropdown, {
                isOpen: open, onClose: () => setOpen(false), triggerRef, ...values, children: [
                    h(ActionDropdownItem, { key: 's', icon: h(Sparkles, { size: 14 }), active: true, onClick: pick('Summarize'), children: 'Summarize' }),
                    h(ActionDropdownItem, { key: 'c', icon: h(Copy, { size: 14 }), onClick: pick('Copy'), children: 'Copy' }),
                    h(ActionDropdownItem, { key: 'd', icon: h(X, { size: 14 }), danger: true, onClick: pick('Delete'), children: 'Delete' }),
                ],
            })),
        h('span', { className: 'text-xs text-[var(--text-secondary)]' }, `Last action: ${last}`));
}

const USAGE = (attrs: string) => `const [open, setOpen] = useState(false);
const triggerRef = useRef<HTMLButtonElement>(null);
<div className="relative">
    <Button ref={triggerRef} variant="outline" size="sm" onClick={() => setOpen(!open)}>Actions</Button>
    <ActionDropdown isOpen={open} onClose={() => setOpen(false)} triggerRef={triggerRef}${attrs}>
        <ActionDropdownItem icon={<Lucide.Sparkles size={14} />} active onClick={summarize}>Summarize</ActionDropdownItem>
        <ActionDropdownItem icon={<Lucide.Copy size={14} />} onClick={copy}>Copy</ActionDropdownItem>
        <ActionDropdownItem icon={<Lucide.X size={14} />} danger onClick={remove}>Delete</ActionDropdownItem>
    </ActionDropdown>
</div>`;

const doc: ComponentDoc = {
    id: 'action-dropdown',
    title: 'ActionDropdown',
    group: 'Overlays',
    description: 'A menu of actions under a trigger you draw yourself. It closes on Escape and on a click outside the menu and the trigger. ActionDropdownItem is one row.',
    importLine: "import { ActionDropdown, ActionDropdownItem } from '@cluaiz/sdk';",
    props: [
        { name: 'isOpen', type: 'boolean', description: 'Required. Shows the menu.' },
        { name: 'onClose', type: '() => void', description: 'Required. Escape, a click outside or a scroll outside.' },
        { name: 'children', type: 'ReactNode', description: 'Required. The rows, usually ActionDropdownItem.' },
        { name: 'align', type: "'left' | 'right'", default: "'right'", description: 'Which trigger edge the menu lines up with.' },
        { name: 'floating', type: 'boolean', default: 'false', description: 'Draws the menu in a portal with fixed coordinates, so a clipped parent cannot cut it; flips up near the bottom.' },
        { name: 'triggerRef', type: 'RefObject<HTMLElement>', description: 'The trigger: a click on it does not count as outside, and floating places the menu at it.' },
        { name: 'className', type: 'string', description: 'Classes on the menu.' },
        { name: 'icon (item)', type: 'ReactNode', description: 'Icon before the label; it animates on hover.' },
        { name: 'active (item)', type: 'boolean', default: 'false', description: 'Accent look for the current choice.' },
        { name: 'danger (item)', type: 'boolean', default: 'false', description: 'Red look for a destructive action.' },
        { name: '...button props (item)', type: 'ButtonHTMLAttributes', description: 'onClick, disabled and other native button attributes.' },
    ],
    examples: [{ title: 'Actions menu', code: USAGE(''), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
