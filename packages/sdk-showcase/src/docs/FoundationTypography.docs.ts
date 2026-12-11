import { createElement as h } from 'react';
import { TypographyPage } from '../foundations/TokenPages';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-typography',
    title: 'Typography',
    group: 'Foundations',
    order: 2,
    description: 'Font families and the text size scale.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(TypographyPage),
};

export default doc;
