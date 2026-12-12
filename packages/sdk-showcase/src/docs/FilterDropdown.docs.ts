import { createElement as h, useRef, useState } from 'react';
import { FilterDropdown } from '../../../sdk/src/ui/select/FilterDropdown';
import { Button } from '../../../sdk/src/ui/button/Button';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'align', kind: 'select', options: ['left', 'right'], default: 'right' },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState('All');
    const triggerRef = useRef<HTMLButtonElement>(null);
    return h('div', { className: 'relative w-64' },
        h(Button, { ref: triggerRef, variant: 'outline', size: 'sm', onClick: () => setOpen(!open) }, `Filter: ${filter}`),
        h(FilterDropdown, { isOpen: open, onClose: () => setOpen(false), activeFilter: filter, onFilterChange: setFilter, triggerRef, ...values }));
}

const USAGE = (attrs: string) => `const [open, setOpen] = useState(false);
const [filter, setFilter] = useState('All');
const triggerRef = useRef<HTMLButtonElement>(null);
<div className="relative w-64">
    <Button ref={triggerRef} variant="outline" size="sm" onClick={() => setOpen(!open)}>Filter: {filter}</Button>
    <FilterDropdown isOpen={open} onClose={() => setOpen(false)} activeFilter={filter}
        onFilterChange={setFilter} triggerRef={triggerRef}${attrs} />
</div>`;

const doc: ComponentDoc = {
    id: 'filter-dropdown',
    title: 'FilterDropdown',
    group: 'Overlays',
    description: 'The chat-list filter menu with four fixed filters: Favourites, Archive, Unread and Assistants. Picking the active filter again sets it back to "All". It closes on a click outside.',
    importLine: "import { FilterDropdown } from '@cluaiz/sdk';",
    props: [
        { name: 'isOpen', type: 'boolean', description: 'Required. Shows the menu.' },
        { name: 'onClose', type: '() => void', description: 'Required. A pick or a click outside.' },
        { name: 'activeFilter', type: 'string', description: "Required. The current filter label, or 'All'." },
        { name: 'onFilterChange', type: '(filter: string) => void', description: "Required. Called with the picked label, or 'All' when the active one is picked again." },
        { name: 'align', type: "'left' | 'right'", default: "'right'", description: 'Which edge of the parent the menu lines up with. The parent needs position: relative.' },
        { name: 'triggerRef', type: 'RefObject<HTMLElement>', description: 'A click on the trigger does not count as outside.' },
    ],
    examples: [{ title: 'Chat filter', code: USAGE(''), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
