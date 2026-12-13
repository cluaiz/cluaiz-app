import { createElement as h, useState } from 'react';
import { Activity, Boxes, Cpu, HardDrive, MessageSquare, MoreHorizontal, Settings, Sparkles } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardMedia, CardStat, CardTitle, type CardPadding, type CardVariant } from '@cluaiz/ui/display';
import { Badge } from '@cluaiz/ui/display';
import { Button, IconButton } from '@cluaiz/ui/button';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'variant', kind: 'select', options: ['outlined', 'plain', 'elevated'], default: 'outlined' },
    { name: 'padding', kind: 'select', options: ['none', 'sm', 'md', 'lg'], default: 'md' },
    { name: 'interactive', kind: 'boolean', default: false },
    { name: 'selected', kind: 'boolean', default: false },
    { name: 'media', kind: 'boolean', default: false },
    { name: 'actions', kind: 'boolean', default: true },
    { name: 'footer', kind: 'boolean', default: true },
    { name: 'divided footer', kind: 'boolean', default: false },
    { name: 'title', kind: 'text', default: 'Qwen 3 4B' },
    { name: 'description', kind: 'text', default: 'Text model, 2.5 GB, Q4_K_M' },
];

const W = (width: number, ...children: React.ReactNode[]) => h('div', { style: { width, maxWidth: '100%' } }, ...children);
const grid = (min: number, ...children: React.ReactNode[]) =>
    h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 'var(--space-lg)', width: '100%' } }, ...children);
const art = (icon: React.ComponentType<{ size?: number }>) =>
    h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', color: 'var(--text-muted)' } }, h(icon, { size: 32 }));
const more = h(IconButton, { size: 'sm', 'aria-label': 'More' }, h(MoreHorizontal, { size: 16 }));

function render(values: ControlValues) {
    return W(320, h(Card, {
        variant: values.variant as CardVariant, padding: values.padding as CardPadding,
        interactive: Boolean(values.interactive), selected: Boolean(values.selected),
        onClick: values.interactive ? () => {} : undefined,
    },
    values.media ? h(CardMedia, null, art(Sparkles)) : null,
    h(CardHeader, { actions: values.actions ? more : undefined },
        h(CardTitle, null, String(values.title)),
        values.description ? h(CardDescription, null, String(values.description)) : null),
    h(CardContent, null, 'Runs on 8 GB RAM. 32K context, tool calls and vision off.'),
    values.footer ? h(CardFooter, { divided: Boolean(values['divided footer']) },
        h(Button, { size: 'sm', variant: 'ghost' }, 'Details'), h(Button, { size: 'sm' }, 'Load')) : null));
}

function code(values: ControlValues) {
    const attrs = [
        values.variant !== 'outlined' ? ` variant="${values.variant}"` : '',
        values.padding !== 'md' ? ` padding="${values.padding}"` : '',
        values.interactive ? ' interactive onClick={open}' : '',
        values.selected ? ' selected' : '',
    ].join('');
    return [
        `<Card${attrs}>`,
        values.media ? '    <CardMedia src="/preview.png" alt="" />' : '',
        `    <CardHeader${values.actions ? ' actions={<IconButton size="sm" aria-label="More"><MoreHorizontal /></IconButton>}' : ''}>`,
        `        <CardTitle>${values.title}</CardTitle>`,
        values.description ? `        <CardDescription>${values.description}</CardDescription>` : '',
        '    </CardHeader>',
        '    <CardContent>Runs on 8 GB RAM. 32K context, tool calls and vision off.</CardContent>',
        values.footer ? `    <CardFooter${values['divided footer'] ? ' divided' : ''}>\n        <Button size="sm" variant="ghost">Details</Button>\n        <Button size="sm">Load</Button>\n    </CardFooter>` : '',
        '</Card>',
    ].filter(Boolean).join('\n');
}

function Selectable() {
    const [plan, setPlan] = useState('balanced');
    const plans = [
        { id: 'fast', title: 'Fast', text: 'Smaller model, quick answers.', icon: Activity },
        { id: 'balanced', title: 'Balanced', text: 'The default for most machines.', icon: Cpu },
        { id: 'quality', title: 'Quality', text: 'Largest model that fits in memory.', icon: Sparkles },
    ];
    return grid(200, ...plans.map(p => h(Card, { key: p.id, interactive: true, selected: plan === p.id, padding: 'sm', onClick: () => setPlan(p.id) },
        h(CardHeader, { actions: plan === p.id ? h(Badge, { tone: 'accent', size: 'sm' }, 'Selected') : undefined },
            h('span', { style: { color: 'var(--text-secondary)', display: 'inline-flex' } }, h(p.icon, { size: 16 })),
            h(CardTitle, null, p.title), h(CardDescription, null, p.text)))));
}

