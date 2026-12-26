import { createElement as h } from 'react';
import { FactList, TimeLine } from '@cluaiz/ui/display';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'fact-list',
    title: 'FactList and TimeLine',
    group: 'Display',
    description: 'FactList is label and value in rows, for the facts of a person, an order or a file. TimeLine is what happened, one after the other, in the order you give.',
    importLine: "import { FactList, TimeLine } from '@cluaiz/ui/display';",
    props: [
        { name: 'FactList items', type: '{ label; value; id?; title? }[]', description: 'Required. null and empty text are shown as emptyText.' },
        { name: 'FactList emptyText', type: 'string', default: "'Not given'", description: 'What stands for a value that is not there.' },
        { name: 'TimeLine items', type: '{ id; text; time?; at?; detail?; tone? }[]', description: 'Required. at is the machine time; tone colours the point: neutral, success, warning, danger.' },
    ],
    examples: [
        {
            title: 'Facts',
            code: "<FactList items={[{ label: 'Order', value: 'A-1024' }, { label: 'City', value: 'Pune' }, { label: 'Email', value: null }]} />",
            render: () => h('div', { className: 'w-72' }, h(FactList, { items: [{ label: 'Order', value: 'A-1024' }, { label: 'City', value: 'Pune' }, { label: 'Email', value: null }] })),
        },
        {
            title: 'Time line',
            code: "<TimeLine items={[{ id: '1', text: 'Order placed', time: 'Mon, 10:02' }, { id: '2', text: 'Delivered', time: 'Wed, 16:40', tone: 'success' }]} />",
            render: () => h('div', { className: 'w-72' }, h(TimeLine, { items: [{ id: '1', text: 'Order placed', time: 'Mon, 10:02' }, { id: '2', text: 'Delivered', time: 'Wed, 16:40', tone: 'success' }] })),
        },
    ],
};

export default doc;
