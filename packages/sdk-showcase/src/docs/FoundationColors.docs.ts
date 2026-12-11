import { createElement as h } from 'react';
import { ColorsPage } from '../foundations/TokenPages';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-colors',
    title: 'Colors',
    group: 'Foundations',
    order: 1,
    description: 'Every colour token of the active theme, with its live value.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(ColorsPage),
};

export default doc;
