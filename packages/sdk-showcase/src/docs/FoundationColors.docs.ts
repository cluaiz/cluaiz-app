import { createElement as h } from 'react';
import { ColorsPage } from '../foundations/ColorsPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-colors',
    title: 'Colors',
    group: 'Foundations',
    order: 2,
    description: 'Every colour token, its resolved value, what changes it and what to use it for.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(ColorsPage),
};

export default doc;
