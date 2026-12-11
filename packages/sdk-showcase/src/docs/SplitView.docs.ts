import { createElement as h, useState } from 'react';
import { SplitView } from '../../../sdk/src/layout/split-view/SplitView';
import type { ComponentDoc } from '../types';

const pane = (text: string) => h('div', { className: 'p-3 text-sm h-full' }, text);

function Controlled() {
    const [size, setSize] = useState(60);
    return h('div', { className: 'h-48 w-full border border-[var(--border-color)] rounded overflow-hidden' },
        h(SplitView, { primary: pane(`Chat (${Math.round(size)}%)`), secondary: pane('Library'), size, onSizeChange: setSize }));
}

const doc: ComponentDoc = {
    id: 'split-view',
    title: 'SplitView',
    group: 'Layout',
    description: 'Two panes with a ResizableDivider between them. Drag the divider, or focus it and use Arrow keys, Home and End. Use size with onSizeChange to keep the state yourself, or defaultSize to let the component keep it.',
    importLine: "import { SplitView } from '@cluaiz/sdk';",
    props: [
        { name: 'primary', type: 'ReactNode', description: 'Required. First pane.' },
        { name: 'secondary', type: 'ReactNode', description: 'Required. Second pane.' },
        { name: 'direction', type: "'horizontal' | 'vertical'", default: "'horizontal'", description: 'Side by side or stacked.' },
        { name: 'size', type: 'number', description: 'Controlled share of the primary pane in percent.' },
        { name: 'defaultSize', type: 'number', default: '50', description: 'Starting share when size is not given.' },
        { name: 'onSizeChange', type: '(size: number) => void', description: 'New share, kept between minSize and maxSize.' },
        { name: 'minSize / maxSize', type: 'number', default: '10 / 90', description: 'Limits of the primary share in percent.' },
        { name: 'secondaryCollapsed', type: 'boolean', default: 'false', description: 'Hide the secondary pane and the divider.' },
        { name: 'reversed', type: 'boolean', default: 'false', description: 'Put the secondary pane first.' },
        { name: 'keyboardStep', type: 'number', default: '2', description: 'Percent moved per Arrow key.' },
        { name: 'dividerAction', type: '{ icon; tooltip; onClick }', description: 'Button on the divider on hover.' },
        { name: 'dividerLabel', type: 'string', default: "'Resize panes'", description: 'Accessible name of the divider.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Controlled',
            code: [
                'const [size, setSize] = useState(60);',
                '<SplitView primary={<Chat />} secondary={<Library />} size={size} onSizeChange={setSize} />',
            ].join('\n'),
            render: () => h(Controlled),
        },
        {
            title: 'Vertical, uncontrolled',
            code: '<SplitView direction="vertical" defaultSize={40} primary={<Top />} secondary={<Bottom />} />',
            render: () => h('div', { className: 'h-48 w-full border border-[var(--border-color)] rounded overflow-hidden' },
                h(SplitView, { direction: 'vertical', defaultSize: 40, primary: pane('Top'), secondary: pane('Bottom') })),
        },
    ],
};

export default doc;
