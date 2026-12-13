import { createElement as h, useEffect, useState } from 'react';
import { useContextMenu } from '@cluaiz/ui/hooks';
import { ActionListMenu, type MenuAction } from '@cluaiz/ui/menu';
import { Copy, Pencil, Pin, X } from '@cluaiz/ui/icon/lucide';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const actions: MenuAction[] = [
    { id: 'copy', label: 'Copy', icon: Copy, hint: 'Ctrl+C' },
    { id: 'delete', label: 'Delete', icon: X, danger: true, divider: true },
];

const fields: ControlField[] = [
    { name: 'title', kind: 'text', default: 'Message' },
    { name: 'showClose', kind: 'boolean', default: true },
    { name: 'showIcons', kind: 'boolean', default: true },
    { name: 'width', kind: 'range', min: 160, max: 320, step: 8, unit: 'px', default: 224 },
    { name: 'hints', kind: 'boolean', default: true },
    { name: 'divider', kind: 'boolean', default: true },
    { name: 'danger', kind: 'boolean', default: true },
    { name: 'disabledRow', kind: 'boolean', default: false },
];

function customActions(v: ControlValues): MenuAction[] {
    return [
        { id: 'copy', label: 'Copy', icon: Copy, hint: v.hints ? 'Ctrl+C' : undefined },
        { id: 'rename', label: 'Rename', icon: Pencil, hint: v.hints ? 'F2' : undefined, disabled: Boolean(v.disabledRow) },
        { id: 'pin', label: 'Pin', icon: Pin },
        { id: 'delete', label: 'Delete', icon: X, danger: Boolean(v.danger), divider: Boolean(v.divider), hint: v.hints ? 'Del' : undefined },
    ];
}

/** Customize preview: the menu stays open under the trigger box so every change shows at once. */
function CustomizeDemo({ values }: { values: ControlValues }) {
    const [box, setBox] = useState<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(true);
    const [, redraw] = useState(0);
    // The menu is fixed to the window: follow the box when the page scrolls or resizes.
    useEffect(() => {
        const move = () => redraw(n => n + 1);
        window.addEventListener('scroll', move, true);
        window.addEventListener('resize', move);
        return () => { window.removeEventListener('scroll', move, true); window.removeEventListener('resize', move); };
    }, []);
    const rect = box?.getBoundingClientRect();
    return h('div', { className: 'flex flex-col items-center gap-[var(--space-3)]' },
        h('div', { ref: setBox, onContextMenu: (e: MouseEvent) => { e.preventDefault(); setOpen(true); }, onClick: () => setOpen(true), className: 'ui-card p-xl text-base' }, 'Right-click or click here'),
        rect && h(ActionListMenu, {
            x: rect.right + 12, y: rect.top - 60, isOpen: open, title: String(values.title), actions: customActions(values),
            showClose: Boolean(values.showClose), showIcons: Boolean(values.showIcons), width: Number(values.width),
            onAction: () => {}, onClose: () => setOpen(false),
        }));
}

function Demo() {
    const menu = useContextMenu();
    return h('div', null,
        h('div', { onContextMenu: menu.openMenu, className: 'ui-card p-xl text-base' }, 'Right-click here'),
        h(ActionListMenu, { x: menu.x, y: menu.y, isOpen: menu.isOpen, title: 'Message', actions, onAction: menu.closeMenu, onClose: menu.closeMenu }));
}

const doc: ComponentDoc = {
    id: 'context-menu',
    title: 'Context menu',
    group: 'Overlays',
    description: 'useContextMenu keeps the pointer position and open state for a right-click; ActionListMenu draws a titled list of actions at that point and closes on a click outside, Escape or a chosen row. It has the Dropdown look: the floating surface (--radius-surface, solid border, --shadow-md) and Dropdown rows (--control-h-sm tall, --radius-surface-inner, hover --state-hover), and stays inside the window.',
    importLine: "import { useContextMenu } from '@cluaiz/ui/hooks';\nimport { ActionListMenu, type MenuAction } from '@cluaiz/ui/menu';",
    props: [
        { name: 'x, y', type: 'number', description: 'Required. Menu position (from useContextMenu).' },
        { name: 'isOpen', type: 'boolean', description: 'Required. Shows the menu.' },
        { name: 'title', type: 'string', description: 'Heading of the menu; empty for no header text.' },
        { name: 'actions', type: 'MenuAction[]', description: 'Required. Rows: { id, label, icon, danger?, color?, divider?, disabled?, hint? }.' },
        { name: 'showClose', type: 'boolean', default: 'true', description: 'Close button in the header.' },
        { name: 'showIcons', type: 'boolean', default: 'true', description: 'Icons of the rows.' },
        { name: 'width', type: 'number', default: '224', description: 'Panel width in px.' },
        { name: 'className', type: 'string', description: 'Extra classes on the panel.' },
        { name: 'onAction', type: '(id: string) => void', description: 'Required. A row was chosen.' },
        { name: 'onClose', type: '() => void', description: 'Required. Click outside or close.' },
        { name: 'useContextMenu()', type: '{ x, y, isOpen, data, openMenu(e, data?), closeMenu() }', description: 'Hook that tracks the right-click; openMenu prevents the native menu.' },
    ],
    examples: [
        {
            title: 'Right-click menu',
            code: [
                'const actions: MenuAction[] = [',
                "    { id: 'copy', label: 'Copy', icon: Lucide.Copy, hint: 'Ctrl+C' },",
                "    { id: 'delete', label: 'Delete', icon: Lucide.X, danger: true, divider: true },",
                '];',
                'const menu = useContextMenu();',
                '<div onContextMenu={menu.openMenu} className="ui-card p-xl text-base">Right-click here</div>',
                '<ActionListMenu x={menu.x} y={menu.y} isOpen={menu.isOpen} title="Message" actions={actions}',
                '    onAction={menu.closeMenu} onClose={menu.closeMenu} />',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
    controls: {
        fields,
        render: values => h(CustomizeDemo, { values }),
        code: values => [
            'const menu = useContextMenu();',
            '<div onContextMenu={menu.openMenu} className="ui-card p-xl text-base">Right-click here</div>',
            `<ActionListMenu x={menu.x} y={menu.y} isOpen={menu.isOpen}${jsxAttrs(fields.filter(f => ['title', 'showClose', 'showIcons', 'width'].includes(f.name)), values)}`,
            '    actions={actions} onAction={menu.closeMenu} onClose={menu.closeMenu} />',
        ].join('\n'),
    },
};

export default doc;
