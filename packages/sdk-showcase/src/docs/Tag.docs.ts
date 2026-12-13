import { createElement as h, useState } from 'react';
import { Code, Flame, Image, Mic, Type } from 'lucide-react';
import { Tag } from '@cluaiz/ui/display';
import type { BadgeTone } from '@cluaiz/ui/display';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const tones: BadgeTone[] = ['neutral', 'accent', 'success', 'warning', 'danger', 'info'];
const ICONS = { none: null, flame: Flame, code: Code, image: Image, mic: Mic } as const;
const ICON_NAMES: Record<string, string> = { flame: 'Flame', code: 'Code', image: 'Image', mic: 'Mic' };

const fields: ControlField[] = [
    { name: 'tone', kind: 'select', options: tones, default: 'neutral' },
    { name: 'size', kind: 'select', options: ['sm', 'md'], default: 'md' },
    { name: 'icon', kind: 'select', options: Object.keys(ICONS), default: 'none' },
    { name: 'selected', kind: 'boolean', default: true },
    { name: 'dot', kind: 'boolean', default: false },
    { name: 'removable', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
    { name: 'label', kind: 'text', default: 'Vision' },
];

const row = (...children: React.ReactNode[]) => h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 } }, ...children);

function Custom({ values, set }: { values: ControlValues; set: (next: ControlValues) => void }) {
    const [removed, setRemoved] = useState(false);
    if (removed) return h('button', { className: 'ui-tag ui-tag-sm', onClick: () => setRemoved(false) }, 'Removed: click to bring back');
    const Icon = ICONS[values.icon as keyof typeof ICONS];
    return h(Tag, {
        tone: values.tone as BadgeTone, size: values.size as 'sm' | 'md', selected: Boolean(values.selected),
        dot: Boolean(values.dot), disabled: Boolean(values.disabled), icon: Icon ? h(Icon) : undefined,
        onClick: () => set({ ...values, selected: !values.selected }),
        onRemove: values.removable ? () => setRemoved(true) : undefined,
    }, String(values.label));
}

function code(values: ControlValues) {
    const attrs = [
        values.tone !== 'neutral' ? ` tone="${values.tone}"` : '',
        values.size !== 'md' ? ` size="${values.size}"` : '',
        values.icon !== 'none' ? ` icon={<${ICON_NAMES[String(values.icon)]} />}` : '',
        values.dot ? ' dot' : '',
        values.disabled ? ' disabled' : '',
        ' selected={selected}',
        ' onClick={() => setSelected(!selected)}',
        values.removable ? ' onRemove={() => remove()}' : '',
    ].join('');
    return `const [selected, setSelected] = useState(${Boolean(values.selected)});\n<Tag${attrs}>${values.label}</Tag>`;
}

const FILTERS = [
    { id: 'Text', icon: Type },
    { id: 'Vision', icon: Image },
    { id: 'Voice', icon: Mic },
    { id: 'Code', icon: Code },
];

function Filters() {
    const [on, setOn] = useState<string[]>(['Text']);
    const toggle = (id: string) => setOn(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
    return row(...FILTERS.map(f => h(Tag, { key: f.id, icon: h(f.icon), selected: on.includes(f.id), onClick: () => toggle(f.id) }, f.id)));
}

function Removable() {
    const [items, setItems] = useState(['qwen3-4b', 'llama-3.2-3b', 'gemma-3-1b', 'phi-4-mini']);
    return row(...items.map(name => h(Tag, { key: name, size: 'sm', onRemove: () => setItems(list => list.filter(x => x !== name)), removeLabel: `Remove ${name}` }, name)),
        items.length === 0 ? h('span', { style: { color: 'var(--text-muted)', fontSize: 'var(--text-sm)' } }, 'All removed') : null);
}

function Tones() {
    const [on, setOn] = useState('accent');
    return row(...tones.map(t => h(Tag, { key: t, tone: t, dot: true, selected: on === t, onClick: () => setOn(t) }, t)));
}

const doc: ComponentDoc = {
    id: 'tag',
    title: 'Tag',
    group: 'Display',
    description: 'A chip the user acts on: a filter that is turned on and off, or a chosen value that can be removed. At rest it is a bordered chip; selected takes a tint and an edge in its tone. For a label that is only read, use Badge.',
    importLine: "import { Tag } from '@cluaiz/ui/display';",
    props: [
        { name: 'selected', type: 'boolean', default: 'false', description: 'Selected look; sets aria-pressed when onClick is given.' },
        { name: 'tone', type: "'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'", default: "'neutral'", description: 'Colour of the dot, the icon and the selected look (neutral selects in the accent).' },
        { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'sm 24px, md 28px (--control-h-xs).' },
        { name: 'icon', type: 'ReactNode', description: 'An icon before the label, drawn at --icon-sm.' },
        { name: 'dot', type: 'boolean', default: 'false', description: 'A dot in the tone colour before the label.' },
        { name: 'onClick', type: '(event) => void', description: 'Click on the tag.' },
        { name: 'onRemove', type: '() => void', description: 'Adds a remove button; Backspace or Delete on the tag also removes it.' },
        { name: 'removeLabel', type: 'string', default: "'Remove <label>'", description: 'Accessible name of the remove button.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'No hover, not clickable, --opacity-disabled.' },
    ],
    examples: [
        {
            title: 'Filter chips',
            description: 'Several can be on at once; each click toggles one.',
            code: [
                "const [on, setOn] = useState(['Text']);",
                "const toggle = (id) => setOn(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);",
                "<Tag icon={<Type />} selected={on.includes('Text')} onClick={() => toggle('Text')}>Text</Tag>",
                "<Tag icon={<Image />} selected={on.includes('Vision')} onClick={() => toggle('Vision')}>Vision</Tag>",
            ].join('\n'),
            render: () => h(Filters),
        },
        {
            title: 'Removable',
            description: 'Chosen values, each with its own remove button.',
            code: "items.map(name => <Tag key={name} size=\"sm\" onRemove={() => remove(name)}>{name}</Tag>)",
            render: () => h(Removable),
        },
        {
            title: 'Tones',
            description: 'The tone colours the dot and the selected look; click one to select it.',
            code: tones.map(t => `<Tag tone="${t}" dot selected={on === '${t}'} onClick={() => setOn('${t}')}>${t}</Tag>`).join('\n'),
            render: () => h(Tones),
        },
        {
            title: 'States',
            code: ['<Tag>Rest</Tag>', '<Tag selected>Selected</Tag>', '<Tag tone="warning" icon={<Flame />}>Trending</Tag>', '<Tag disabled>Disabled</Tag>'].join('\n'),
            render: () => row(h(Tag, null, 'Rest'), h(Tag, { selected: true }, 'Selected'), h(Tag, { tone: 'warning', icon: h(Flame) }, 'Trending'), h(Tag, { disabled: true }, 'Disabled')),
        },
    ],
    controls: { fields, render: (values, set) => h(Custom, { values, set }), code },
};

export default doc;
