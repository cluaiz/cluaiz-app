import { createElement as h } from 'react';
import { RadiusPage } from '../foundations/TokenPages';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-radius',
    title: 'Radius and shadows',
    group: 'Foundations',
    order: 4,
    description: 'Corner radius and shadow tokens.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(RadiusPage),
};

export default doc;
