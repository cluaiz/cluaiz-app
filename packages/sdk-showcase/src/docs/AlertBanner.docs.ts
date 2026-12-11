import { createElement as h } from 'react';
import { AlertBanner } from '../../../sdk/src/ui/feedback/AlertBanner';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'alert-banner',
    title: 'AlertBanner',
    group: 'Display',
    description: 'An inline notice with a coloured frame, an icon, a message and an optional action button.',
    importLine: "import { AlertBanner } from '@cluaiz/sdk';",
    props: [
        { name: 'message', type: 'ReactNode', description: 'Required. Body text.' },
        { name: 'variant', type: "'warning' | 'error' | 'info' | 'success'", default: "'warning'", description: 'Colour and default icon.' },
        { name: 'title', type: 'string', description: 'Bold first line.' },
        { name: 'action', type: '{ label: string; onClick: () => void; loading?: boolean }', description: 'Button on the right.' },
        { name: 'icon', type: 'ReactNode', description: 'Replaces the default icon.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Variants',
            code: [
                '<AlertBanner variant="info" message="A new version is available." />',
                '<AlertBanner variant="success" message="Model loaded." />',
                '<AlertBanner variant="warning" title="Low memory" message="Close other apps for a faster reply." />',
                '<AlertBanner variant="error" message="Download failed." action={{ label: \'Retry\', onClick: () => {} }} />',
            ].join('\n'),
            render: () => h('div', { className: 'flex flex-col gap-2 w-full' },
                h(AlertBanner, { variant: 'info', message: 'A new version is available.' }),
                h(AlertBanner, { variant: 'success', message: 'Model loaded.' }),
                h(AlertBanner, { variant: 'warning', title: 'Low memory', message: 'Close other apps for a faster reply.' }),
                h(AlertBanner, { variant: 'error', message: 'Download failed.', action: { label: 'Retry', onClick: () => {} } })),
        },
    ],
};

export default doc;
