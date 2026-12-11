import { createElement as h } from 'react';
import { SpacingPage } from '../foundations/SpacingPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-spacing',
    title: 'Spacing and sizes',
    group: 'Foundations',
    order: 4,
    description: 'The space scale, control heights and compact mode.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(SpacingPage),
};

export default doc;
