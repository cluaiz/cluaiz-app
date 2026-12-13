import { createElement as h } from 'react';
import { Moon, Star, Sun } from '@cluaiz/ui/icon';
import { IconPage } from '../foundations/IconPage';
import type { ComponentDoc } from '../types';

const sizes = [
    { key: 'xs', px: 16 },
    { key: 'sm', px: 20 },
    { key: 'md', px: 24 },
    { key: 'lg', px: 32 },
] as const;


const doc: ComponentDoc = {
    id: 'icon',
    title: 'Icon',
    group: 'Icons',
    description: 'Animated vector icons sized from icon tokens and coloured with currentColor. Test hover, click, or loop triggers and animation patterns directly in the playground.',
    importLine: "import { Star } from '@cluaiz/ui/icon';",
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
            code: "import { Star } from '@cluaiz/ui/icon';\n\n" + sizes.map(s => `<Star size={${s.px}} />`).join('\n'),
            render: () => sizes.map(s => h(Star, { key: s.key, size: s.px })),
        },
        {
            title: 'Colour and label',
            code: "import { Sun, Moon } from '@cluaiz/ui/icon';\n\n<span className=\"text-[var(--status-warning)]\"><Sun size={24} /></span>\n<Moon size={24} />",
            render: () => [
                h('span', { key: 1, className: 'text-[var(--status-warning)]' }, h(Sun, { size: 24 })),
                h(Moon, { key: 2, size: 24 }),
            ],
        },
    ],
};

export default doc;