const listRow = (icon: React.ComponentType<{ size?: number }>, name: string, meta: string, badge?: React.ReactNode) =>
    h('li', { key: name, style: { display: 'flex', alignItems: 'center', gap: 'var(--space-md)', padding: 'var(--space-sm) var(--space-lg)', borderTop: 'var(--border-w-1) solid var(--border-color)' } },
        h('span', { style: { display: 'inline-flex', color: 'var(--text-muted)' } }, h(icon, { size: 16 })),
        h('span', { style: { flex: 1, minWidth: 0 } },
            h('span', { style: { display: 'block', fontSize: 'var(--text-base)', color: 'var(--text-primary)' } }, name),
            h('span', { style: { display: 'block', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' } }, meta)),
        badge ?? null);

const doc: ComponentDoc = {
    id: 'card',
    title: 'Card',
    group: 'Layout',
    description: 'A framed surface that groups one thing: a model, a setting group, a figure, a list. Three variants (outlined, plain, elevated), an interactive and a selected state, four paddings, and parts for a header with actions, media, a footer and a stat. Corner --radius-lg, fill --bg-secondary, no glow.',
    importLine: "import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, CardMedia, CardStat } from '@cluaiz/ui/display';",
    props: [
        { name: 'variant', type: "'outlined' | 'plain' | 'elevated'", default: "'outlined'", description: 'Card: outlined has a 1px --border-color edge; plain is the fill only; elevated adds --shadow-sm for a card over other content.' },
        { name: 'interactive', type: 'boolean', default: 'false', description: 'Card: one click target. Hover --bg-tertiary with --border-strong; focusable, Enter and Space click.' },
        { name: 'selected', type: 'boolean', default: 'false', description: 'Card: --accent-color edge; aria-pressed when interactive.' },
        { name: 'padding', type: "'none' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Card: 0, --space-md, --space-lg, --space-xl. Media and a divided footer bleed to the edge.' },
        { name: 'actions', type: 'ReactNode', description: 'CardHeader: buttons or a menu on the right of the title.' },
        { name: 'divided', type: 'boolean', default: 'false', description: 'CardFooter: a line above the footer, edge to edge.' },
        { name: 'src / alt / ratio', type: 'string', default: "ratio '16 / 9'", description: 'CardMedia: an image, or pass children for any preview.' },
        { name: 'label / value / delta / trend / icon', type: 'ReactNode', description: "CardStat: a figure with its label and a change; trend 'up' | 'down' | 'neutral' colours the delta." },
        { name: 'className', type: 'string', description: 'Extra classes on any part. Every part passes native div attributes on.' },
    ],
    examples: [
        {
            title: 'Header and actions',
            description: 'The common card: title, description, a menu on the right, text and the actions at the end.',
            code: [
                '<Card>',
                '    <CardHeader actions={<IconButton size="sm" aria-label="More"><MoreHorizontal /></IconButton>}>',
                '        <CardTitle>Qwen 3 4B</CardTitle>',
                '        <CardDescription>Text model, 2.5 GB, Q4_K_M</CardDescription>',
                '    </CardHeader>',
                '    <CardContent>Runs on 8 GB RAM. 32K context.</CardContent>',
                '    <CardFooter>',
                '        <Button size="sm" variant="ghost">Details</Button>',
                '        <Button size="sm">Load</Button>',
                '    </CardFooter>',
                '</Card>',
            ].join('\n'),
            render: () => W(340, h(Card, null,
                h(CardHeader, { actions: more }, h(CardTitle, null, 'Qwen 3 4B'), h(CardDescription, null, 'Text model, 2.5 GB, Q4_K_M')),
                h(CardContent, null, 'Runs on 8 GB RAM. 32K context.'),
                h(CardFooter, null, h(Button, { size: 'sm', variant: 'ghost' }, 'Details'), h(Button, { size: 'sm' }, 'Load')))),
        },
        {
            title: 'Variants',
            description: 'outlined on the page, plain inside a panel that already has a border, elevated over other content.',
            code: ['<Card variant="outlined">...</Card>', '<Card variant="plain">...</Card>', '<Card variant="elevated">...</Card>'].join('\n'),
            render: () => grid(200, ...(['outlined', 'plain', 'elevated'] as CardVariant[]).map(v => h(Card, { key: v, variant: v },
                h(CardHeader, null, h(CardTitle, null, v), h(CardDescription, null, v === 'outlined' ? '1px border' : v === 'plain' ? 'Fill only' : 'Fill and --shadow-sm')),
                h(CardContent, null, 'Same parts, same padding.')))),
        },
        {
            title: 'Interactive and selectable',
            description: 'The whole card is the button: a one-of-many choice. Click, or Tab then Enter.',
            code: [
                "const [plan, setPlan] = useState('balanced');",
                "<Card interactive selected={plan === 'fast'} padding=\"sm\" onClick={() => setPlan('fast')}>",
                '    <CardHeader><CardTitle>Fast</CardTitle><CardDescription>Smaller model, quick answers.</CardDescription></CardHeader>',
                '</Card>',
            ].join('\n'),
            render: () => h(Selectable),
        },
        {
            title: 'Media card',
            description: 'CardMedia sits at the top and bleeds to the card edge; the corner follows the card.',
            code: [
                '<Card padding="sm">',
                '    <CardMedia src="/apps/notes.png" alt="Notes app" />',
                '    <CardHeader><CardTitle>Notes</CardTitle><CardDescription>Write and search notes with the local model.</CardDescription></CardHeader>',
                '    <CardFooter><Button size="sm">Open</Button></CardFooter>',
                '</Card>',
            ].join('\n'),
            render: () => grid(220,
                h(Card, { padding: 'sm' }, h(CardMedia, null, art(MessageSquare)),
                    h(CardHeader, null, h(CardTitle, null, 'Notes'), h(CardDescription, null, 'Write and search notes with the local model.')),
                    h(CardFooter, null, h(Button, { size: 'sm' }, 'Open'))),
                h(Card, { padding: 'sm', interactive: true, onClick: () => {} }, h(CardMedia, { ratio: '4 / 3' }, art(Boxes)),
                    h(CardHeader, { actions: h(Badge, { tone: 'success', size: 'sm', dot: true }, 'Installed') }, h(CardTitle, null, 'Workflows'), h(CardDescription, null, 'Run steps on a schedule.')))),
        },
        {
            title: 'Stat cards',
            description: 'A figure with its label and the change since the last period.',
            code: [
                '<Card padding="sm"><CardStat icon={<Cpu />} label="Tokens per second" value="42.7" delta="+8% since update" trend="up" /></Card>',
                '<Card padding="sm"><CardStat icon={<HardDrive />} label="Disk used" value="18.4 GB" delta="3 models" /></Card>',
                '<Card padding="sm"><CardStat icon={<Activity />} label="Failed runs" value="2" delta="+2 today" trend="down" /></Card>',
            ].join('\n'),
            render: () => grid(180,
                h(Card, { padding: 'sm' }, h(CardStat, { icon: h(Cpu), label: 'Tokens per second', value: '42.7', delta: '+8% since update', trend: 'up' })),
                h(Card, { padding: 'sm' }, h(CardStat, { icon: h(HardDrive), label: 'Disk used', value: '18.4 GB', delta: '3 models' })),
                h(Card, { padding: 'sm' }, h(CardStat, { icon: h(Activity), label: 'Failed runs', value: '2', delta: '+2 today', trend: 'down' }))),
        },
        {
            title: 'List card',
            description: 'padding="none" with a header row and full-width rows; each row draws its own line.',
            code: [
                '<Card padding="none">',
                '    <CardHeader actions={<Button size="sm" variant="ghost">View all</Button>} style={{ padding: "var(--space-md) var(--space-lg)" }}>',
                '        <CardTitle>Installed models</CardTitle>',
                '    </CardHeader>',
                '    <ul>{models.map(m => <li key={m.id}>...</li>)}</ul>',
                '</Card>',
            ].join('\n'),
            render: () => W(380, h(Card, { padding: 'none', style: { gap: 0, overflow: 'hidden' } },
                h(CardHeader, { actions: h(Button, { size: 'sm', variant: 'ghost' }, 'View all'), style: { padding: 'var(--space-md) var(--space-lg)' } },
                    h(CardTitle, null, 'Installed models')),
                h('ul', { style: { listStyle: 'none', margin: 0, padding: 0 } },
                    listRow(Sparkles, 'Qwen 3 4B', 'Text, 2.5 GB', h(Badge, { tone: 'success', size: 'sm', dot: true }, 'Loaded')),
                    listRow(Boxes, 'Gemma 3 1B', 'Text, 0.8 GB'),
                    listRow(Settings, 'Whisper base', 'Voice, 0.1 GB', h(Badge, { size: 'sm' }, 'ONNX'))))),
        },
    ],
    controls: { fields, render, code },
};

export default doc;
