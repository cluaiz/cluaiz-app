import { createElement as h } from 'react';
import { BarChart, BarList } from '@cluaiz/ui/display';
import type { ComponentDoc } from '../types';

const STEPS = [{ id: 'visited', label: 'Visited', value: 1200 }, { id: 'opened', label: 'Opened the chat', value: 190, text: '190, 16%' }, { id: 'sent', label: 'Sent the form', value: 37, text: '37, 19%' }];
const DAYS = [12, 19, 8, 24, 17, 21, 15].map((value, at) => ({ id: String(at), label: `${at + 1} Dec`, value }));

const doc: ComponentDoc = {
    id: 'bar-list',
    title: 'BarList and BarChart',
    group: 'Display',
    description: 'BarList is amounts as lying bars, each with its number. BarChart is one measure over time as standing bars; the line above names the highest one, and the pointer or the arrow keys choose another.',
    importLine: "import { BarChart, BarList } from '@cluaiz/ui/display';",
    props: [
        { name: 'BarList items', type: '{ id; label; value; text? }[]', description: 'Required. text replaces the number at the end of the row.' },
        { name: 'BarList max', type: 'number', default: 'largest value', description: 'The value of a full bar.' },
        { name: 'BarChart items', type: '{ id; label; value }[]', description: 'Required. In the order of time.' },
        { name: 'BarChart aria-label', type: 'string', description: 'Required. What the bars are.' },
        { name: 'BarChart height', type: 'number', default: '150', description: 'Height of the highest bar in pixels.' },
        { name: 'BarChart describe', type: '(item, highest) => ReactNode', description: 'The line above the bars.' },
    ],
    examples: [
        {
            title: 'Steps',
            code: "<BarList items={[{ id: 'visited', label: 'Visited', value: 1200 }, { id: 'opened', label: 'Opened the chat', value: 190, text: '190, 16%' }]} />",
            render: () => h('div', { className: 'w-72' }, h(BarList, { items: STEPS })),
        },
        {
            title: 'Per day',
            code: '<BarChart aria-label="Chats per day" items={days} />',
            render: () => h('div', { className: 'w-72' }, h(BarChart, { 'aria-label': 'Chats per day', items: DAYS })),
        },
    ],
};

export default doc;
