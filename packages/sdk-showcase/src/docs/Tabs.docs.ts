import { createElement as h, useState } from 'react';
import { Tabs } from '../../../sdk/src/layout/tabs/Tabs';
import type { ComponentDoc } from '../types';

function Demo({ variant }: { variant: 'pill' | 'underline' | 'tags' }) {
    const [value, setValue] = useState('chat');
    return h(Tabs, {
        variant, value, onChange: setValue,
        items: [{ id: 'chat', label: 'Chat' }, { id: 'models', label: 'Models', count: 12 }, { id: 'tools', label: 'Tools', disabled: true }],
    });
}

const code = (variant: string) => [
    "const [value, setValue] = useState('chat');",
    `<Tabs variant="${variant}" value={value} onChange={setValue} items={[`,
    "    { id: 'chat', label: 'Chat' },",
    "    { id: 'models', label: 'Models', count: 12 },",
    "    { id: 'tools', label: 'Tools', disabled: true },",
    ']} />',
].join('\n');

const doc: ComponentDoc = {
    id: 'tabs',
    title: 'Tabs',
    group: 'Layout',
    description: 'A row of tabs with an animated active marker in three looks. Items can be plain ids or objects with an icon, count, badge or disabled flag.',
    importLine: "import { Tabs, type TabItem } from '@cluaiz/sdk';",
    props: [
        { name: 'items', type: '(TabItem | string)[]', description: 'Required. Tabs: { id, label, icon?, count?, badge?, disabled? } or an id string.' },
        { name: 'value', type: 'string', description: 'Required. Active tab id.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Required. A tab was chosen.' },
        { name: 'variant', type: "'pill' | 'underline' | 'tags'", default: "'pill'", description: 'Visual style.' },
        { name: 'bordered', type: 'boolean', default: 'true', description: 'Frame around the row.' },
        { name: 'trackPadding', type: 'string', default: "'px-2'", description: 'tags variant: side padding inside the scroll track.' },
        { name: 'id', type: 'string', description: 'Scope id for the active marker animation; generated when left out.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        { title: 'Pill', code: code('pill'), render: () => h(Demo, { variant: 'pill' }) },
        { title: 'Underline', code: code('underline'), render: () => h(Demo, { variant: 'underline' }) },
        { title: 'Tags', code: code('tags'), render: () => h(Demo, { variant: 'tags' }) },
    ],
};

export default doc;
