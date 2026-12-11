import { createElement as h } from 'react';
import { UsingSdkPage } from '../foundations/UsingSdkPage';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'foundations-using-the-sdk',
    title: 'Using the SDK',
    group: 'Foundations',
    order: 5,
    description: 'Install, connect, follow the theme and build an extension screen from SDK parts.',
    importLine: '',
    props: [],
    examples: [],
    page: () => h(UsingSdkPage),
};

export default doc;
