import { createElement as h } from 'react';
import { TypingDots } from '../../../sdk/src/ui/display/TypingDots';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'typing-dots',
    title: 'TypingDots',
    group: 'Display',
    description: 'The chat waiting sign: three accent dots bouncing one after another. Decorative (aria-hidden).',
    importLine: "import { TypingDots } from '@cluaiz/sdk';",
    props: [
        { name: 'size', type: 'string', default: "'w-2 h-2'", description: 'Tailwind width and height classes of each dot.' },
        { name: 'className', type: 'string', description: 'Extra classes on the wrapper.' },
    ],
    examples: [
        { title: 'Default', code: '<TypingDots />', render: () => h(TypingDots) },
        { title: 'Small', code: '<TypingDots size="w-1.5 h-1.5" />', render: () => h(TypingDots, { size: 'w-1.5 h-1.5' }) },
    ],
};

export default doc;
