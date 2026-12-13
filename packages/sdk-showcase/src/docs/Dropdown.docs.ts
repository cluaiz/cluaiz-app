import { createElement as h, useState } from 'react';
import { Calendar, Dropdown, type DateRange, type DropdownEntry, type DropdownProps } from '@cluaiz/ui/select';
import { Button } from '@cluaiz/ui/button';
import { ArrowDownWideNarrow, ChevronDown, Code, Copy, Eye, Monitor, Sparkles, Star, X } from '@cluaiz/ui/icon/lucide';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'trigger', kind: 'select', options: ['button', 'field', 'chip', 'icon', 'custom'], default: 'button' },
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
    { name: 'select', kind: 'select', options: ['single', 'multiple', 'none'], default: 'single' },
    { name: 'align', kind: 'select', options: ['start', 'center', 'end'], default: 'start' },
    { name: 'icons', kind: 'boolean', default: true },
    { name: 'sections', kind: 'boolean', default: false },
    { name: 'submenu', kind: 'boolean', default: false },
    { name: 'searchable', kind: 'boolean', default: false },
    { name: 'disabled', kind: 'boolean', default: false },
];

/** The rows the Customize preview shows for the chosen switches. */
function customizeEntries(values: ControlValues): DropdownEntry[] {
    const icon = (component: DropdownProps['icon']) => (values.icons ? component : undefined);
    const local: DropdownEntry[] = [
        { value: 'qwen', label: 'Qwen 3 4B', icon: icon(Sparkles) },
        { value: 'llama', label: 'Llama 3.2 3B', icon: icon(Monitor) },
    ];
    const cloud: DropdownEntry[] = [
        { value: 'gemma', label: 'Gemma 3 4B', icon: icon(Star) },
        { value: 'phi', label: 'Phi 4 mini', icon: icon(Code), disabled: true },
    ];
    const more: DropdownEntry[] = values.submenu
        ? [{ value: 'more', label: 'More models', items: [{ value: 'mistral', label: 'Mistral 7B' }, { value: 'deepseek', label: 'DeepSeek R1 8B' }] }]
        : [];
    const remove: DropdownEntry[] = values.select === 'none' ? [{ type: 'separator' }, { value: 'remove', label: 'Remove', icon: icon(X), danger: true }] : [];
    return values.sections
        ? [{ type: 'section', label: 'Local' }, ...local, { type: 'section', label: 'Cloud' }, ...cloud, ...more, ...remove]
        : [...local, ...cloud, ...more, ...remove];
}

function CustomizeDemo({ values }: { values: ControlValues }) {
    const [value, setValue] = useState('qwen');
    const [chosen, setChosen] = useState<string[]>(['qwen']);
    const [last, setLast] = useState('none');
    const select = values.select as DropdownProps['select'];
    const custom = values.trigger === 'custom';
    const props: DropdownProps = {
        trigger: custom ? h(Button, { variant: 'outline', size: 'sm' }, 'Open menu') : values.trigger as DropdownProps['trigger'],
        size: values.size as DropdownProps['size'],
        select,
        align: values.align as DropdownProps['align'],
        searchable: Boolean(values.searchable),
        disabled: Boolean(values.disabled),
        options: customizeEntries(values),
        label: values.trigger === 'field' ? 'Model' : values.trigger === 'chip' ? 'Models' : select === 'none' ? 'Actions' : undefined,
        icon: values.trigger === 'icon' || (values.trigger === 'chip' && values.icons) ? ArrowDownWideNarrow : undefined,
        'aria-label': values.trigger === 'icon' ? 'Models' : undefined,
        badge: values.trigger === 'chip' || values.trigger === 'icon' ? (select === 'multiple' ? chosen.length : 0) : undefined,
        // Narrower than the panel (min 12rem), so Align visibly moves the panel to the start, centre or end of the trigger.
        className: values.trigger === 'button' || values.trigger === 'field' ? 'w-40' : undefined,
        ...(select === 'multiple' ? { values: chosen, onValuesChange: setChosen }
            : select === 'single' ? { value, onChange: setValue }
            : { onChange: setLast }),
    };
    const shown = select === 'multiple' ? chosen.join(', ') || 'nothing' : select === 'single' ? value : last;
    return h('div', { className: 'flex flex-col items-center gap-md' },
        h(Dropdown, props),
        h('p', { className: 'text-sm text-[var(--text-muted)]' }, `${select === 'none' ? 'Last action' : 'Chosen'}: ${shown}`));
}

