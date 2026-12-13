import { createElement as h } from 'react';
import { toast, ToastContainer } from '@cluaiz/ui/feedback';
import type { ToastOptions, ToastPosition, ToastType } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const TYPES: ToastType[] = ['success', 'error', 'warning', 'info', 'prompt', 'loading'];
const POSITIONS: ToastPosition[] = ['bottom-right', 'bottom-center', 'bottom-left', 'top-right', 'top-center', 'top-left'];

const fields: ControlField[] = [
    { name: 'type', kind: 'select', options: TYPES, default: 'success' },
    { name: 'message', kind: 'text', default: 'qwen3-4b is ready to load.' },
    { name: 'title', kind: 'text', default: 'Model downloaded' },
    { name: 'description', kind: 'text', default: '' },
    { name: 'actionLabel', kind: 'text', default: 'Load' },
    { name: 'cancelLabel', kind: 'text', default: '' },
    { name: 'duration', kind: 'range', min: 0, max: 10000, step: 500, unit: 'ms', default: 4000 },
    { name: 'dismissible', kind: 'boolean', default: true },
    { name: 'swipe', kind: 'boolean', default: true },
    { name: 'position', kind: 'select', options: POSITIONS, default: 'bottom-right' },
    { name: 'icon', kind: 'boolean', default: true },
    { name: 'closeButton', kind: 'boolean', default: true },
    { name: 'spinner', kind: 'boolean', default: true },
];

/** The options object the Customize values stand for (only what differs from the defaults). */
function optionsOf(v: ControlValues): ToastOptions {
    const o: ToastOptions = { type: v.type as ToastType };
    if (v.title) o.title = String(v.title);
    if (v.description) o.description = String(v.description);
    if (v.actionLabel) o.action = { label: String(v.actionLabel), onClick: () => {} };
    if (v.cancelLabel) o.cancel = { label: String(v.cancelLabel) };
    if (v.duration !== 4000) o.duration = Number(v.duration);
    if (v.dismissible === false) o.dismissible = false;
    if (v.swipe === false) o.swipe = false;
    if (v.position !== 'bottom-right') o.position = v.position as ToastPosition;
    if (v.icon === false) o.icon = false;
    if (v.closeButton === false) o.closeButton = false;
    if (v.spinner === false) o.spinner = false;
    return o;
}

function codeOf(v: ControlValues): string {
    const o = optionsOf(v);
    const lines = Object.entries(o).map(([k, val]) => {
        if (k === 'action') return `    action: { label: '${(val as { label: string }).label}', onClick: () => {} },`;
        if (k === 'cancel') return `    cancel: { label: '${(val as { label: string }).label}' },`;
        return `    ${k}: ${typeof val === 'string' ? `'${val}'` : String(val)},`;
    });
    return `// once, near the app root\n<ToastContainer />\n\ntoast('${v.message}', {\n${lines.join('\n')}\n});`;
}

const wrap = (children: unknown[]) => h('div', { className: 'flex flex-wrap items-center gap-[var(--sc-s3)]' }, ...(children as never[]));

