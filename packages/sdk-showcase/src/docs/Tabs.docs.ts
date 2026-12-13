import { createElement as h, useState } from 'react';
import { Tabs, type TabItem, type TabsSize, type TabsVariant } from '@cluaiz/ui/navigation';
import { Code, Eye, Monitor, Palette, Sparkles } from '@cluaiz/ui/icon/lucide';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'variant', kind: 'select', options: ['underline', 'pill', 'segment', 'track', 'sidebar', 'attached'], default: 'underline' },
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
    { name: 'icons', kind: 'boolean', default: false },
    { name: 'badge', kind: 'boolean', default: false },
    { name: 'disabled item', kind: 'boolean', default: false },
    { name: 'fullWidth', kind: 'boolean', default: false },
    { name: 'many tabs', kind: 'boolean', default: false },
    { name: 'overflow', kind: 'boolean', default: true },
];

const ICONS = [Sparkles, Monitor, Palette];

const BASE = [{ id: 'chat', label: 'Chat' }, { id: 'models', label: 'Models' }, { id: 'tools', label: 'Tools' }];
const MORE = [{ id: 'memory', label: 'Memory' }, { id: 'voice', label: 'Voice' }, { id: 'vision', label: 'Vision' }, { id: 'agents', label: 'Agents' }, { id: 'workflows', label: 'Workflows' }];

function customItems(values: ControlValues): TabItem[] {
    return [...BASE, ...(values['many tabs'] ? MORE : [])].map((item, i) => ({
        ...item,
        ...(values.icons ? { icon: ICONS[i % ICONS.length] } : {}),
        ...(values.badge && i === 1 ? { badge: 12 } : {}),
        ...(values['disabled item'] && i === 2 ? { disabled: true } : {}),
    }));
}

function CustomDemo({ values }: { values: ControlValues }) {
    const [value, setValue] = useState('chat');
    const variant = values.variant as TabsVariant;
    const width = variant === 'sidebar' ? 240 : values.fullWidth ? 420 : values['many tabs'] ? 360 : undefined;
    return h('div', { style: { width, maxWidth: '100%' } },
        h(Tabs, {
            'aria-label': 'Sections', variant, size: values.size as TabsSize, fullWidth: Boolean(values.fullWidth),
            overflow: values.overflow !== false,
            items: customItems(values), value, onChange: setValue,
        }));
}

function customCode(values: ControlValues): string {
    const item = (id: string, label: string, i: number) => {
        const parts = [`id: '${id}'`, `label: '${label}'`];
        if (values.icons) parts.push(`icon: ${['Sparkles', 'Monitor', 'Palette'][i % 3]}`);
        if (values.badge && i === 1) parts.push('badge: 12');
        if (values['disabled item'] && i === 2) parts.push('disabled: true');
        return `    { ${parts.join(', ')} },`;
    };
    const attrs = [
        values.variant !== 'underline' ? ` variant="${values.variant}"` : '',
        values.size !== 'md' ? ` size="${values.size}"` : '',
        values.fullWidth ? ' fullWidth' : '',
        values.overflow === false ? ' overflow={false}' : '',
    ].join('');
    const extra = values['many tabs'] ? MORE.map((tab, i) => item(tab.id, tab.label, i + 3)) : [];
    return [
        "const [value, setValue] = useState('chat');",
        `<Tabs aria-label="Sections"${attrs} value={value} onChange={setValue} items={[`,
        item('chat', 'Chat', 0),
        item('models', 'Models', 1),
        item('tools', 'Tools', 2),
        ...extra,
        ']} />',
    ].join('\n');
}

/** One example per place the App uses tabs; each is the same component with another variant. */
function Example({ variant, size, items, initial, width, fullWidth }: {
    variant: TabsVariant; size?: TabsSize; items: TabItem[]; initial: string; width?: number; fullWidth?: boolean;
}) {
    const [value, setValue] = useState(initial);
    return h('div', { style: { width, maxWidth: '100%' } }, h(Tabs, { 'aria-label': 'Example', variant, size, fullWidth, items, value, onChange: setValue }));
}

