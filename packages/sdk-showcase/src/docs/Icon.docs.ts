import { createElement as h } from 'react';
import { Icon } from '../../../sdk/src/icons/Icon';
import { Moon, Star, Sun } from '../../../sdk/src/icons/lucide';
import { IconPage } from '../foundations/IconPage';
import type { ComponentDoc } from '../types';

const sizes = ['xs', 'sm', 'md', 'lg'] as const;

const doc: ComponentDoc = {
    id: 'icon',
    title: 'Icon',
    group: 'Icons',
    description: 'One icon sized from the icon tokens and coloured with the parent text colour. Pass a lucide icon from the Lucide namespace or a local SVG component. Without label it is decorative (aria-hidden); with label it is an image with that name.',
    importLine: "import { Icon, Lucide } from '@cluaiz/sdk';",
    props: [
        { name: 'icon', type: 'IconGlyph', description: 'Required. The icon component, for example Lucide.Sun.' },
        { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Icon token size.' },
        { name: 'label', type: 'string', description: 'Name for screen readers; leave out when nearby text says it.' },
        { name: 'className', type: 'string', description: 'Extra classes on the svg.' },
    ],
    page: () => h(IconPage),
    examples: [
        {
            title: 'Sizes',
            code: sizes.map(s => `<Icon icon={Lucide.Star} size="${s}" />`).join('\n'),
            render: () => sizes.map(s => h(Icon, { key: s, icon: Star, size: s })),
        },
        {
            title: 'Colour and label',
            code: '<span className="text-amber-400"><Icon icon={Lucide.Sun} label="Light theme" /></span>\n<Icon icon={Lucide.Moon} label="Dark theme" />',
            render: () => [
                h('span', { key: 1, className: 'text-amber-400' }, h(Icon, { icon: Sun, label: 'Light theme' })),
                h(Icon, { key: 2, icon: Moon, label: 'Dark theme' }),
            ],
        },
    ],
};

export default doc;