const doc: ComponentDoc = {
    id: 'toast',
    title: 'Toast',
    group: 'Overlays',
    description:
        'Short notices at the edge of the window. Render one ToastContainer near the app root, then call toast(message, options) or a shortcut (toast.success, error, warning, info, prompt, loading, promise) from anywhere. Every toast can be swiped toward the edge, closed with its X or Escape, and shows a line with the time left; hover or focus pauses it. Each call returns an id for toast.update and toast.dismiss.',
    importLine: "import { toast, ToastContainer } from '@cluaiz/ui/feedback';",
    props: [
        { name: 'toast(message, options?)', type: '(message: string, options?: ToastOptions) => string', description: 'Shows a toast and returns its id.' },
        { name: 'type', type: "'success' | 'error' | 'warning' | 'info' | 'prompt' | 'loading'", default: "'info'", description: 'Icon and status colour (--status-success, -error, -warning, -info; prompt uses --accent-color).' },
        { name: 'title', type: 'string', description: 'Bold first line; the message moves under it.' },
        { name: 'description', type: 'string', description: 'Extra line under the message.' },
        { name: 'action', type: "{ label; onClick; isDestructive?; variant?: 'primary' | 'secondary' }", description: 'Main button (SDK Button, size sm). A click runs onClick and closes the toast.' },
        { name: 'cancel', type: '{ label; onClick? }', description: 'Quiet second button. A click closes the toast.' },
        { name: 'duration', type: 'number', default: '4000', description: 'Ms before it closes by itself; 0 keeps it. Prompt defaults to 0; loading always stays.' },
        { name: 'dismissible', type: 'boolean', default: 'true', description: 'Close button, Escape and swipe. Loading toasts are never dismissible.' },
        { name: 'swipe', type: 'boolean', default: 'true', description: 'Swipe toward the screen edge to close.' },
        { name: 'position', type: "'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'", description: "This toast's stack; default is the container's position ('bottom-right')." },
        { name: 'icon', type: 'ReactNode | false', description: 'Custom icon, or false for none.' },
        { name: 'closeButton', type: 'boolean', default: 'true', description: 'Shows the close (X) button. With false a dismissible toast still closes on Escape, swipe and its timer.' },
        { name: 'spinner', type: 'boolean', default: 'true', description: 'Shows the spinning loader of a loading toast; false leaves the loading toast without an icon.' },
        { name: 'onDismiss', type: '(reason) => void', description: "Called once on close: 'timeout', 'swipe', 'action', 'cancel', 'close' or 'escape'." },
        { name: 'toast.success / error / warning / info / loading', type: '(message, options?) => string', description: 'toast() with that type.' },
        { name: 'toast.prompt', type: '(message, action, options?) => string', description: 'A toast with an action button; stays until closed unless a duration is given.' },
        { name: 'toast.promise', type: '(promise, { loading, success, error }, options?) => Promise<T>', description: 'Loading toast that turns into success or error.' },
        { name: 'toast.update / dismiss / clear', type: '(id, changes) / (id) / ()', description: 'Change, remove one, or remove all toasts.' },
        { name: 'useToastWhen', type: '(message, type?, options?) => void', description: 'Hook: shows a toast each time message changes to a new non-empty value.' },
        { name: 'ToastContainer position', type: 'ToastPosition', default: "'bottom-right'", description: 'Where toasts without their own position go. Only the first mounted container draws.' },
    ],
    examples: [
        {
            title: 'Every type',
            code: [
                "toast.success('Saved')",
                "toast.error('Could not save', { title: 'Error' })",
                "toast.warning('Memory is above 85%')",
                "toast.info('A new model list is available')",
                "toast.prompt('Model update ready', { label: 'Install', onClick: () => {} })",
                "toast.loading('Loading the model')",
            ].join('\n'),
            render: () =>
                wrap([
                    h(ToastContainer, { key: 'c' }),
                    h(Button, { key: 1, size: 'sm', variant: 'outline', onClick: () => toast.success('Saved') }, 'Success'),
                    h(Button, { key: 2, size: 'sm', variant: 'outline', onClick: () => toast.error('Could not save', { title: 'Error' }) }, 'Error'),
                    h(Button, { key: 3, size: 'sm', variant: 'outline', onClick: () => toast.warning('Memory is above 85%') }, 'Warning'),
                    h(Button, { key: 4, size: 'sm', variant: 'outline', onClick: () => toast.info('A new model list is available') }, 'Info'),
                    h(Button, { key: 5, size: 'sm', variant: 'outline', onClick: () => toast.prompt('Model update ready', { label: 'Install', onClick: () => {} }) }, 'Prompt'),
                    h(Button, { key: 6, size: 'sm', variant: 'outline', onClick: () => toast.loading('Loading the model') }, 'Loading'),
                ]),
        },
        {
            title: 'Prompt with action and cancel',
            code: "toast.prompt('Delete 3 chats?', { label: 'Delete', isDestructive: true, onClick: () => {} }, {\n    title: 'Delete chats',\n    cancel: { label: 'Keep' },\n});",
            render: () =>
                wrap([
                    h(Button, {
                        key: 1,
                        size: 'sm',
                        variant: 'outline',
                        onClick: () =>
                            toast.prompt('Delete 3 chats?', { label: 'Delete', isDestructive: true, onClick: () => {} }, { title: 'Delete chats', cancel: { label: 'Keep' } }),
                    }, 'Show prompt'),
                ]),
        },
        {
            title: 'Loading, then success',
            code: "toast.promise(loadModel(), {\n    loading: 'Loading qwen3-4b',\n    success: 'qwen3-4b is ready',\n    error: 'Could not load the model',\n});",
            render: () =>
                wrap([
                    h(Button, {
                        key: 1,
                        size: 'sm',
                        variant: 'outline',
                        onClick: () => {
                            toast.promise(new Promise(resolve => setTimeout(resolve, 2000)), {
                                loading: 'Loading qwen3-4b',
                                success: 'qwen3-4b is ready',
                                error: 'Could not load the model',
                            }).catch(() => {});
                        },
                    }, 'Start loading'),
                ]),
        },
        {
            title: 'Swipe to dismiss',
            description: 'Drag the toast toward the edge it sits on (down for a bottom stack, up for a top stack). A short flick is enough; a small pull springs back.',
            code: "toast.info('Swipe me down', { duration: 0 });\ntoast.info('Swipe me up', { duration: 0, position: 'top-center' });",
            render: () =>
                wrap([
                    h(Button, { key: 1, size: 'sm', variant: 'outline', onClick: () => toast.info('Swipe me down', { duration: 0 }) }, 'Bottom toast'),
                    h(Button, { key: 2, size: 'sm', variant: 'outline', onClick: () => toast.info('Swipe me up', { duration: 0, position: 'top-center' }) }, 'Top toast'),
                ]),
        },
    ],
    controls: {
        fields,
        render: values =>
            wrap([
                h(ToastContainer, { key: 'c' }),
                h(Button, { key: 1, onClick: () => toast(String(values.message), optionsOf(values)) }, 'Show toast'),
                h(Button, { key: 2, variant: 'ghost', onClick: () => toast.clear() }, 'Clear all'),
            ]),
        code: codeOf,
    },
};

export default doc;
