import { createElement as h } from 'react';
import { BORDER_STRENGTHS, BORDER_WIDTHS, BorderFeel, FieldStates, StrengthsDemo, WidthsDemo, WrapperField } from '../foundations/BorderPage';
import type { ComponentDoc, SectionDoc } from '../types';

const sections: SectionDoc[] = [
    {
        group: 'Width and strength',
        title: 'Three widths',
        description: 'Almost every border is 1px. The hair line is for dense tables; 2px is rare. Settings > Theme > Borders changes the colour, never the width.',
        copy: BORDER_WIDTHS.map(item => item.cls),
        render: () => h(WidthsDemo),
    },
    {
        group: 'Width and strength',
        title: 'Three strengths',
        description: 'One base colour per theme (--border-color) and two steps around it: subtle for lines inside a card, strong for a field under the pointer. Next to border or border-hair.',
        copy: BORDER_STRENGTHS.map(item => item.cls),
        render: () => h(StrengthsDemo),
    },
    {
        group: 'Fields',
        title: 'Field border and its states',
        description: 'Inputs, selects and textareas: a 1px border that only changes colour, smoothly (--motion-fast). Pointer: strong. Focus: accent. aria-invalid: red. Disabled: subtle. The width never changes and there is no ring, so the field does not grow.',
        copy: ['motion-border', 'aria-invalid="true"'],
        render: () => h(FieldStates),
    },
    {
        group: 'Fields',
        title: 'A box around the field',
        description: 'When the input sits inside a bigger box (the chat composer), the box takes motion-border and the input inside takes none. The box turns accent while anything inside it has focus.',
        copy: ['motion-border'],
        render: () => h(WrapperField),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-border',
    title: 'Border',
    group: 'Foundations',
    order: 5,
    description: 'Where a border goes, how thick and how strong it is, and how a field border reacts. Use a border only where space or a surface colour cannot separate two things: fields, cards on the same colour, panel edges, table rows.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        ...BORDER_WIDTHS.map(item => ({ name: item.name, type: item.size, default: 'tokens.css', description: item.use })),
        ...BORDER_STRENGTHS.map(item => ({ name: item.name, type: item.name === '--border-color' ? 'per theme' : 'from --border-color', default: item.name === '--border-color' ? 'ThemeProvider' : 'new', description: item.use })),
        { name: '--border-error', type: '--status-error, else #ef4444', default: 'new', description: 'a field with aria-invalid' },
    ],
    examples: [],
    sections,
    page: () => h(BorderFeel),
};

export default doc;
