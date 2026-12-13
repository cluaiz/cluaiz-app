import { createElement as h, useState } from 'react';
import { AlertTriangle, Info, Mail, Settings } from 'lucide-react';
import { Dialog, type DialogAction, type DialogProps } from '@cluaiz/ui/overlay';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Field } from '@cluaiz/ui/form';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const ICONS = { none: null, info: Info, warning: AlertTriangle, settings: Settings, mail: Mail } as const;
type IconName = keyof typeof ICONS;

const fields: ControlField[] = [
    { name: 'size', kind: 'select', options: ['sm', 'md', 'lg', 'xl', 'full'], default: 'md' },
    { name: 'tone', kind: 'select', options: ['default', 'danger'], default: 'default' },
    { name: 'title', kind: 'text', default: 'Rename chat' },
    { name: 'description', kind: 'text', default: 'The new name shows in the sidebar.' },
    { name: 'icon', kind: 'select', options: Object.keys(ICONS), default: 'none' },
    { name: 'actions', kind: 'range', min: 0, max: 3, step: 1, default: 2 },
    { name: 'dismissible', kind: 'boolean', default: true },
    { name: 'loading', kind: 'boolean', default: false },
];

const ACTION_LABELS = ['Cancel', 'Save', 'Save and close'];

/** The footer buttons for a count of 0 to 3; the last one is the main action (danger when tone is danger). */
function actionsFor(count: number, tone: string, loading: boolean, close: () => void): DialogAction[] {
    const labels = count === 3 ? ['Cancel', 'Save draft', 'Save'] : ACTION_LABELS.slice(0, count);
    return labels.map((label, index) => {
        const last = index === labels.length - 1 && count > 1;
        return {
            label: tone === 'danger' && last ? 'Delete' : label,
            onClick: close,
            ...(last && tone === 'danger' ? { danger: true } : {}),
            ...(last && loading ? { loading: true } : {}),
        };
    });
}

function iconNode(name: string) {
    const Icon = ICONS[name as IconName];
    return Icon ? h(Icon) : undefined;
}

function CustomDemo({ values }: { values: ControlValues }) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    const props: DialogProps = {
        open,
        onOpenChange: setOpen,
        size: values.size as DialogProps['size'],
        tone: values.tone as DialogProps['tone'],
        title: String(values.title) || undefined,
        description: String(values.description) || undefined,
        icon: iconNode(String(values.icon)),
        dismissible: Boolean(values.dismissible),
        actions: actionsFor(Number(values.actions), String(values.tone), Boolean(values.loading), close),
        'aria-label': 'Example dialog',
    };
    return h('div', null,
        h(Button, { variant: values.tone === 'danger' ? 'destructive' : 'default', onClick: () => setOpen(true) }, 'Open dialog'),
        h(Dialog, props, h('p', { className: 'text-[var(--text-secondary)]' }, 'Body content goes here. It scrolls when it is taller than the window.'),
            // A Dialog that cannot be dismissed and has no buttons still needs a way out in the demo.
            !values.dismissible && Number(values.actions) === 0 ? h(Button, { variant: 'secondary', onClick: close, className: 'mt-md' }, 'Close') : null));
}

function customCode(values: ControlValues): string {
    const attrs: string[] = ['open={open}', 'onOpenChange={setOpen}'];
    if (values.size !== 'md') attrs.push(`size="${values.size}"`);
    if (values.tone !== 'default') attrs.push(`tone="${values.tone}"`);
    if (values.title) attrs.push(`title="${values.title}"`);
    if (values.description) attrs.push(`description="${values.description}"`);
    if (values.icon !== 'none') {
        const name = String(values.icon);
        attrs.push(`icon={<${name === 'warning' ? 'AlertTriangle' : name[0].toUpperCase() + name.slice(1)} />}`);
    }
    if (!values.dismissible) attrs.push('dismissible={false}');
    const actions = actionsFor(Number(values.actions), String(values.tone), Boolean(values.loading), () => {});
    const actionLines = actions.map(action => {
        const extra = `${action.danger ? ', danger: true' : ''}${action.loading ? ', loading: true' : ''}`;
        return `        { label: '${action.label}'${extra}, onClick: ${action.label === 'Cancel' ? 'close' : 'save'} },`;
    });
    return [
        'const [open, setOpen] = useState(false);',
        `<Dialog ${attrs.join(' ')}`,
        ...(actions.length ? ['    actions={[', ...actionLines, '    ]}>'] : ['>']),
        '    <p>Body content goes here.</p>',
        '</Dialog>',
    ].join('\n');
}

