import { createElement as h, useState } from 'react';
import { DataBoard } from '@cluaiz/ui/table';
import type { ComponentDoc } from '../types';

interface Card { id: string; title: string; at: string }
const STEPS = [['todo', 'To do'], ['doing', 'Doing'], ['done', 'Done']] as const;

function Live() {
    const [cards, setCards] = useState<Card[]>(() => Array.from({ length: 300 }, (_, i) => ({ id: String(i), title: `Task ${i + 1}`, at: STEPS[i % 3][0] })));
    const columns = STEPS.map(([id, label]) => {
        const list = cards.filter(card => card.at === id);
        return { id, label, count: list.length, total: list.length, getItem: (index: number) => list[index] };
    });
    return h('div', { className: 'h-80 w-full overflow-hidden rounded-lg border border-[var(--border-color)]' },
        h(DataBoard<Card>, { 'aria-label': 'Tasks', columns, itemKey: card => card.id, itemLabel: card => card.title,
            renderItem: card => h('b', { className: 'font-medium text-[var(--text-primary)]' }, card.title),
            onMove: (card, to) => setCards(all => all.map(one => one.id === card.id ? { ...one, at: to } : one)) }));
}

const doc: ComponentDoc = {
    id: 'data-board',
    title: 'DataBoard',
    group: 'Display',
    description: 'Cards in columns, each column a list of any length. Drag a card, or use the keys: Space lifts it, left and right choose the column, Space puts it down, Escape cancels.',
    importLine: "import { DataBoard } from '@cluaiz/ui/table';",
    props: [
        { name: 'aria-label', type: 'string', description: 'Required. Name of the board.' },
        { name: 'columns', type: 'BoardColumn<Item>[]', description: 'Required. id, label, count, getItem, and optional heading, total, onNeedItems, loading, error.' },
        { name: 'itemKey / itemLabel / renderItem', type: '(item) => string / string / ReactNode', description: 'Required. Key, words for screen readers, and the inside of a card (up to three lines).' },
        { name: 'onMove', type: '(item, to, from) => void', description: 'A card was put into another column. Without it no card can be moved.' },
        { name: 'activeKey / onItemOpen', type: 'string | null / (item) => void', description: 'The card whose details are open; a click or Enter on a card.' },
        { name: 'emptyText', type: 'ReactNode', default: "'Nothing here'", description: 'Shown in a column without cards.' },
    ],
    examples: [{
        title: 'Three steps',
        code: '<DataBoard aria-label="Tasks" columns={columns} itemKey={card => card.id} itemLabel={card => card.title} renderItem={card => <b>{card.title}</b>} onMove={move} />',
        render: () => h(Live),
    }],
};

export default doc;
