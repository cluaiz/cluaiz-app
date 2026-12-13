import { createElement as h, useState } from 'react';
import { Sidebar } from '@cluaiz/ui/layout';
import type { SidebarProps } from '@cluaiz/ui/layout';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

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

/** The page next to the sidebar shows the live width, so a drag on the handle can be read. */
function Page({ width, collapsed }: { width: number; collapsed: boolean }) {
    return h('div', { className: 'flex flex-1 min-w-0 flex-col items-center justify-center gap-xs bg-[var(--bg-primary)] text-sm text-[var(--text-secondary)]' },
        h('span', null, collapsed ? 'Collapsed: 52px rail' : `Sidebar width: ${width}px`),
        h('span', { className: 'text-xs text-[var(--text-muted)]' }, 'Drag the sidebar edge, or focus it and press the arrow keys. Double click resets.'));
}

/** Holds the active item, the collapsed state and the width, as an app would. */
function Demo({ startCollapsed = false, side = 'left', resizable = true, minWidth, maxWidth }: {
    startCollapsed?: boolean; side?: 'left' | 'right'; resizable?: boolean; minWidth?: number; maxWidth?: number;
}) {
    const [active, setActive] = useState('chat');
    const [collapsed, setCollapsed] = useState(startCollapsed);
    const [width, setWidth] = useState(280);
    const bar = h(Sidebar, { sections: SECTIONS, activeId: active, onSelect: setActive, collapsed, onCollapsedChange: setCollapsed, side,
        resizable, width, onWidthChange: setWidth, minWidth, maxWidth });
    const page = h(Page, { width, collapsed });
    return h('div', { className: 'flex h-80 w-full overflow-hidden rounded-lg border border-[var(--border-color)]' },
        ...(side === 'left' ? [bar, page] : [page, bar]));
}

function Saved() {
    const [active, setActive] = useState('chat');
    const [collapsed, setCollapsed] = useState(false);
    return h('div', { className: 'flex h-80 w-full overflow-hidden rounded-lg border border-[var(--border-color)]' },
        h(Sidebar, { sections: SECTIONS, activeId: active, onSelect: setActive, collapsed, onCollapsedChange: setCollapsed, storageKey: 'cluaiz-showcase.sidebar-width' }),
        h('div', { className: 'flex-1 bg-[var(--bg-primary)]' }));
}

const fields: ControlField[] = [
    { name: 'resizable', kind: 'boolean', default: true },
    { name: 'collapsed', kind: 'boolean', default: false },
    { name: 'side', kind: 'select', options: ['left', 'right'], default: 'left' },
    { name: 'minWidth', kind: 'range', min: 200, max: 320, step: 10, unit: 'px', default: 260 },
    { name: 'maxWidth', kind: 'range', min: 320, max: 600, step: 10, unit: 'px', default: 480 },
    { name: 'badges', kind: 'boolean', default: true },
];

function CustomDemo({ values, set }: { values: ControlValues; set: (next: ControlValues) => void }) {
    const [active, setActive] = useState('chat');
    const [width, setWidth] = useState(300);
    const collapsed = Boolean(values.collapsed);
    const sections = values.badges ? SECTIONS : SECTIONS.map(sec => ({ ...sec, items: sec.items.map(({ badge, ...item }) => item) }));
    const bar = h(Sidebar, {
        sections, activeId: active, onSelect: setActive, collapsed, onCollapsedChange: (next: boolean) => set({ ...values, collapsed: next }),
        side: values.side as 'left' | 'right', resizable: Boolean(values.resizable), width, onWidthChange: setWidth,
        minWidth: Number(values.minWidth), maxWidth: Number(values.maxWidth),
    });
    const page = h(Page, { width: Math.min(Number(values.maxWidth), Math.max(Number(values.minWidth), width)), collapsed });
    return h('div', { className: 'flex h-96 w-full overflow-hidden rounded-lg border border-[var(--border-color)]' },
        ...(values.side === 'left' ? [bar, page] : [page, bar]));
}

function customCode(values: ControlValues): string {
    const attrs = [
        values.side !== 'left' ? ` side="${values.side}"` : '',
        values.resizable ? '' : ' resizable={false}',
        values.resizable && values.minWidth !== 260 ? ` minWidth={${values.minWidth}}` : '',
        values.resizable ? ` maxWidth={${values.maxWidth}}` : '',
        values.resizable ? '\n  width={width} onWidthChange={setWidth}' : '',
    ].join('');
    return CODE + `const [width, setWidth] = useState(300);\n\n<Sidebar sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed}${attrs} />`;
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
    description: "App navigation with sections, icons, badges, nested items, a collapsed icon rail and arrow-key movement. Resizable by default with the App sidebar's own handle: drag its inner edge.",
    importLine: "import { Sidebar } from '@cluaiz/ui/layout';\nimport { Lucide } from '@cluaiz/ui/icon';",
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
        { name: 'resizable', type: 'boolean', default: 'true', description: "Drag handle on the inner edge, the App sidebar's own: an 8px zone on the border with an accent line on hover and drag. Also a keyboard separator (Arrow keys 16px, Home / End, double click resets)." },
        { name: 'width', type: 'number', description: 'Controlled width in px while expanded.' },
        { name: 'defaultWidth', type: 'number', default: '352', description: 'Uncontrolled start width, and the width a double click returns to.' },
        { name: 'minWidth', type: 'number', default: '260', description: "Narrowest width in px (the App's minimum)." },
        { name: 'maxWidth', type: 'number', default: '0.3', description: "Widest width: px, or a fraction of the window (0.3 = 30%, the App's maximum)." },
        { name: 'onWidthChange', type: '(width: number) => void', description: 'Called while dragging and on keyboard moves.' },
        { name: 'storageKey', type: 'string', description: 'Saves an uncontrolled width to localStorage under this key and reads it back on the next mount.' },
        { name: 'resizeLabel', type: 'string', default: "'Resize sidebar'", description: 'Accessible name of the handle.' },
    ],
    examples: [
        {
            title: 'Resizable (default)',
            description: 'Drag the edge between the sidebar and the page. The width stays between 260px and 30% of the window.',
            code: CODE + 'const [width, setWidth] = useState(280);\n\n<Sidebar sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed}\n  width={width} onWidthChange={setWidth} />',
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
        {
            title: 'Saved width',
            description: 'Uncontrolled: the sidebar keeps its own width and saves it under storageKey, so it comes back after a reload.',
            code: '<Sidebar sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed} storageKey="my-app.sidebar-width" />',
            render: () => h(Saved),
        },
        {
            title: 'Fixed width',
            code: '<Sidebar resizable={false} sections={sections} activeId={active} onSelect={setActive}\n  collapsed={collapsed} onCollapsedChange={setCollapsed} />',
            render: () => h(Demo, { resizable: false }),
        },
    ],
    controls: { fields, render: (values, set) => h(CustomDemo, { values, set }), code: customCode },
};

export default doc;