const MANY = ['Overview', 'Install', 'Models', 'Voice', 'Vision', 'Memory', 'Tools', 'Agents', 'Workflows', 'Settings'].map(label => ({ id: label.toLowerCase(), label }));
const STUDIO = [{ id: 'build', label: 'Build' }, { id: 'sdk', label: 'UI SDK' }, { id: 'app', label: 'App API' }, { id: 'cep', label: 'CEP & Engine' }, { id: 'preview', label: 'Preview' }];
const VIEW = [{ id: 'preview', label: 'Preview', icon: Eye }, { id: 'code', label: 'Code', icon: Code }];
const FILTERS = [{ id: 'All', label: 'All' }, { id: 'Pinned', label: 'Pinned' }, { id: 'Project', label: 'Project' }, { id: 'Archive', label: 'Archive' }];
const FORMAT = [{ id: 'gguf', label: 'GGUF Schemas' }, { id: 'onnx', label: 'ONNX Schemas' }];
const PLACE = [{ id: 'local', label: 'Local', badge: 8 }, { id: 'cloud', label: 'Cloud', badge: 3 }];
const SETTINGS = [{ id: 'general', label: 'General' }, { id: 'engine', label: 'Engine & Models' }, { id: 'inference', label: 'Inference' }, { id: 'security', label: 'Security & Access' }];
const FILES = [
    { id: 'main.ts', label: 'main.ts', onClose: () => {} },
    { id: 'App.tsx', label: 'App.tsx', onClose: () => {} },
    { id: 'README.md', label: 'README.md', onClose: () => {} },
];

const example = (title: string, description: string, props: Parameters<typeof Example>[0], code: string) => ({
    title, description, code, render: () => h(Example, props),
});

