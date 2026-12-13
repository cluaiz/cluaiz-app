import { createElement as h, useRef, useState } from 'react';
import { ResizableDivider } from '@cluaiz/ui/layout';
// The App's own swap icon: the animated ArrowLeftRight that the chat split and the Library split put on their divider.
import { ArrowLeftRight } from '@cluaiz/ui/icon';
import type { ComponentDoc } from '../types';

const MIN = 20;

/** The App's split (src/features/chat/components/ChatSplitSidePane.tsx): drag the divider, click the swap button. */
function SplitDemo({ withSwap = true }: { withSwap?: boolean }) {
    const box = useRef<HTMLDivElement>(null);
    const [left, setLeft] = useState(50);
    const [swapped, setSwapped] = useState(false);
    const startDrag = (event: React.MouseEvent) => {
        event.preventDefault();
        const rect = box.current?.getBoundingClientRect();
        if (!rect) return;
        const move = (e: MouseEvent) => setLeft(Math.min(100 - MIN, Math.max(MIN, ((e.clientX - rect.left) / rect.width) * 100)));
        const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.body.style.cursor = ''; };
        document.body.style.cursor = 'col-resize';
        document.addEventListener('mousemove', move);
        document.addEventListener('mouseup', up);
    };
    const pane = (name: string, bg: string, width: number) => h('div', {
        key: name, className: `flex min-w-0 items-center justify-center text-sm text-[var(--text-secondary)] ${bg}`, style: { width: `${width}%` },
    }, `${name} ${Math.round(width)}%`);
    const panes = [pane('Chat', 'bg-[var(--bg-primary)]', left), pane('Workspace', 'bg-[var(--bg-secondary)]', 100 - left)];
    if (swapped) panes.reverse();
    return h('div', { ref: box, className: 'flex h-56 w-full overflow-hidden rounded-lg border border-[var(--border-color)]' },
        panes[0],
        h(ResizableDivider, {
            onMouseDown: startDrag,
            centerAction: withSwap ? {
                icon: h(ArrowLeftRight, { className: 'w-3.5 h-3.5' }),
                tooltip: swapped ? 'Swap Layout (Chat on Left)' : 'Swap Layout (Chat on Right)',
                onClick: () => setSwapped(v => !v),
            } : undefined,
        }),
        panes[1]);
}

const doc: ComponentDoc = {
    id: 'resizable-divider',
    title: 'ResizableDivider',
    group: 'Layout',
    description: "The drag handle between two panes, the one the App puts between the chat and the workspace and in the Library split, with the App's own swap button (the animated ArrowLeftRight). The caller handles the drag from onMouseDown; SplitView uses it this way. Other div attributes (role, tabIndex, aria-value*, onKeyDown) pass to the handle. The Sidebar has the same kind of handle built in.",
    importLine: "import { ResizableDivider } from '@cluaiz/ui/layout';",
    props: [
        { name: 'onMouseDown', type: '(e: MouseEvent) => void', description: 'Required. Starts the drag.' },
        { name: 'orientation', type: "'vertical' | 'horizontal'", default: "'vertical'", description: 'Vertical line between side-by-side panes, horizontal between stacked panes.' },
        { name: 'centerAction', type: '{ icon: ReactNode; tooltip: string; onClick: (e) => void }', description: 'Button shown on the divider on hover (the App: swap layout).' },
        { name: 'title', type: 'string', default: "'Drag to resize'", description: 'Hover text when there is no centerAction.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Split with swap (the App)',
            description: 'Drag the line; hover it and click the swap button to switch the panes, as in the chat split.',
            code: [
                '<div className="flex h-56">',
                '    <div style={{ width: `${left}%` }}>Chat</div>',
                '    <ResizableDivider onMouseDown={startDrag}',
                "        centerAction={{ icon: <ArrowLeftRight className=\"w-3.5 h-3.5\" />, tooltip: 'Swap Layout (Chat on Right)', onClick: toggleSwap }} />",
                '    <div style={{ width: `${100 - left}%` }}>Workspace</div>',
                '</div>',
            ].join('\n'),
            render: () => h(SplitDemo),
        },
        {
            title: 'Plain divider',
            code: '<ResizableDivider onMouseDown={startDrag} />',
            render: () => h(SplitDemo, { withSwap: false }),
        },
    ],
};

export default doc;
