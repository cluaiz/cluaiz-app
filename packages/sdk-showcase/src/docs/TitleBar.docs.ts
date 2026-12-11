import { createElement as h, useState } from 'react';
import { TitleBar } from '../../../sdk/src/layout/title-bar/TitleBar';
import { Sparkles } from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

function Demo({ side }: { side: 'left' | 'right' }) {
    const [maximized, setMaximized] = useState(false);
    return h('div', { className: 'w-full border border-[var(--border-color)] rounded overflow-hidden' }, h(TitleBar, {
        title: 'Cluaiz', icon: h(Sparkles, { size: 16 }), controlsSide: side, maximized,
        onMinimize: () => {}, onMaximize: () => setMaximized(!maximized), onClose: () => {},
    }));
}

const doc: ComponentDoc = {
    id: 'title-bar',
    title: 'TitleBar',
    group: 'Layout',
    description: 'The window title bar drawn only from props: icon, title, left / center / right slots and the window buttons. Window buttons show only for the callbacks given. The title and center carry data-tauri-drag-region so a Tauri window can be moved from there.',
    importLine: "import { TitleBar } from '@cluaiz/sdk';",
    props: [
        { name: 'title', type: 'ReactNode', description: 'Text next to the icon.' },
        { name: 'icon', type: 'ReactNode', description: 'Mark before the title; the caller sizes it.' },
        { name: 'left / center / right', type: 'ReactNode', description: 'Slots after the title, in the middle, and before the window buttons.' },
        { name: 'onMinimize / onMaximize / onClose', type: '() => void', description: 'Window buttons; each shows only when given.' },
        { name: 'maximized', type: 'boolean', description: 'Maximize button shows the restore icon and label.' },
        { name: 'controlsSide', type: "'left' | 'right'", default: "'right'", description: 'Side of the window buttons (left puts Close first, as on macOS).' },
        { name: 'bordered', type: 'boolean', default: 'true', description: 'Line under the bar.' },
        { name: 'dragRegion', type: 'boolean', default: 'true', description: 'Add data-tauri-drag-region.' },
        { name: 'labels', type: '{ minimize?, maximize?, restore?, close? }', default: 'Minimize, Maximize, Restore Down, Close', description: 'Button labels.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Desktop window',
            code: [
                'const [maximized, setMaximized] = useState(false);',
                '<TitleBar title="Cluaiz" icon={<Lucide.Sparkles size={16} />} maximized={maximized}',
                '    onMinimize={() => {}} onMaximize={() => setMaximized(!maximized)} onClose={() => {}} />',
            ].join('\n'),
            render: () => h(Demo, { side: 'right' }),
        },
        {
            title: 'Buttons on the left',
            code: '<TitleBar title="Cluaiz" icon={<Lucide.Sparkles size={16} />} controlsSide="left"\n    onMinimize={() => {}} onMaximize={() => {}} onClose={() => {}} />',
            render: () => h(Demo, { side: 'left' }),
        },
        {
            title: 'Browser (no window buttons)',
            code: '<TitleBar title="Cluaiz" />',
            render: () => h('div', { className: 'w-full border border-[var(--border-color)] rounded overflow-hidden' }, h(TitleBar, { title: 'Cluaiz' })),
        },
    ],
};

export default doc;
