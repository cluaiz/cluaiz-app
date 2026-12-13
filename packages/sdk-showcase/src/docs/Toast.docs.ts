import { createElement as h } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { ToastContainer } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'toast',
    title: 'toast',
    group: 'Overlays',
    description: 'Short notices in the bottom-right corner. Render one ToastContainer near the app root, then call toast.success, error, warning, info, prompt, loading or promise from anywhere. Each call returns an id for toast.update and toast.dismiss.',
    importLine: "import { toast, ToastContainer } from '@cluaiz/ui/feedback';",
    props: [
        { name: 'toast.success / error / warning / info', type: '(message: string, options?: { title?, duration?, action? }) => string', description: 'Shows a toast; duration in ms (default 4000, 0 stays until dismissed).' },
        { name: 'toast.prompt', type: '(message, action: ToastAction, options?) => string', description: 'A toast with an action button; stays by default.' },
        { name: 'toast.loading', type: '(message, options?) => string', description: 'Stays until updated or dismissed.' },
        { name: 'toast.promise', type: '(promise, { loading, success, error }, options?) => Promise<T>', description: 'Loading toast that turns into success or error.' },
        { name: 'toast.update', type: '(id, updates) => void', description: 'Changes a shown toast.' },
        { name: 'toast.dismiss / clear', type: '(id) => void / () => void', description: 'Removes one or all toasts.' },
        { name: 'ToastAction', type: "{ label: string; onClick: () => void; isDestructive?: boolean; variant?: 'primary' | 'secondary' }", description: 'Button shown in the toast.' },
    ],
    examples: [
        {
            title: 'Types',
            code: [
                '<ToastContainer />',
                '<Button onClick={() => toast.success(\'Saved\')}>Success</Button>',
                '<Button onClick={() => toast.error(\'Could not save\', { title: \'Error\' })}>Error</Button>',
                '<Button onClick={() => toast.prompt(\'Model update ready\', { label: \'Install\', onClick: () => {} })}>Prompt</Button>',
            ].join('\n'),
            render: () => [
                h(ToastContainer, { key: 0 }),
                h(Button, { key: 1, onClick: () => toast.success('Saved') }, 'Success'),
                h(Button, { key: 2, onClick: () => toast.error('Could not save', { title: 'Error' }) }, 'Error'),
                h(Button, { key: 3, onClick: () => toast.prompt('Model update ready', { label: 'Install', onClick: () => {} }) }, 'Prompt'),
            ],
        },
    ],
};

export default doc;
