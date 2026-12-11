import { createElement as h } from 'react';
import { MotionPage } from '../foundations/MotionPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-motion',
    title: 'Motion and states',
    group: 'Foundations',
    order: 7,
    description: 'Durations, easing, reduce motion and the interaction states.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(MotionPage),
};

export default doc;
