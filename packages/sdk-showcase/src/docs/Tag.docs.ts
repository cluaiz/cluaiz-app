import { createElement as h, useState } from 'react';
import { Tag } from '../../../sdk/src/ui/display/Tag';
import type { ComponentDoc } from '../types';

const tags = ['All', 'Text', 'Vision', 'Voice'];

function Demo() {
    const [active, setActive] = useState('All');
    return tags.map(t => h(Tag, { key: t, active: active === t, onClick: () => setActive(t) }, t));
}

const doc: ComponentDoc = {
    id: 'tag',
    title: 'Tag',
    group: 'Display',
    description: 'A clickable chip, often used as a filter. Accepts every native button attribute.',
    importLine: "import { Tag } from '@cluaiz/sdk';",
    props: [
        { name: 'active', type: 'boolean', default: 'false', description: 'Selected look.' },
        { name: 'children', type: 'ReactNode', description: 'Label.' },
        { name: 'onClick', type: '(event) => void', description: 'Native click handler.' },
    ],
    examples: [
        {
            title: 'Filter chips',
            code: [
                "const tags = ['All', 'Text', 'Vision', 'Voice'];",
                "const [active, setActive] = useState('All');",
                'tags.map(t => <Tag key={t} active={active === t} onClick={() => setActive(t)}>{t}</Tag>)',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
