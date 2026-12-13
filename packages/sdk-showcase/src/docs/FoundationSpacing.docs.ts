import { createElement as h } from 'react';
import { DensityExample, SpaceStep, SpacingFeel, SpacingPreview } from '../foundations/SpacingPage';
import { SPACE_STEPS } from '../foundations/sandbox';
import type { ComponentDoc, ControlField, SectionDoc } from '../types';

const steps = SPACE_STEPS.map(step => step.name);
const fields: ControlField[] = [
    { name: 'padding', kind: 'select', options: steps, default: '--space-lg' },
    { name: 'gap', kind: 'select', options: steps, default: '--space-sm' },
    { name: 'overlay', kind: 'boolean', default: true },
];

/** The one class for each step, on the same thing the preview shows it on. */
const STEP_CLASS: Record<string, string> = {
    '--space-xs': 'p-[var(--space-xs)]',
    '--space-sm': 'gap-[var(--space-sm)]',
    '--space-md': 'gap-[var(--space-md)]',
    '--space-lg': 'p-[var(--space-lg)]',
    '--space-xl': 'p-[var(--space-xl)]',
    '--space-2xl': 'p-[var(--space-2xl)]',
};

const sections: SectionDoc[] = SPACE_STEPS.map(step => ({
    group: 'Each spacing step',
    title: step.name,
    description: `${step.size}. ${step.use[0].toUpperCase()}${step.use.slice(1)}. The striped part is this step.`,
    copy: [STEP_CLASS[step.name]],
    render: () => h(SpaceStep, { name: step.name }),
}));

const doc: ComponentDoc = {
    id: 'foundations-spacing',
    title: 'Spacing',
    group: 'Foundations',
    order: 3,
    description: 'Six named spacing steps, from xs to 2xl, each with one fixed value. The card below shows its padding striped in the accent and its gaps striped in grey, so you can see where every bit of space comes from. Space between children is one gap on the parent, not a margin on each child.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        ...SPACE_STEPS.map(step => ({ name: step.name, type: step.size, default: 'tokens.css', description: `${step.use} (${step.uses} uses)` })),
    ],
    examples: [
        { title: 'Tight, right, loose', description: 'The same card with three padding and gap pairs.', code: '<div className="p-[var(--space-lg)] flex flex-col gap-[var(--space-sm)]">...</div>',  copy: ['p-[var(--space-lg)] gap-[var(--space-sm)]'], render: () => h(DensityExample) },
    ],
    sections,
    controls: {
        fields,
        render: values => h(SpacingPreview, { padding: String(values.padding), gap: String(values.gap), overlay: Boolean(values.overlay) }),
        code: values => `/* tokens.css */
${SPACE_STEPS.map(step => `${step.name}: ${step.size};`).join('\n')}

<div className="flex flex-col p-[var(${values.padding})] gap-[var(${values.gap})]">
    <h3>Chat memory</h3>
    <p>Keep a short summary of each chat.</p>
    <div className="flex gap-[var(--space-sm)]"><Button>Turn on</Button><Button>Later</Button></div>
</div>`,
        copy: values => [`p-[var(${values.padding})]`, `gap-[var(${values.gap})]`],
    },
    page: () => h(SpacingFeel),
};

export default doc;