function customizeCode(values: ControlValues): string {
    const select = String(values.select);
    const icon = (name: string) => (values.icons ? `, icon: ${name}` : '');
    const rows = [
        ...(values.sections ? ["  { type: 'section', label: 'Local' },"] : []),
        `  { value: 'qwen', label: 'Qwen 3 4B'${icon('Sparkles')} },`,
        `  { value: 'llama', label: 'Llama 3.2 3B'${icon('Monitor')} },`,
        ...(values.sections ? ["  { type: 'section', label: 'Cloud' },"] : []),
        `  { value: 'gemma', label: 'Gemma 3 4B'${icon('Star')} },`,
        `  { value: 'phi', label: 'Phi 4 mini'${icon('Code')}, disabled: true },`,
        ...(values.submenu ? ["  { value: 'more', label: 'More models', items: [{ value: 'mistral', label: 'Mistral 7B' }, { value: 'deepseek', label: 'DeepSeek R1 8B' }] },"] : []),
        ...(select === 'none' ? ["  { type: 'separator' },", `  { value: 'remove', label: 'Remove'${icon('X')}, danger: true },`] : []),
    ];
    const state = select === 'multiple' ? "const [values, setValues] = useState(['qwen']);"
        : select === 'single' ? "const [value, setValue] = useState('qwen');" : '';
    const binding = select === 'multiple' ? ' values={values} onValuesChange={setValues}'
        : select === 'single' ? ' value={value} onChange={setValue}' : ' onChange={runAction}';
    const trigger = values.trigger === 'custom' ? ' trigger={<Button variant="outline" size="sm">Open menu</Button>}' : ` trigger="${values.trigger}"`;
    const label = values.trigger === 'field' ? ' label="Model"' : values.trigger === 'chip' ? ' label="Models"' : select === 'none' && values.trigger === 'button' ? ' label="Actions"' : '';
    const attrs = [
        trigger, label,
        values.trigger === 'icon' || (values.trigger === 'chip' && values.icons) ? ' icon={ArrowDownWideNarrow}' : '',
        values.trigger === 'icon' ? ' aria-label="Models"' : '',
        ` size="${values.size}"`, ` select="${select}"`, ` align="${values.align}"`,
        values.searchable ? ' searchable' : '', values.disabled ? ' disabled' : '',
    ].join('');
    return `const options: DropdownEntry[] = [\n${rows.join('\n')}\n];\n${state ? state + '\n' : ''}<Dropdown${attrs}\n    options={options}${binding} />`;
}

function ActionMenuDemo() {
    const [last, setLast] = useState('none');
    const run = (name: string) => () => setLast(name);
    return h('div', { className: 'flex items-center gap-md' },
        h(Dropdown, {
            trigger: 'button', size: 'sm', label: 'Actions', options: [
                { value: 'summarize', label: 'Summarize', icon: Sparkles, hint: 'Ctrl+S', onSelect: run('Summarize') },
                { value: 'copy', label: 'Copy', icon: Copy, onSelect: run('Copy') },
                { value: 'preview', label: 'Preview', icon: Eye, onSelect: run('Preview') },
                { type: 'separator' },
                { value: 'delete', label: 'Delete', icon: X, danger: true, onSelect: run('Delete') },
            ],
        }),
        h('span', { className: 'text-sm text-[var(--text-muted)]' }, `Last: ${last}`));
}

