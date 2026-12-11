import { createElement as h } from 'react';
import { ShapePage } from '../foundations/ShapePage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-shape',
    title: 'Shape',
    group: 'Foundations',
    order: 5,
    description: 'Radius base and the five radius tokens derived from it.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(ShapePage),
};

export default doc;
