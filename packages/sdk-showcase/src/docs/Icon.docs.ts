import { createElement as h } from 'react';
import { iconByName } from '../../../sdk/src/icons/iconByName';
import { IconPage } from '../foundations/IconPage';
import type { ComponentDoc } from '../types';

const sizes = [
    { key: 'xs', px: 16 },
    { key: 'sm', px: 20 },
    { key: 'md', px: 24 },
    { key: 'lg', px: 32 },
] as const;

const StarIcon = iconByName('Star');
const SunIcon = iconByName('Sun');
const MoonIcon = iconByName('Moon');

const doc: ComponentDoc = {
    id: 'icon',
    title: 'Icon',
    group: 'Icons',
    description: 'Animated vector icons sized from icon tokens and coloured with currentColor. Test hover, click, or loop triggers and animation patterns directly in the playground.',
    importLine: "import { StarIcon } from '@cluaiz/icon';",
    props: [
        { name: 'size', type: "number | 'xs' | 'sm' | 'md' | 'lg'", default: '24', description: 'Icon size in pixels or token name.' },
        { name: 'duration', type: 'number', default: '1', description: 'Animation duration in seconds.' },
        { name: 'trigger', type: "'hover' | 'click' | 'loop'", default: "'hover'", description: 'When the icon animates.' },
        { name: 'color', type: 'string', default: "'currentColor'", description: 'Stroke color passed to the vector icon.' },
        { name: 'className', type: 'string', description: 'Extra classes on the svg.' },
    ],
    page: () => h(IconPage),
    examples: [
        {
            title: 'Sizes',
            code: "import { StarIcon } from '@cluaiz/icon';\n\n" + sizes.map(s => `<StarIcon size={${s.px}} />`).join('\n'),
            render: () => sizes.map(s => StarIcon ? h(StarIcon, { key: s.key, size: s.px }) : null),
        },
        {
            title: 'Colour and label',
            code: "import { SunIcon, MoonIcon } from '@cluaiz/icon';\n\n<span className=\"text-[var(--status-warning)]\"><SunIcon size={24} /></span>\n<MoonIcon size={24} />",
            render: () => [
                SunIcon ? h('span', { key: 1, className: 'text-[var(--status-warning)]' }, h(SunIcon, { size: 24 })) : null,
                MoonIcon ? h(MoonIcon, { key: 2, size: 24 }) : null,
            ],
        },
    ],
};

export default doc;