/** One example: a button that opens the Dialog with the given props; `body` gets a close function. */
function Example({ label, variant = 'outline', make }: { label: string; variant?: 'outline' | 'destructive'; make: (close: () => void) => Omit<DialogProps, 'open'> }) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    return h('div', null,
        h(Button, { variant, onClick: () => setOpen(true) }, label),
        h(Dialog, { ...make(close), open, onClose: close }));
}

function FormBody() {
    const [name, setName] = useState('Project notes');
    return h(Field, { label: 'Name', description: 'Up to 120 characters.',
        children: h(Input, { value: name, onChange: (e: { target: HTMLInputElement }) => setName(e.target.value), maxLength: 120 }) });
}

function SettingsBody() {
    const [stream, setStream] = useState(true);
    const [sounds, setSounds] = useState(false);
    const row = (title: string, text: string, active: boolean, toggle: () => void) =>
        h('div', { key: title, className: 'flex items-center justify-between gap-md py-md' },
            h('div', null, h('div', { className: 'font-semibold' }, title), h('p', { className: 'text-sm text-[var(--text-secondary)]' }, text)),
            h(ToggleSwitch, { active, onToggle: toggle, 'aria-label': title }));
    return h('div', { className: 'divide-y divide-[var(--border-color)]' },
        row('Stream replies', 'Show the answer while the model writes it.', stream, () => setStream(v => !v)),
        row('Sounds', 'Play a sound when a reply is done.', sounds, () => setSounds(v => !v)),
        ...Array.from({ length: 6 }, (_, i) => h('p', { key: i, className: 'py-md text-[var(--text-secondary)]' }, `Section ${i + 1}: longer settings scroll inside the Dialog body, the header and footer stay.`)));
}

