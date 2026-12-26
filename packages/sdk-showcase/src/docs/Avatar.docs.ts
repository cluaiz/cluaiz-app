import { createElement as h } from 'react';
import { Avatar, type AvatarProps } from '@cluaiz/ui/display';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const SIZES = ['2xs', 'xs', 'sm', 'md', 'lg'] as const;
const fields: ControlField[] = [
    { name: 'name', kind: 'text', default: 'Asha Rao' },
    { name: 'size', kind: 'select', options: [...SIZES], default: 'md' },
    { name: 'online', kind: 'boolean', default: true },
];
const row = (...children: React.ReactNode[]) => h('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } }, ...children);

const doc: ComponentDoc = {
    id: 'avatar',
    title: 'Avatar',
    group: 'Display',
    description: 'A person: a picture, else the first letter of the name, else the sign of an unknown person. The name stands beside it, so it is not read out.',
    importLine: "import { Avatar } from '@cluaiz/ui/display';",
    controls: { fields, render: (v: ControlValues) => h(Avatar, v as unknown as AvatarProps), code: (v: ControlValues) => `<Avatar name="${v.name}" size="${v.size}"${v.online ? ' online' : ''} />` },
    props: [
        { name: 'name', type: 'string', description: 'Its first letter is drawn. A phone number has none and gives the sign of an unknown person.' },
        { name: 'picture', type: 'string', description: 'Address of a picture. One that does not load gives way to the letter.' },
        { name: 'online', type: 'boolean', default: 'false', description: 'A dot at the lower right, read out as "Online".' },
        { name: 'size', type: "'2xs' | 'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: '18, 24, 32, 36 or 64px.' },
        { name: 'className', type: 'string', description: 'Extra classes for the place it stands in.' },
    ],
    examples: [
        { title: 'Sizes', code: SIZES.map(size => `<Avatar name="Asha" size="${size}" />`).join('\n'), render: () => row(...SIZES.map(size => h(Avatar, { key: size, name: 'Asha', size, online: true }))) },
        { title: 'Unknown person', code: '<Avatar name="+91 98000 00000" />', render: () => row(h(Avatar, { name: '+91 98000 00000' }), h(Avatar, { online: true })) },
    ],
};

export default doc;