const FILTER_KINDS = [
    { value: 'images', label: 'Images' },
    { value: 'documents', label: 'Documents' },
    { value: 'code', label: 'Code' },
    { value: 'starred', label: 'Starred' },
];

function FilterDemo() {
    const [kinds, setKinds] = useState<string[]>(['code']);
    return h(Dropdown, { trigger: 'chip', size: 'sm', label: 'Filters', icon: ArrowDownWideNarrow, badge: kinds.length, values: kinds, onValuesChange: setKinds, options: FILTER_KINDS });
}

const MODEL_OPTIONS = [
    { value: 'qwen', label: 'Qwen 3 4B' },
    { value: 'llama', label: 'Llama 3.2 3B' },
    { value: 'gemma', label: 'Gemma 3 4B' },
    { value: 'phi', label: 'Phi 4 mini', disabled: true },
];

function FieldDemo() {
    const [value, setValue] = useState('qwen');
    return h(Dropdown, { trigger: 'field', label: 'Model', value, onChange: setValue, options: MODEL_OPTIONS, className: 'w-72' });
}

function MultiLevelDemo() {
    const [sort, setSort] = useState('newest');
    const [formats, setFormats] = useState<string[]>([]);
    const toggle = (format: string) => () => setFormats(old => old.includes(format) ? old.filter(item => item !== format) : [...old, format]);
    const sorts = [['newest', 'Newest'], ['oldest', 'Oldest'], ['name', 'Name']];
    const formatRows = [['gguf', 'GGUF'], ['onnx', 'ONNX']];
    return h(Dropdown, {
        trigger: 'chip', size: 'sm', label: 'View', icon: ArrowDownWideNarrow, badge: formats.length, options: [
            { value: 'sort', label: 'Sort by', hint: sorts.find(([value]) => value === sort)?.[1], items: sorts.map(([value, label]) => ({ value: `sort-${value}`, label, selected: sort === value, onSelect: () => setSort(value) })) },
            { value: 'format', label: 'Format', hint: formats.length ? `${formats.length} selected` : 'All', items: formatRows.map(([value, label]) => ({ value: `format-${value}`, label, selected: formats.includes(value), keepOpen: true, onSelect: toggle(value) })) },
            { type: 'separator' },
            { value: 'clear', label: 'Clear filters', disabled: formats.length === 0, onSelect: () => setFormats([]) },
        ],
    });
}

const daysAgo = (n: number) => { const day = new Date(); day.setDate(day.getDate() - n); return day; };
const BOOKED = [daysAgo(1), daysAgo(3), daysAgo(8)];

function CalendarDemo() {
    const [range, setRange] = useState<DateRange | undefined>();
    const label = range?.from ? `${range.from.toDateString()}${range.to ? ` to ${range.to.toDateString()}` : ''}` : 'Pick dates';
    return h(Dropdown, { trigger: 'chip', size: 'sm', label, popupRole: 'dialog', 'aria-label': 'Date range' },
        h(Calendar, { dateRange: range, onDateRangeChange: setRange, bookedDates: BOOKED, filteredChatsCount: 3 }));
}

function ModelPickerDemo() {
    const [value, setValue] = useState('qwen');
    const names: Record<string, string> = { qwen: 'Qwen 3 4B', llama: 'Llama 3.2 3B', gemma: 'Gemma 3 4B', gpt: 'GPT-4.1 mini', claude: 'Claude Haiku' };
    return h(Dropdown, {
        trigger: h(Button, { variant: 'ghost', size: 'sm' }, names[value], h(ChevronDown, { size: 14 })),
        value, onChange: setValue, searchable: true, panelClassName: 'w-72', options: [
            { type: 'section', label: 'Local', hint: '3' },
            { value: 'qwen', label: names.qwen, icon: Monitor, hint: '2.5 GB' },
            { value: 'llama', label: names.llama, icon: Monitor, hint: '2.0 GB' },
            { value: 'gemma', label: names.gemma, icon: Monitor, hint: '3.1 GB' },
            { type: 'section', label: 'Cloud', hint: '2' },
            { value: 'gpt', label: names.gpt, icon: Sparkles, description: 'OpenAI' },
            { value: 'claude', label: names.claude, icon: Sparkles, description: 'Anthropic' },
        ],
    });
}

