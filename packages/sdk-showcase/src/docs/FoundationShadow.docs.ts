import { createElement as h } from 'react';
import { THEME_CHOICES } from '@cluaiz/ui/theme';
import { SHADOWS, ShadowFeel, ShadowOnThemes, ShadowPreview } from '../foundations/ShadowPage';
import type { ComponentDoc, ControlField, SectionDoc } from '../types';

const fields: ControlField[] = [
    { name: 'theme', kind: 'select', options: THEME_CHOICES, default: 'dark' },
    { name: 'shadows', kind: 'boolean', default: true },
    { name: 'borders', kind: 'range', min: 0, max: 100, default: 50 },
];

/** One block per shadow: the shadow on all eight themes, and the one class to copy. */
const sections: SectionDoc[] = SHADOWS.map(item => ({
    group: 'Each shadow on every theme',
    title: item.name,
    description: `${item.use[0].toUpperCase()}${item.use.slice(1)} (${item.uses} uses).`,
    copy: [`shadow-[var(${item.name})]`],
    render: () => h(ShadowOnThemes, { name: item.name }),
}));

const doc: ComponentDoc = {
    id: 'foundations-shadow',
    title: 'Shadow',
    group: 'Foundations',
    order: 7,
    description: 'Only things that float above the page get a shadow: menus, popovers, dialogs, toasts. Cards and rows on the page use a surface step and a border. Every shadow is made from the theme text colour, the opposite of the page, so it shows on black as clearly as on white.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        ...SHADOWS.map(item => ({ name: item.name, type: 'theme text colour mix', default: 'the theme', description: `${item.use} (${item.uses} uses)` })),
        // The z-index names are on the Layers page.
    ],
    examples: [],
    sections,
    controls: {
        fields,
        render: values => h(ShadowPreview, { theme: String(values.theme), shadows: Boolean(values.shadows), borders: Number(values.borders) }),
        code: values => `// 2. a card on the page: border, no shadow
<div className="bg-[var(--bg-secondary)] border border-[var(--border-color)]" />

// 3. a menu above it${values.shadows ? '' : ' (shadows off in this preview)'}
<div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-[var(--shadow-overlay)] z-[var(--z-dropdown)]" />`,
        copy: () => ['shadow-[var(--shadow-overlay)]', 'z-[var(--z-dropdown)]'],
    },
    page: () => h(ShadowFeel),
};

export default doc;
