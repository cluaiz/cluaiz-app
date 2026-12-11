import { createElement as h } from 'react';
import { useContextMenu } from '../../../sdk/src/ui/overlay/context-menu/useContextMenu';
import { ActionListMenu, type MenuAction } from '../../../sdk/src/ui/overlay/context-menu/ActionListMenu';
import { Copy, X } from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

const actions: MenuAction[] = [
    { id: 'copy', label: 'Copy', icon: Copy, hint: 'Ctrl+C' },
    { id: 'delete', label: 'Delete', icon: X, color: 'text-red-500', divider: true },
];

function Demo() {
    const menu = useContextMenu();
    return h('div', null,
        h('div', { onContextMenu: menu.openMenu, className: 'ui-card p-6 text-sm' }, 'Right-click here'),
        h(ActionListMenu, { x: menu.x, y: menu.y, isOpen: menu.isOpen, title: 'Message', actions, onAction: menu.closeMenu, onClose: menu.closeMenu }));
}

const doc: ComponentDoc = {
    id: 'context-menu',
    title: 'Context menu',
    group: 'Overlays',
    description: 'useContextMenu keeps the pointer position and open state for a right-click; ActionListMenu draws a titled list of actions at that point and closes on a click outside.',
    importLine: "import { useContextMenu, ActionListMenu, type MenuAction } from '@cluaiz/sdk';",
    props: [
        { name: 'x, y', type: 'number', description: 'Required. Menu position (from useContextMenu).' },
        { name: 'isOpen', type: 'boolean', description: 'Required. Shows the menu.' },
        { name: 'title', type: 'string', description: 'Required. Heading of the menu.' },
        { name: 'actions', type: 'MenuAction[]', description: 'Required. Rows: { id, label, icon, color?, divider?, disabled?, hint? }.' },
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
                "    { id: 'delete', label: 'Delete', icon: Lucide.X, color: 'text-red-500', divider: true },",
                '];',
                'const menu = useContextMenu();',
                '<div onContextMenu={menu.openMenu} className="ui-card p-6 text-sm">Right-click here</div>',
                '<ActionListMenu x={menu.x} y={menu.y} isOpen={menu.isOpen} title="Message" actions={actions}',
                '    onAction={menu.closeMenu} onClose={menu.closeMenu} />',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
