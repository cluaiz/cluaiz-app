import { createElement as h } from 'react';
import { EmptyState } from '../../../sdk/src/ui/empty-state/EmptyState';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Sparkles } from '../../../sdk/src/icons/lucide';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'empty-state',
    title: 'EmptyState',
    group: 'Display',
    description: 'A centred placeholder for a list, panel or page with nothing to show yet: an icon, a title, an optional description and an optional action.',
    importLine: "import { EmptyState } from '@cluaiz/sdk';",
    props: [
        { name: 'title', type: 'ReactNode', description: 'Required. Main line.' },
        { name: 'description', type: 'ReactNode', description: 'Muted text under the title.' },
        { name: 'icon', type: 'ReactNode', description: 'Decorative icon above the title.' },
        { name: 'action', type: 'ReactNode', description: 'Call to action, usually a Button.' },
        { name: 'className', type: 'string', description: 'Extra classes. Other div attributes pass through.' },
    ],
    examples: [
        {
            title: 'With action',
            code: '<EmptyState\n    icon={<Lucide.Sparkles />}\n    title="No models yet"\n    description="Add a model to start chatting."\n    action={<Button>Add model</Button>}\n/>',
            render: () => h(EmptyState, { icon: h(Sparkles), title: 'No models yet', description: 'Add a model to start chatting.', action: h(Button, null, 'Add model') }),
        },
        {
            title: 'Title only',
            code: '<EmptyState title="Nothing here" />',
            render: () => h(EmptyState, { title: 'Nothing here' }),
        },
    ],
};

export default doc;