const doc: ComponentDoc = {
    id: 'tabs',
    title: 'Tabs',
    group: 'Layout',
    description: 'The one tab component: rows of tabs, one-of-many switches, vertical section lists and open-file tabs. Only the variant changes the look; hover is the theme hover layer, selected is a raised chip (pill, segment), a solid chip in the text colour on a bordered track (track), an accent bar (underline) or the selected fill (sidebar), as in the App screens. Tabs that do not fit the width move into a More menu at the end. Arrow keys, Home and End move between tabs.',
    importLine: "import { Tabs, type TabItem } from '@cluaiz/ui/navigation';",
    props: [
        { name: 'items', type: '(TabItem | string)[]', description: 'Required. { id, label, icon?, badge?, disabled?, title?, panel?, onClose?, closeLabel?, onContextMenu? } or an id string.' },
        { name: 'value', type: 'string', description: 'Required. The selected tab id.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Required. Called with the chosen tab, also on a click on the selected one.' },
        { name: 'variant', type: "'underline' | 'pill' | 'segment' | 'track' | 'sidebar' | 'attached'", default: "'underline'", description: 'The look. track is a bordered track with a solid selected chip; sidebar is vertical; attached joins the panel under it.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Height and side padding from --control-h-* and --control-px-*.' },
        { name: 'fullWidth', type: 'boolean', default: 'false', description: 'The tabs share the full width equally.' },
        { name: 'overflow', type: 'boolean', default: 'true', description: 'Tabs that do not fit move into a More menu at the end (hover, click or keyboard opens it); the selected tab stays shown. Not for sidebar or fullWidth.' },
        { name: 'moreLabel', type: 'string', default: "'More'", description: 'Label of the More item.' },
        { name: 'activation', type: "'auto' | 'manual'", default: "'auto'", description: 'manual: Arrow keys only move focus, Enter or Space selects.' },
        { name: 'aria-label', type: 'string', description: 'Name of the tab list for screen readers.' },
        { name: 'id', type: 'string', description: 'Base for the tab and panel ids; generated when left out.' },
        { name: 'className', type: 'string', description: 'Classes on the tab list.' },
        { name: 'panelClassName', type: 'string', description: 'Classes on the tab panel, when items carry a panel.' },
    ],
    examples: [
        example('App Studio sections', 'underline: the top tabs of App Studio and the sections of dialogs and pages.',
            { variant: 'underline', items: STUDIO, initial: 'build' },
            "<Tabs aria-label=\"App Studio\" value={panel} onChange={setPanel} items={[\n    { id: 'build', label: 'Build' },\n    { id: 'sdk', label: 'UI SDK' },\n    { id: 'app', label: 'App API' },\n    { id: 'cep', label: 'CEP & Engine' },\n    { id: 'preview', label: 'Preview' },\n]} />"),
        example('Preview and Code', 'track: the Preview / Code switch of this showcase.',
            { variant: 'track', size: 'sm', items: VIEW, initial: 'preview' },
            "<Tabs variant=\"track\" size=\"sm\" aria-label=\"View\" value={view} onChange={setView} items={[\n    { id: 'preview', label: 'Preview', icon: Eye },\n    { id: 'code', label: 'Code', icon: Code },\n]} />"),
        example('Many tabs in a narrow box', 'Ten tabs in 320px: the ones that do not fit move into More at the end. Hover or click More, or reach it with Arrow Right, and pick a tab; the selected tab always stays in the row.',
            { variant: 'underline', items: MANY, initial: 'overview', width: 320 },
            "<div style={{ width: 320 }}>\n    <Tabs aria-label=\"Sections\" value={section} onChange={setSection}\n        items={['Overview', 'Install', 'Models', 'Voice', 'Vision', 'Memory', 'Tools', 'Agents', 'Workflows', 'Settings']\n            .map(label => ({ id: label.toLowerCase(), label }))} />\n</div>"),
        example('Chat filters', 'pill: the filter row above the chat list in the sidebar.',
            { variant: 'pill', size: 'sm', items: FILTERS, initial: 'All' },
            "<Tabs variant=\"pill\" size=\"sm\" aria-label=\"Chat filters\" value={filter} onChange={setFilter}\n    items={['All', 'Pinned', 'Project', 'Archive']} />"),
        example('Model format', 'segment: a short one-of-many choice, such as GGUF or ONNX in Settings > Inference.',
            { variant: 'segment', items: FORMAT, initial: 'gguf' },
            "<Tabs variant=\"segment\" aria-label=\"Model format\" value={format} onChange={setFormat} items={[\n    { id: 'gguf', label: 'GGUF Schemas' },\n    { id: 'onnx', label: 'ONNX Schemas' },\n]} />"),
        example('Local and Cloud models', 'segment, full width with badges: the model picker of the chat input.',
            { variant: 'segment', size: 'sm', fullWidth: true, items: PLACE, initial: 'local', width: 320 },
            "<Tabs variant=\"segment\" size=\"sm\" fullWidth aria-label=\"Model place\" value={place} onChange={setPlace} items={[\n    { id: 'local', label: 'Local', badge: 8 },\n    { id: 'cloud', label: 'Cloud', badge: 3 },\n]} />"),
        example('Settings sections', 'sidebar: the section list of Settings and of the profile in the sidebar.',
            { variant: 'sidebar', items: SETTINGS, initial: 'general', width: 240 },
            "<Tabs variant=\"sidebar\" aria-label=\"Settings\" value={section} onChange={setSection} items={[\n    { id: 'general', label: 'General' },\n    { id: 'engine', label: 'Engine & Models' },\n    { id: 'inference', label: 'Inference' },\n    { id: 'security', label: 'Security & Access' },\n]} />"),
        example('Open files', 'attached: the open files over the editor; each tab can be closed.',
            { variant: 'attached', size: 'sm', items: FILES, initial: 'main.ts' },
            "<Tabs variant=\"attached\" size=\"sm\" aria-label=\"Open files\" value={active} onChange={setActive}\n    items={files.map(file => ({ id: file.path, label: file.name, onClose: () => close(file.path) }))} />"),
    ],
    controls: {
        fields,
        render: values => h(CustomDemo, { values }),
        code: customCode,
    },
};

export default doc;
