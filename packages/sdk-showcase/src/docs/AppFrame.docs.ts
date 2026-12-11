import { createElement as h } from 'react';
import { AppFrame } from '../../../sdk/src/layout/app-frame/AppFrame';
import { TitleBar } from '../../../sdk/src/layout/title-bar/TitleBar';
import type { ComponentDoc } from '../types';

const box = (text: string) => h('div', { className: 'p-3 text-sm h-full' }, text);

const doc: ComponentDoc = {
    id: 'app-frame',
    title: 'AppFrame',
    group: 'Layout',
    description: 'The overall window layout drawn only from slots: a title bar on top, then the sidebar, the main content and an optional right panel. It keeps no state. sidebarSide="right" mirrors the row.',
    importLine: "import { AppFrame } from '@cluaiz/sdk';",
    props: [
        { name: 'main', type: 'ReactNode', description: 'Required. The page, drawn in a <main> that takes the free width.' },
        { name: 'titleBar', type: 'ReactNode', description: 'Top bar, such as TitleBar.' },
        { name: 'sidebar', type: 'ReactNode', description: 'Navigation column, such as Sidebar.' },
        { name: 'rightPanel', type: 'ReactNode', description: 'Extra column away from the sidebar, --right-panel-w wide.' },
        { name: 'rightPanelLabel', type: 'string', default: "'Side panel'", description: 'Accessible name of the right panel.' },
        { name: 'sidebarSide', type: "'left' | 'right'", default: "'left'", description: 'Edge of the sidebar.' },
        { name: 'overlay', type: 'ReactNode', description: 'Content over the whole frame, such as a modal host.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'All slots',
            code: [
                '<AppFrame',
                '    titleBar={<TitleBar title="Cluaiz" />}',
                '    sidebar={<div>Sidebar</div>}',
                '    main={<div>Main</div>}',
                '    rightPanel={<div>Panel</div>}',
                '/>',
            ].join('\n'),
            render: () => h('div', { className: 'h-72 w-full border border-[var(--border-color)] rounded overflow-hidden relative' },
                h(AppFrame, { titleBar: h(TitleBar, { title: 'Cluaiz' }), sidebar: box('Sidebar'), main: box('Main'), rightPanel: box('Panel') })),
        },
    ],
};

export default doc;
