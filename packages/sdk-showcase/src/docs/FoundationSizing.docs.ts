import { createElement as h } from 'react';
import {
    CONTROL_STEPS, ControlStep, ICON_STEPS, IconsDemo, LAYOUT_SIZES, ReadingDemo, SidebarDemo, SizingFeel, TargetDemo,
} from '../foundations/SizingPage';
import type { ComponentDoc, SectionDoc } from '../types';

/** The one class for each control height (literal strings, so Tailwind generates them). */
const HEIGHT_CLASS: Record<string, string> = {
    '--control-h-xs': 'h-[var(--control-h-xs)]',
    '--control-h-sm': 'h-[var(--control-h-sm)]',
    '--control-h-md': 'h-[var(--control-h-md)]',
    '--control-h-lg': 'h-[var(--control-h-lg)]',
};

const sections: SectionDoc[] = [
    ...CONTROL_STEPS.map(step => ({
        group: 'Control heights',
        title: step.name,
        description: `${step.size} (${step.px}px). ${step.use[0].toUpperCase()}${step.use.slice(1)}. The striped bar is the height. Buttons, inputs and selects on one line take the same step.`,
        copy: [HEIGHT_CLASS[step.name]],
        render: () => h(ControlStep, { name: step.name }),
    })),
    {
        group: 'Icons',
        title: 'Four icon sizes',
        description: 'Each icon size goes with one text size, so icon and word line up. Use the step, not a number.',
        copy: ['size-[var(--icon-xs)]', 'size-[var(--icon-sm)]', 'size-[var(--icon-md)]', 'size-[var(--icon-lg)]'],
        render: () => h(IconsDemo),
    },
    {
        group: 'Icons',
        title: 'Click area: at least 24px',
        description: 'An icon button is bigger than its icon. WCAG 2.2 (level AA, 2.5.8 Target Size) asks for at least 24 by 24px; the App uses the xs control height, 28px.',
        copy: ['size-[var(--control-h-xs)]'],
        render: () => h(TargetDemo),
    },
    {
        group: 'Layout widths',
        title: 'Reading width',
        description: 'Text lines stop at about 70 characters; longer lines are hard to follow back to the next line. The chat code today uses three different widths for this (max-w-2xl 8 times, max-w-3xl 5, max-w-4xl 5); this one step replaces them. Press Play.',
        copy: ['max-w-[var(--reading-w)]'],
        render: () => h(ReadingDemo),
    },
    {
        group: 'Layout widths',
        title: 'Sidebar',
        description: 'Open 352px, closed to its 52px icon rail; motion-width animates the change. Press Play.',
        copy: ['w-[var(--sidebar-w)]', 'w-[var(--sidebar-w-collapsed)]', 'motion-width'],
        render: () => h(SidebarDemo),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-sizing',
    title: 'Sizing',
    group: 'Foundations',
    order: 4,
    description: 'How tall a control is, how big an icon is, how big a click area must be and how wide text and the sidebar go. Padding and gaps are on the Spacing page.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        ...CONTROL_STEPS.map(step => ({ name: step.name, type: `${step.size} (${step.px}px)`, default: 'tokens.css', description: step.use })),
        ...ICON_STEPS.map(step => ({ name: step.name, type: step.size, default: 'tokens.css', description: `with ${step.text}: ${step.use}` })),
        ...LAYOUT_SIZES.map(step => ({ name: step.name, type: step.size, default: step.name === '--reading-w' ? 'new' : 'tokens.css', description: step.use })),
    ],
    examples: [],
    sections,
    page: () => h(SizingFeel),
};

export default doc;
