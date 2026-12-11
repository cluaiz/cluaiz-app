import { createElement as h } from 'react';
import { ResizableDivider } from '../../../sdk/src/layout/panel/ResizableDivider';
import { Columns3 } from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'resizable-divider',
    title: 'ResizableDivider',
    group: 'Layout',
    description: 'The drag handle between two panes. The caller handles the drag from onMouseDown; SplitView uses it this way. Other div attributes (role, tabIndex, aria-value*, onKeyDown) pass to the handle.',
    importLine: "import { ResizableDivider } from '@cluaiz/sdk';",
    props: [
        { name: 'onMouseDown', type: '(e: MouseEvent) => void', description: 'Required. Starts the drag.' },
        { name: 'orientation', type: "'vertical' | 'horizontal'", default: "'vertical'", description: 'Vertical line between side-by-side panes, horizontal between stacked panes.' },
        { name: 'centerAction', type: '{ icon: ReactNode; tooltip: string; onClick: (e) => void }', description: 'Button shown on the divider on hover.' },
        { name: 'title', type: 'string', default: "'Drag to resize'", description: 'Hover text when there is no centerAction.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'With center action',
            code: [
                '<div className="flex h-40">',
                '    <div className="flex-1">Left</div>',
                '    <ResizableDivider onMouseDown={startDrag}',
                "        centerAction={{ icon: <Lucide.Columns3 size={12} />, tooltip: 'Swap layout', onClick: () => {} }} />",
                '    <div className="flex-1">Right</div>',
                '</div>',
            ].join('\n'),
            render: () => h('div', { className: 'flex h-40 w-full border border-[var(--border-color)] rounded' },
                h('div', { className: 'flex-1 p-2 text-sm' }, 'Left'),
                h(ResizableDivider, { onMouseDown: () => {}, centerAction: { icon: h(Columns3, { size: 12 }), tooltip: 'Swap layout', onClick: () => {} } }),
                h('div', { className: 'flex-1 p-2 text-sm' }, 'Right')),
        },
    ],
};

export default doc;
