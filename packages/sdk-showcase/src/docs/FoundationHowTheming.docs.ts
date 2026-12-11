import { createElement as h } from 'react';
import { HowThemingPage } from '../foundations/HowThemingPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-how-theming',
    title: 'How theming works',
    group: 'Foundations',
    order: 1,
    description: 'How a theme and the Settings knobs become the tokens every component reads, with a live sandbox.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(HowThemingPage),
};

export default doc;
