import { createElement as h } from 'react';
import { CheckCircle2, Cpu, Pin, Sparkles } from 'lucide-react';
import { Badge, type BadgeTone, type BadgeVariant } from '@cluaiz/ui/display';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const tones: BadgeTone[] = ['neutral', 'accent', 'success', 'warning', 'danger', 'info'];
const variants: BadgeVariant[] = ['soft', 'solid', 'outline'];
const ICONS = { none: null, check: CheckCircle2, sparkles: Sparkles, cpu: Cpu, pin: Pin } as const;
const ICON_NAMES: Record<string, string> = { check: 'CheckCircle2', sparkles: 'Sparkles', cpu: 'Cpu', pin: 'Pin' };

const fields: ControlField[] = [
    { name: 'tone', kind: 'select', options: tones, default: 'neutral' },
    { name: 'variant', kind: 'select', options: variants, default: 'soft' },
    { name: 'size', kind: 'select', options: ['sm', 'md'], default: 'md' },
    { name: 'icon', kind: 'select', options: Object.keys(ICONS), default: 'none' },
    { name: 'dot', kind: 'boolean', default: false },
    { name: 'label', kind: 'text', default: 'Ready' },
];

const row = (...children: React.ReactNode[]) => h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 } }, ...children);
const grid = (...children: React.ReactNode[]) => h('div', { style: { display: 'flex', flexDirection: 'column', gap: 12 } }, ...children);

function render(values: ControlValues) {
    const Icon = ICONS[values.icon as keyof typeof ICONS];
    return h(Badge, {
        tone: values.tone as BadgeTone, variant: values.variant as BadgeVariant, size: values.size as 'sm' | 'md',
        dot: Boolean(values.dot), icon: Icon ? h(Icon) : undefined,
    }, String(values.label));
}

function code(values: ControlValues) {
    const attrs = [
        values.tone !== 'neutral' ? ` tone="${values.tone}"` : '',
        values.variant !== 'soft' ? ` variant="${values.variant}"` : '',
        values.size !== 'md' ? ` size="${values.size}"` : '',
        values.icon !== 'none' ? ` icon={<${ICON_NAMES[String(values.icon)]} />}` : '',
        values.dot ? ' dot' : '',
    ].join('');
    return `<Badge${attrs}>${values.label}</Badge>`;
}

const doc: ComponentDoc = {
    id: 'badge',
    title: 'Badge',
    group: 'Display',
    description: 'A small label that is read, not clicked: a status, a count, a category. tone says what it means (six tones, each its own colour), variant says how loud it is. For something the user clicks or removes, use Tag.',
    importLine: "import { Badge } from '@cluaiz/ui/display';",
    props: [
        { name: 'tone', type: "'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'", default: "'neutral'", description: 'Meaning and colour: --text-secondary, --accent-color or a --status-* colour.' },
        { name: 'variant', type: "'soft' | 'solid' | 'outline'", default: "'soft'", description: 'soft: 14% tint of the tone. solid: the tone as fill. outline: a tone edge on no fill.' },
        { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'sm 16px with --text-2xs; md 20px with --text-xs.' },
        { name: 'icon', type: 'ReactNode', description: 'An icon before the label, drawn at --icon-xs.' },
        { name: 'dot', type: 'boolean', default: 'false', description: 'A status dot in the tone colour before the label.' },
        { name: 'children', type: 'ReactNode', description: 'Label.' },
        { name: 'className', type: 'string', description: 'Extra classes. Every native span attribute is passed on.' },
    ],
    examples: [
        {
            title: 'Tones and variants',
            description: 'Each row is one variant; each column one tone. The six tones never share a colour.',
            code: variants.map(v => tones.map(t => `<Badge tone="${t}"${v === 'soft' ? '' : ` variant="${v}"`}>${t}</Badge>`).join('\n')).join('\n\n'),
            render: () => grid(...variants.map(v => row(...tones.map(t => h(Badge, { key: t, tone: t, variant: v }, t))))),
        },
        {
            title: 'Status with a dot',
            description: 'A run or job state: the dot carries the colour, the word carries the meaning.',
            code: [
                '<Badge tone="success" dot>Running</Badge>',
                '<Badge tone="warning" dot>Queued</Badge>',
                '<Badge tone="danger" dot>Failed</Badge>',
                '<Badge dot variant="outline">Cancelled</Badge>',
            ].join('\n'),
            render: () => row(
                h(Badge, { tone: 'success', dot: true }, 'Running'),
                h(Badge, { tone: 'warning', dot: true }, 'Queued'),
                h(Badge, { tone: 'danger', dot: true }, 'Failed'),
                h(Badge, { dot: true, variant: 'outline' }, 'Cancelled')),
        },
        {
            title: 'With an icon',
            code: [
                '<Badge tone="success" icon={<CheckCircle2 />}>Installed</Badge>',
                '<Badge tone="accent" icon={<Sparkles />}>Recommended</Badge>',
                '<Badge icon={<Cpu />}>CPU</Badge>',
                '<Badge variant="outline" icon={<Pin />}>Pinned</Badge>',
            ].join('\n'),
            render: () => row(
                h(Badge, { tone: 'success', icon: h(CheckCircle2) }, 'Installed'),
                h(Badge, { tone: 'accent', icon: h(Sparkles) }, 'Recommended'),
                h(Badge, { icon: h(Cpu) }, 'CPU'),
                h(Badge, { variant: 'outline', icon: h(Pin) }, 'Pinned')),
        },
        {
            title: 'Sizes and counts',
            description: 'sm sits next to a list row or a tab label; md next to a title.',
            code: [
                '<Badge size="sm">sm</Badge>',
                '<Badge>md</Badge>',
                '<Badge size="sm" tone="accent" variant="solid">12</Badge>',
                '<Badge tone="accent" variant="solid">128</Badge>',
            ].join('\n'),
            render: () => row(
                h(Badge, { size: 'sm' }, 'sm'), h(Badge, null, 'md'),
                h(Badge, { size: 'sm', tone: 'accent', variant: 'solid' }, '12'),
                h(Badge, { tone: 'accent', variant: 'solid' }, '128')),
        },
    ],
    controls: { fields, render, code },
};

export default doc;
