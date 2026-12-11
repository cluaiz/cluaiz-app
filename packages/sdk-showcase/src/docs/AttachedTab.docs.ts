import { createElement as h } from 'react';
import { AttachedTab, attachedTabAction } from '../../../sdk/src/layout/tabs/AttachedTab';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'attached-tab',
    title: 'AttachedTab',
    group: 'Layout',
    description: 'The card that sits on top of the chat input: a queued prompt, a reply target or a call waiting for approval. Content on the left, actions on the right, an optional part below. attachedTabAction and attachedTabIcon are class strings for its buttons.',
    importLine: "import { AttachedTab, attachedTabAction, attachedTabIcon } from '@cluaiz/sdk';",
    props: [
        { name: 'children', type: 'ReactNode', description: 'Required. Content on the left.' },
        { name: 'actions', type: 'ReactNode', description: 'Buttons on the right, after a divider.' },
        { name: 'below', type: 'ReactNode', description: 'Extra part under the row (details, a reason field).' },
        { name: 'onClick', type: '() => void', description: 'Content area clicked.' },
        { name: 'title', type: 'string', description: 'Hover text of the content area.' },
    ],
    examples: [
        {
            title: 'Approval',
            code: [
                '<AttachedTab actions={<>',
                '    <button className={attachedTabAction}>Approve</button>',
                '    <button className={attachedTabAction}>Reject</button>',
                '</>}>',
                '    Run shell command: npm test',
                '</AttachedTab>',
            ].join('\n'),
            render: () => h('div', { style: { width: 420 } }, h(AttachedTab, {
                actions: [h('button', { key: 1, className: attachedTabAction }, 'Approve'), h('button', { key: 2, className: attachedTabAction }, 'Reject')],
                children: 'Run shell command: npm test',
            })),
        },
    ],
};

export default doc;
