import { createElement as h } from 'react';
import { CornerMark, InnerFirst, OuterFirst, ShapeFeel, ShapePreview } from '../foundations/ShapePage';
import { RADIUS_STEPS } from '../foundations/sandbox';
import type { ComponentDoc, SectionDoc } from '../types';

const cssValue = (size: string) => (size === 'round' ? '9999px' : size);

/** The short Tailwind class for each step (Tailwind's rounded-* reads the --radius-* token of the same name). */
const CLASS: Record<string, string> = {
    '--radius-sm': 'rounded-sm', '--radius-md': 'rounded-md', '--radius-lg': 'rounded-lg', '--radius-xl': 'rounded-xl', '--radius-full': 'rounded-full',
};

const sections: SectionDoc[] = [
    ...RADIUS_STEPS.map(step => ({
        group: 'Each corner step',
        title: step.name,
        description: `${cssValue(step.size)}. ${step.use[0].toUpperCase()}${step.use.slice(1)}. The dotted line is the same box with sharp corners; the accent arc is how far the corner is rounded.`,
        copy: [CLASS[step.name]],
        render: () => h(CornerMark, { name: step.name }),
    })),
    {
        group: 'A box inside a box',
        title: 'Outer set first: inner = outer - padding',
        description: 'The outer box already has its radius. Take the padding off for the inner box: whatever padding step you use, subtract that same step (padding --space-lg, subtract --space-lg). First class: the outer box. Second: the inner box.',
        copy: ['rounded-[var(--radius-xl)] p-[var(--space-sm)]', 'rounded-[calc(var(--radius-xl)-var(--space-sm))]'],
        render: () => h(OuterFirst),
    },
    {
        group: 'A box inside a box',
        title: 'Inner set first: outer = inner + padding',
        description: 'The inner box (a button, an input) already has its radius. Add the padding for the outer box: whatever padding step you use, add that same step. First class: the inner box. Second: the outer box.',
        copy: ['rounded-[var(--radius-md)]', 'rounded-[calc(var(--radius-md)+var(--space-md))] p-[var(--space-md)]'],
        render: () => h(InnerFirst),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-border-radius',
    title: 'Border radius',
    group: 'Foundations',
    order: 6,
    description: 'Five named corner steps, each with one fixed value, each shown on the component that uses it.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: RADIUS_STEPS.map(step => ({ name: step.name, type: step.size, default: 'tokens.css', description: `${step.use} (${step.uses} uses)` })),
    examples: [],
    controls: {
        fields: [],
        render: () => h(ShapePreview),
        code: () => `/* tokens.css */
${RADIUS_STEPS.map(step => `${step.name}: ${cssValue(step.size)};`).join('\n')}

<Button />                                       {/* --radius-md */}
<div className="rounded-[var(--radius-lg)]" />   {/* a card */}`,
        copy: () => RADIUS_STEPS.map(step => CLASS[step.name]),
    },
    sections,
    page: () => h(ShapeFeel),
};

export default doc;