const doc: ComponentDoc = {
    id: 'dialog',
    title: 'Dialog',
    group: 'Overlays',
    description: 'The one modal window. Every dialog is this component with props: a confirm is tone="danger", a form is onSubmit plus a submit action, a large panel is size="lg" or "xl". Fixed widths come from --dialog-w-sm ... -full; the look is radius-lg, bg-secondary, a 1px border and shadow-lg over a light scrim. Escape, a backdrop click and the close button close it (dismissible); Tab stays inside; focus goes back to the opener; it joins the close stack, so closeTopDialog() closes the newest one first. It opens with a short scale and fade (--motion-normal), none with Reduce motion.',
    importLine: "import { Dialog, closeTopDialog, type DialogAction } from '@cluaiz/ui/overlay';",
    props: [
        { name: 'open', type: 'boolean', description: 'Required. Shows the Dialog.' },
        { name: 'onOpenChange / onClose', type: '(open: boolean) => void / () => void', description: 'Called when it asks to close: Escape, backdrop, close button, a closeTopDialog() call.' },
        { name: 'size', type: "'sm' | 'md' | 'lg' | 'xl' | 'full'", default: "'md'", description: 'Fixed width: --dialog-w-sm (24rem), -md (32rem), -lg (42rem), -xl (56rem), -full (window minus --space-xl each side, full height).' },
        { name: 'tone', type: "'default' | 'danger'", default: "'default'", description: 'danger: role alertdialog, a warning icon, focus starts on the first (safe) button.' },
        { name: 'title', type: 'ReactNode', description: 'Heading; the accessible name (aria-labelledby).' },
        { name: 'description', type: 'ReactNode', description: 'Text under the title (aria-describedby).' },
        { name: 'icon', type: 'ReactNode', description: 'Icon left of the title, in a tinted box.' },
        { name: 'headerExtra', type: 'ReactNode', description: 'Content at the right of the header, before the close button (a Refresh button, a toggle).' },
        { name: 'children', type: 'ReactNode', description: 'The body. It scrolls inside --dialog-max-h.' },
        { name: 'actions', type: 'DialogAction[]', description: 'Footer buttons, left to right: { label, onClick, variant, loading, disabled, danger, type, autoFocus }. The SDK Button at its default size; the last one is the main action.' },
        { name: 'footer', type: 'ReactNode', description: 'Extra footer content at the left (a note, a Delete link).' },
        { name: 'dismissible', type: 'boolean', default: 'true', description: 'false: Escape, backdrop and close button do nothing (while a save runs).' },
        { name: 'showClose', type: 'boolean', default: "size !== 'sm'", description: 'The close button in the header.' },
        { name: 'initialFocus', type: 'RefObject<HTMLElement>', description: 'Element focused on open. Default: the first field of the body, else the main action.' },
        { name: 'onSubmit', type: '(event) => void', description: 'Makes the Dialog a form; Enter in a field and a type "submit" action call it.' },
        { name: 'scrollBody', type: 'boolean', default: 'true', description: 'false when the body lays out its own scroll area (tabs over a list).' },
        { name: 'bodyClassName / className', type: 'string', description: 'Extra classes on the body (p-0 for a picker) or the panel (a fixed height).' },
        { name: 'aria-label', type: 'string', description: 'Accessible name when there is no title.' },
    ],
    examples: [
        {
            title: 'Basic',
            code: [
                'const [open, setOpen] = useState(false);',
                '<Dialog open={open} onOpenChange={setOpen} title="About this chat"',
                '    actions={[{ label: \'Done\', onClick: () => setOpen(false) }]}>',
                '    <p>Created today. 12 messages.</p>',
                '</Dialog>',
            ].join('\n'),
            render: () => h(Example, { label: 'Basic', make: close => ({
                title: 'About this chat', actions: [{ label: 'Done', onClick: close }],
                children: h('p', { className: 'text-[var(--text-secondary)]' }, 'Created today. 12 messages.'),
            }) }),
        },
        {
            title: 'Confirm delete',
            description: 'A confirm is a usage, not a component: size sm, tone danger, title, description and two actions.',
            code: [
                '<Dialog open={open} onClose={close} size="sm" tone="danger"',
                '    title="Delete chat?" description="This removes the chat and its messages."',
                '    actions={[',
                "        { label: 'Cancel', onClick: close },",
                "        { label: 'Delete', danger: true, onClick: remove },",
                '    ]} />',
            ].join('\n'),
            render: () => h(Example, { label: 'Delete chat', variant: 'destructive', make: close => ({
                size: 'sm', tone: 'danger', title: 'Delete chat?', description: 'This removes the chat and its messages.',
                actions: [{ label: 'Cancel', onClick: close }, { label: 'Delete', danger: true, onClick: close }],
            }) }),
        },
        {
            title: 'Form',
            description: 'onSubmit makes the Dialog a form; the SDK Input goes in the body and the submit action in the footer.',
            code: [
                '<Dialog open={open} onClose={close} size="sm" title="Rename project" onSubmit={save}',
                '    actions={[',
                "        { label: 'Cancel', variant: 'ghost', onClick: close },",
                "        { label: 'Save', type: 'submit', disabled: !name.trim() },",
                '    ]}>',
                '    <Field label="Name"><Input value={name} onChange={e => setName(e.target.value)} /></Field>',
                '</Dialog>',
            ].join('\n'),
            render: () => h(Example, { label: 'Rename project', make: close => ({
                size: 'sm', title: 'Rename project', onSubmit: close,
                actions: [{ label: 'Cancel', variant: 'ghost', onClick: close }, { label: 'Save', type: 'submit' }],
                children: h(FormBody),
            }) }),
        },
        {
            title: 'Settings-style large',
            description: 'size lg with an icon and a long body: the body scrolls, the header and footer stay.',
            code: [
                '<Dialog open={open} onClose={close} size="lg" icon={<Settings />} title="Chat settings"',
                '    description="For this chat." actions={[{ label: \'Done\', onClick: close }]}>',
                '    <SettingsRows />',
                '</Dialog>',
            ].join('\n'),
            render: () => h(Example, { label: 'Chat settings', make: close => ({
                size: 'lg', icon: h(Settings), title: 'Chat settings', description: 'For this chat.',
                actions: [{ label: 'Done', onClick: close }], children: h(SettingsBody),
            }) }),
        },
        {
            title: 'Message',
            description: 'An information message with one button and no close button in the header.',
            code: [
                '<Dialog open={open} onClose={close} size="sm" icon={<Mail />} title="Invite sent"',
                '    description="Your teammate gets an email with a link to join."',
                "    actions={[{ label: 'OK', onClick: close }]} />",
            ].join('\n'),
            render: () => h(Example, { label: 'Invite sent', make: close => ({
                size: 'sm', icon: h(Mail), title: 'Invite sent', description: 'Your teammate gets an email with a link to join.',
                actions: [{ label: 'OK', onClick: close }],
            }) }),
        },
    ],
    controls: {
        fields,
        render: values => h(CustomDemo, { values }),
        code: customCode,
    },
};

export default doc;
