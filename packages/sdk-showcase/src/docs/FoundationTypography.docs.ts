import { createElement as h } from 'react';
import { TypographyPage } from '../foundations/TypographyPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-typography',
    title: 'Typography',
    group: 'Foundations',
    order: 3,
    description: 'The font family source and the text size scale.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(TypographyPage),
};

export default doc;