const doc: ComponentDoc = {
    id: 'dropdown',
    title: 'Dropdown',
    group: 'Inputs',
    description: 'The one dropdown of the SDK. A select, a filter, an action menu, a multi-level menu and a panel for any content (a calendar, a model list) are this component with different props. The panel opens in a portal at document.body above the page, flips when there is no room below, and has keyboard (arrows, Home, End, Enter, Escape, type-ahead) and ARIA (menu, listbox or dialog) built in. A click outside or a scroll outside closes it.',
    importLine: "import { Dropdown, DropdownItem, type DropdownEntry } from '@cluaiz/ui/select';",
    props: [
        { name: 'trigger', type: "'button' | 'field' | 'chip' | 'icon' | ReactElement", default: "'button'", description: 'What opens the panel. button: the value and a chevron. field: the label at the left, the value at the right. chip: a small filter button with a count. icon: a square icon button. An element: your own button.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Trigger height: --control-h-sm, --control-h, --control-h-lg.' },
        { name: 'options', type: 'DropdownEntry[]', description: "Rows: { value, label, icon?, description?, hint?, danger?, disabled?, selected?, keepOpen?, onSelect?, items? }, { type: 'section', label }, { type: 'separator' } or a plain string. A row with items opens a submenu." },
        { name: 'select', type: "'none' | 'single' | 'multiple'", description: 'none: actions. single: one value with a check. multiple: many values; the panel stays open. Default from the props given.' },
        { name: 'value / onChange', type: 'string / (value: string) => void', description: 'Single select (or defaultValue for its own state).' },
        { name: 'values / onValuesChange', type: 'string[] / (values: string[]) => void', description: 'Multiple select.' },
        { name: 'searchable', type: 'boolean', description: 'A search box above the rows. Default: on from 10 options.' },
        { name: 'children', type: 'ReactNode | ({ close }) => ReactNode', description: 'Any content for the panel: a Calendar, a model list, DropdownItem rows.' },
        { name: 'header / footer', type: 'ReactNode', description: 'Content above and below the rows.' },
        { name: 'label', type: 'ReactNode', description: 'Field label, chip text, or the button text of an action menu.' },
        { name: 'icon', type: 'ReactNode | IconComponent', description: 'Icon in the trigger.' },
        { name: 'badge', type: 'number', default: '0', description: 'A count on a chip or icon trigger; above 0 it gets the selected look.' },
        { name: 'align', type: "'start' | 'center' | 'end'", default: "'start'", description: 'Which edge of the trigger the panel lines up with.' },
        { name: 'side', type: "'bottom' | 'top'", default: "'bottom'", description: 'Preferred side; the panel flips when that side has no room.' },
        { name: 'popupRole', type: "'menu' | 'listbox' | 'dialog'", description: 'ARIA role of the panel. Default listbox for single and multiple, menu otherwise. Use dialog for a calendar.' },
        { name: 'open / onOpenChange / anchorRef', type: 'boolean / (open) => void / RefObject', description: 'Controlled opening; anchorRef opens the panel at an element of your own.' },
        { name: 'disabled / loading / error', type: 'boolean / boolean / string | boolean', description: 'Blocks opening; a spinner instead of the chevron; a red border and the text under the trigger.' },
        { name: 'name / required', type: 'string / boolean', description: 'Form field: the value posts under name; required blocks submit while empty.' },
        { name: 'className / triggerClassName / panelClassName', type: 'string', description: 'Classes on the wrapper, the trigger and the panel (width).' },
    ],
    examples: [
        { title: 'Action menu', code: `<Dropdown trigger="button" size="sm" label="Actions" options={[
    { value: 'summarize', label: 'Summarize', icon: Sparkles, hint: 'Ctrl+S', onSelect: summarize },
    { value: 'copy', label: 'Copy', icon: Copy, onSelect: copy },
    { value: 'preview', label: 'Preview', icon: Eye, onSelect: preview },
    { type: 'separator' },
    { value: 'delete', label: 'Delete', icon: X, danger: true, onSelect: remove },
]} />`, render: () => h(ActionMenuDemo) },
        { title: 'Filter', code: `const [kinds, setKinds] = useState(['code']);
<Dropdown trigger="chip" size="sm" label="Filters" icon={ArrowDownWideNarrow} badge={kinds.length}
    values={kinds} onValuesChange={setKinds} options={[
        { value: 'images', label: 'Images' }, { value: 'documents', label: 'Documents' },
        { value: 'code', label: 'Code' }, { value: 'starred', label: 'Starred' },
    ]} />`, render: () => h(FilterDemo) },
        { title: 'Select field', code: `const [value, setValue] = useState('qwen');
<Dropdown trigger="field" label="Model" value={value} onChange={setValue} className="w-72" options={[
    { value: 'qwen', label: 'Qwen 3 4B' }, { value: 'llama', label: 'Llama 3.2 3B' },
    { value: 'gemma', label: 'Gemma 3 4B' }, { value: 'phi', label: 'Phi 4 mini', disabled: true },
]} />`, render: () => h(FieldDemo) },
        { title: 'Multi-level', description: 'A row with items opens a submenu beside it on hover, click or the right arrow key.', code: `<Dropdown trigger="chip" size="sm" label="View" icon={ArrowDownWideNarrow} options={[
    { value: 'sort', label: 'Sort by', hint: 'Newest', items: [
        { value: 'sort-newest', label: 'Newest', selected: sort === 'newest', onSelect: () => setSort('newest') },
        { value: 'sort-name', label: 'Name', selected: sort === 'name', onSelect: () => setSort('name') },
    ] },
    { value: 'format', label: 'Format', items: [
        { value: 'format-gguf', label: 'GGUF', selected: formats.includes('gguf'), keepOpen: true, onSelect: () => toggle('gguf') },
    ] },
    { type: 'separator' },
    { value: 'clear', label: 'Clear filters', onSelect: clear },
]} />`, render: () => h(MultiLevelDemo) },
        { title: 'Calendar content', description: 'Any content goes in the panel; a calendar uses the dialog role.', code: `const [range, setRange] = useState<DateRange | undefined>();
<Dropdown trigger="chip" size="sm" label="Pick dates" popupRole="dialog" aria-label="Date range">
    <Calendar dateRange={range} onDateRangeChange={setRange} bookedDates={chatDays} filteredChatsCount={matches.length} />
</Dropdown>`, render: () => h(CalendarDemo) },
        { title: 'Model picker', description: 'Your own trigger element, sections with counts, a search box, hints and descriptions.', code: `<Dropdown trigger={<Button variant="ghost" size="sm">{name}<ChevronDown size={14} /></Button>} value={value} onChange={setValue}
    searchable panelClassName="w-72" options={[
        { type: 'section', label: 'Local', hint: '3' },
        { value: 'qwen', label: 'Qwen 3 4B', icon: Monitor, hint: '2.5 GB' },
        { type: 'section', label: 'Cloud', hint: '2' },
        { value: 'gpt', label: 'GPT-4.1 mini', icon: Sparkles, description: 'OpenAI' },
    ]} />`, render: () => h(ModelPickerDemo) },
    ],
    controls: {
        fields,
        render: values => h(CustomizeDemo, { values }),
        code: customizeCode,
    },
};

export default doc;
