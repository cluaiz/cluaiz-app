import { createElement as h } from 'react';
import { THEME_ACCENTS, THEME_CHOICES, THEMES } from '@cluaiz/ui/theme';
import { COLOR_VARS, ColorsNotes, ColorsPreview, LightDarkExample, StatesExample, SurfacesExample, TextExample } from '../foundations/ColorsPage';
import type { SandboxSettings } from '../foundations/sandbox';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'theme', kind: 'select', options: THEME_CHOICES, default: 'dark' },
    { name: 'accent', kind: 'color', default: THEME_ACCENTS.dark[0] },
    { name: 'backgroundGlow', kind: 'range', min: 0, max: 100, default: 15 },
    { name: 'borders', kind: 'range', min: 0, max: 100, default: 50 },
];

/** A background picked on a card belongs to that card's theme; the theme control above starts on the theme's own. */
const backgroundOf = (values: ControlValues) => (values.backgroundOf === values.theme && values.background ? String(values.background) : undefined);

const settingsOf = (values: ControlValues): SandboxSettings => ({
    theme: String(values.theme), accent: String(values.accent), background: backgroundOf(values), glow: Number(values.backgroundGlow), borders: Number(values.borders),
});

const code = (values: ControlValues) => `// Settings > Theme gives the theme and the knobs; deriveThemeVars makes the 8 colour variables.
const palette = themePalette('${values.theme}', '${values.accent}'${backgroundOf(values) ? `, '${backgroundOf(values)}'` : ''});
const { vars } = deriveThemeVars(palette, {
    dark: palette.dark,
    accent: '${values.accent}',
    backgroundTint: palette.tint,
    bgGlowOpacity: ${values.backgroundGlow},
    borderStrength: ${values.borders},
    fontSize: 14,
    textScale: 1,
    fontFamily: palette.properties['--font-family'],
    compactMode: false,
});
for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value);

// Components read only the variables, never a colour:
<div className="bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)]">
    <p className="text-[var(--text-secondary)]">Label</p>
    <Button>Save</Button> {/* fill: var(--accent-color) */}
</div>`;

const doc: ComponentDoc = {
    id: 'foundations-colors',
    title: 'Colors',
    group: 'Foundations',
    order: 1,
    description: 'The App has 8 colours: 3 surfaces, 3 text colours, 1 border and 1 accent. The theme and Settings > Theme set them; every component reads them. Pick a theme card or change the knobs below.',
    importLine: "import { themePalette, deriveThemeVars } from '@cluaiz/ui/theme';",
    props: COLOR_VARS.map(item => ({
        name: item.name,
        type: THEMES.dark.properties[item.name as keyof typeof THEMES.dark.properties] ?? '',
        default: item.setBy,
        description: `${item.use} (${item.uses} uses)`,
    })),
    examples: [
        { title: 'Surfaces', code: '<div className="bg-[var(--bg-primary)]">\n    <div className="bg-[var(--bg-secondary)]">\n        <div className="bg-[var(--bg-tertiary)]" />\n    </div>\n</div>', render: () => h(SurfacesExample, {}) },
        { title: 'Text', code: '<span className="text-[var(--text-primary)]">Title</span>\n<span className="text-[var(--text-secondary)]">Label</span>\n<span className="text-[var(--text-muted)]">Hint</span>', render: () => h(TextExample, {}) },
        {
            title: 'Hover and selected',
            description: 'Click a row. Hover and selected reuse the 8 colours; nothing fades.',
            code: [
                '// idle',
                'className="text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]"',
                '// selected',
                'className="border border-[var(--accent-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"',
                '// disabled',
                'className="text-[var(--text-muted)]"',
            ].join('\n'),
            render: () => h(StatesExample, {}),
        },
        { title: 'Dark and light', code: '// The same markup; only the theme on the parent changes.\n<div className="bg-[var(--bg-secondary)] text-[var(--text-primary)]">...</div>', render: () => h(LightDarkExample) },
    ],
    controls: {
        fields,
        render: (values, set) => h(ColorsPreview, {
            settings: settingsOf(values),
            onChange: next => set({ ...(next.theme ? { theme: next.theme } : {}), ...(next.accent ? { accent: next.accent } : {}), ...(next.background ? { background: next.background, backgroundOf: next.theme ?? '' } : {}) }),
        }),
        code,
    },
    page: () => h(ColorsNotes),
};

export default doc;
