import { createElement as h } from 'react';
import { PREVIEW_FONTS, TypographyFeel, TypographyInUse, TypographyPreview } from '../foundations/TypographyPage';
import { TYPE_STEPS } from '../foundations/sandbox';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'font', kind: 'select', options: Object.keys(PREVIEW_FONTS), default: 'System' },
    { name: 'sample', kind: 'text', default: 'The quick brown fox jumps over the lazy dog' },
];

const doc: ComponentDoc = {
    id: 'foundations-typography',
    title: 'Typography',
    group: 'Foundations',
    order: 2,
    description: 'Six named text sizes, each with one fixed value. Base is the reading size. A screen writes only the name, never a number.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        { name: '--font-family', type: 'system-ui, ...', default: 'Settings > Theme > Font', description: 'the font of every text' },
        ...TYPE_STEPS.map(step => ({
            name: step.name, type: step.size, default: `replaces ${step.replaces}`, description: `${step.use} (${step.uses} uses)`,
        })),
    ],
    examples: [
        {
            title: 'In a screen',
            code: '<h2 className="text-[length:var(--text-xl)] font-semibold">Chat memory</h2>\n<p className="text-[length:var(--text-base)] text-[var(--text-secondary)]">...</p>\n<span className="text-[length:var(--text-sm)] font-medium">Keep summaries</span>\n<span className="text-[length:var(--text-2xs)]">On</span>\n<span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">Saved 2 minutes ago</span>',
            render: () => h(TypographyInUse, {}),
        },
    ],
    controls: {
        fields,
        render: (values: ControlValues) => h(TypographyPreview, {
            settings: { font: PREVIEW_FONTS[String(values.font)] },
            sample: String(values.sample),
        }),
        code: values => `/* ThemeProvider sets the font from Settings > Theme */
--font-family: ${PREVIEW_FONTS[String(values.font)]};

/* tokens.css: one fixed value per name */
${TYPE_STEPS.map(step => `${step.name}: ${step.size};`).join('\n')}

<p className="text-[length:var(--text-base)]">${values.sample}</p>`,
    },
    page: () => h(TypographyFeel),
};

export default doc;
