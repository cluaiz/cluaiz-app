import { createElement as h, useState } from 'react';
import { Sidebar } from '../../../sdk/src/layout/sidebar/Sidebar';
import type { SidebarProps } from '../../../sdk/src/layout/sidebar/Sidebar';
import * as Lucide from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

const SECTIONS: SidebarProps['sections'] = [
    {
        id: 'main',
        title: 'Workspace',
        items: [
            { id: 'chat', label: 'Chat', icon: Lucide.Send },
            { id: 'starred', label: 'Starred', icon: Lucide.Star, badge: 3 },
            { id: 'themes', label: 'Themes', icon: Lucide.Palette, children: [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }] },
        ],
    },
];

/** Holds the active item and the collapsed state, as an app would. */
function Demo({ startCollapsed = false, side = 'left' }: { startCollapsed?: boolean; side?: 'left' | 'right' }) {
    const [active, setActive] = useState('chat');
    const [collapsed, setCollapsed] = useState(startCollapsed);
    return h('div', { className: 'flex h-80 w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-color)]' },
        side === 'right' && h('div', { className: 'flex-1' }),
        h(Sidebar, { sections: SECTIONS, activeId: active, onSelect: setActive, collapsed, onCollapsedChange: setCollapsed, side }),
        side === 'left' && h('div', { className: 'flex-1' }),
    );
}

const CODE = `const sections = [
  {
    id: 'main',
    title: 'Workspace',
    items: [
      { id: 'chat', label: 'Chat', icon: Lucide.Send },
      { id: 'starred', label: 'Starred', icon: Lucide.Star, badge: 3 },
      { id: 'themes', label: 'Themes', icon: Lucide.Palette,
        children: [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }] },
    ],
  },
];
const [active, setActive] = useState('chat');
const [collapsed, setCollapsed] = useState(false);
`;

const doc: ComponentDoc = {
    id: 'sidebar',
    title: 'Sidebar',
    group: 'Layout',
    description: 'App navigation with sections, icons, badges, nested items, a collapsed icon rail and arrow-key movement.',
    importLine: "import { Sidebar, Lucide } from '@cluaiz/sdk';",
    props: [
        { name: 'sections', type: 'SidebarSection[]', description: 'Groups of items: { id, title?, items }.' },
        { name: 'activeId', type: 'string | null', default: 'null', description: 'Id of the current item.' },
        { name: 'onSelect', type: '(id: string) => void', description: 'Called when an item is chosen.' },
        { name: 'collapsed', type: 'boolean', description: 'Show only the icon rail.' },
        { name: 'onCollapsedChange', type: '(collapsed: boolean) => void', description: 'Called by the collapse button. Leave it out to hide that button.' },
        { name: 'header', type: 'ReactNode', description: 'Content at the top, such as a logo.' },
        { name: 'footer', type: 'ReactNode', description: 'Content at the bottom, such as a settings button.' },
        { name: 'side', type: "'left' | 'right'", default: "'left'", description: 'Window edge the sidebar sits on.' },
        { name: 'aria-label', type: 'string', default: "'Sidebar'", description: 'Name of the navigation landmark.' },
        { name: 'collapseLabel', type: 'string', default: "'Close Sidebar'", description: 'Collapse button label when expanded.' },
        { name: 'expandLabel', type: 'string', default: "'Open Sidebar'", description: 'Collapse button label when collapsed.' },
        { name: 'className', type: 'string', description: 'Extra classes on the sidebar.' },
    ],
    examples: [
        {
            title: 'Default',
            code: CODE + '\n<Sidebar sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed} />',
            render: () => h(Demo),
        },
        {
            title: 'Collapsed rail',
            code: '<Sidebar sections={sections} activeId={active} onSelect={setActive}\n  collapsed onCollapsedChange={setCollapsed} />',
            render: () => h(Demo, { startCollapsed: true }),
        },
        {
            title: 'Right side',
            code: '<Sidebar side="right" sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed} />',
            render: () => h(Demo, { side: 'right' }),
        },
    ],
};

export default doc;
