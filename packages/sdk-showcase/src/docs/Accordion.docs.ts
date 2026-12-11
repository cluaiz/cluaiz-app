import { createElement as h, useState } from 'react';
import { AccordionGroup, AccordionItem } from '../../../sdk/src/ui/content/Accordion';
import { Sparkles } from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

function Demo() {
    const [open, setOpen] = useState(true);
    const [selected, setSelected] = useState('a');
    return h('div', { style: { width: 300 } }, h(AccordionGroup, {
        icon: h(Sparkles, { size: 14 }), title: 'Models', count: 2, open, onToggle: () => setOpen(!open),
        children: [
            h(AccordionItem, { key: 'a', selected: selected === 'a', onClick: () => setSelected('a'), children: 'Qwen 3 4B' }),
            h(AccordionItem, { key: 'b', selected: selected === 'b', onClick: () => setSelected('b'), children: 'Gemma 3 1B' }),
        ],
    }));
}

const doc: ComponentDoc = {
    id: 'accordion',
    title: 'Accordion',
    group: 'Display',
    description: 'AccordionGroup is a collapsible section with an icon, title and count; AccordionItem is one selectable row inside it. Groups nest with level="subgroup".',
    importLine: "import { AccordionGroup, AccordionItem } from '@cluaiz/sdk';",
    props: [
        { name: 'icon', type: 'ReactNode', description: 'Required (group). Icon before the title.' },
        { name: 'title', type: 'string', description: 'Required (group). Section name. On AccordionItem: optional native title.' },
        { name: 'count', type: 'ReactNode', description: 'Required (group). Shown at the right.' },
        { name: 'open', type: 'boolean', description: 'Required (group). Expanded or not.' },
        { name: 'onToggle', type: '() => void', description: 'Required (group). Header clicked.' },
        { name: 'level', type: "'group' | 'subgroup'", default: "'group'", description: 'Group style; subgroup is smaller, for nesting.' },
        { name: 'marks', type: 'ReactNode', description: 'Shown before the count, for example a progress mark.' },
        { name: 'selected', type: 'boolean', description: 'Required (item). Accent look.' },
        { name: 'onClick', type: '() => void', description: 'Required (item). Row clicked.' },
        { name: 'action', type: 'ReactNode', description: 'Item: control beside the row.' },
        { name: 'children', type: 'ReactNode', description: 'Required. Group body or item label.' },
    ],
    examples: [
        {
            title: 'Group with items',
            code: [
                'const [open, setOpen] = useState(true);',
                "const [selected, setSelected] = useState('a');",
                '<AccordionGroup icon={<Lucide.Sparkles size={14} />} title="Models" count={2} open={open} onToggle={() => setOpen(!open)}>',
                "    <AccordionItem selected={selected === 'a'} onClick={() => setSelected('a')}>Qwen 3 4B</AccordionItem>",
                "    <AccordionItem selected={selected === 'b'} onClick={() => setSelected('b')}>Gemma 3 1B</AccordionItem>",
                '</AccordionGroup>',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
