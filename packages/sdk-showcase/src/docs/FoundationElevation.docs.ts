import { createElement as h } from 'react';
import { ElevationPage } from '../foundations/ElevationPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-elevation',
    title: 'Elevation',
    group: 'Foundations',
    order: 6,
    description: 'Shadows and stacking layers.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(ElevationPage),
};

export default doc;
