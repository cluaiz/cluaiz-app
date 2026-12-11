import { createElement as h } from 'react';
import { SpacingPage } from '../foundations/TokenPages';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-spacing',
    title: 'Spacing',
    group: 'Foundations',
    order: 3,
    description: 'Spacing, control and icon size tokens.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(SpacingPage),
};

export default doc;
