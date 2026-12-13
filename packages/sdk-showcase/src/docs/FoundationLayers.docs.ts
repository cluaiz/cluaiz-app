import { createElement as h } from 'react';
import { BLUR_STEPS, BlurDemo, LAYERS, LayersFeel, LiveDemo, StackDemo, zClass } from '../foundations/LayersPage';
import type { ComponentDoc, SectionDoc } from '../types';

const sections: SectionDoc[] = [
    {
        group: 'Order',
        title: 'Seven layers, bottom to top',
        description: 'Everything that floats uses one of these names, never its own number. Then a menu always opens over a sticky bar, a dialog over a menu, and a toast over a dialog.',
        copy: LAYERS.map(layer => zClass(layer.name)),
        render: () => h(StackDemo),
    },
    {
        group: 'Order',
        title: 'All of them in one window',
        description: 'Press Play: a menu, then a dialog on its backdrop, then a toast. Scroll the page first: it goes under the blurred bar.',
        copy: ['layer-sticky', 'layer-bar', 'layer-scrim', zClass('--z-dropdown'), zClass('--z-modal'), zClass('--z-toast')],
        render: () => h(LiveDemo),
    },
    {
        group: 'Blur and backdrop',
        title: 'Two blurs',
        description: 'Blur only on something that sits over moving content: a sticky bar (layer-bar) and the dark backdrop behind a dialog (layer-scrim). Not on cards or panels on the page, where nothing moves under them.',
        copy: BLUR_STEPS.map(step => step.cls),
        render: () => h(BlurDemo),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-layers',
    title: 'Layers',
    group: 'Foundations',
    order: 9,
    description: 'Which thing sits on top of which: the page, sticky bars, menus, popovers, dialogs, toasts and tooltips. Each has one z-index name. Things on top also get the overlay shadow (Shadow page), and a dialog gets the light backdrop.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: [
        ...LAYERS.map(layer => ({ name: layer.name, type: layer.value, default: layer.name === '--z-sticky' ? 'new' : 'tokens.css', description: layer.use })),
        { name: '--scrim', type: '--bg-primary 60%', default: 'new', description: 'the light backdrop behind a dialog' },
        ...BLUR_STEPS.map(step => ({ name: step.name, type: step.value, default: 'new', description: step.use })),
    ],
    examples: [],
    sections,
    page: () => h(LayersFeel),
};

export default doc;
