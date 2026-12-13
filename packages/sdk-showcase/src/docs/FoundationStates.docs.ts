import { createElement as h } from 'react';
import { IconButtonsDemo, ListDemo, STATE_STEPS, StatesFeel, StepsDemo } from '../foundations/StatesPage';
import type { ComponentDoc, SectionDoc } from '../types';

const sections: SectionDoc[] = [
    {
        group: 'The four states',
        title: 'Hover, pressed, selected, disabled',
        description: 'One class, state-layer, gives an item all four. Hover and pressed lay a see-through layer of the text colour over whatever surface the item sits on; selected is a faint accent; disabled fades the item to half and stops the pointer effects. Only the colour animates, at --motion-fast.',
        copy: ['state-layer', 'aria-current="page"', 'disabled'],
        render: () => h(StepsDemo),
    },
    {
        group: 'In use',
        title: 'A list on a dark theme',
        description: 'Click a row: it becomes the open one (aria-current="page"). The last row is disabled.',
        copy: ['state-layer', 'aria-current="page"'],
        render: () => h(ListDemo, { theme: 'dark' }),
    },
    {
        group: 'In use',
        title: 'The same list on a light theme',
        description: 'The same classes, nothing changed. The hover and the selected row show here too, because they are made from the theme colours, not from white.',
        copy: ['state-layer'],
        render: () => h(ListDemo, { theme: 'light' }),
    },
    {
        group: 'In use',
        title: 'Icon buttons and toggles',
        description: 'Icon buttons take the same layer. A toggle (pin, bold, mute) shows its on state with aria-pressed="true".',
        copy: ['state-layer', 'aria-pressed="true"'],
        render: () => h(IconButtonsDemo),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-states',
    title: 'States',
    group: 'Foundations',
    order: 8,
    description: 'How an item looks when the pointer is over it, when it is pressed, when it is the selected one and when it cannot be used. Made from the theme text and accent colours, so every state shows on every theme. Faint text uses --text-secondary or --text-muted, not opacity; opacity is only for disabled.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: STATE_STEPS.map(step => ({ name: step.name, type: step.value, default: 'new', description: `${step.use} (${step.how})` })),
    examples: [],
    sections,
    page: () => h(StatesFeel),
};

export default doc;
