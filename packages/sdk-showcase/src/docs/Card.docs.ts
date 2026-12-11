import { createElement as h } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../../sdk/src/layout/page/Card';
import { Button } from '../../../sdk/src/ui/button/Button';
import type { ComponentDoc } from '../types';

const doc: ComponentDoc = {
    id: 'card',
    title: 'Card',
    group: 'Layout',
    description: 'A framed surface for grouped content. Build it with CardHeader, CardTitle, CardDescription, CardContent and CardFooter; each part accepts native element attributes.',
    importLine: "import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@cluaiz/sdk';",
    props: [
        { name: 'hover', type: 'boolean', default: 'false', description: 'Card: adds the hover lift look.' },
        { name: 'className', type: 'string', description: 'Extra classes on any part.' },
        { name: 'children', type: 'ReactNode', description: 'Content.' },
    ],
    examples: [
        {
            title: 'Full card',
            code: [
                '<Card hover>',
                '    <CardHeader>',
                '        <CardTitle>Qwen 3 4B</CardTitle>',
                '        <CardDescription>Text model, 2.5 GB</CardDescription>',
                '    </CardHeader>',
                '    <CardContent>Runs on 8 GB RAM.</CardContent>',
                '    <CardFooter><Button size="sm">Load</Button></CardFooter>',
                '</Card>',
            ].join('\n'),
            render: () => h(Card, { hover: true, style: { width: 300 } },
                h(CardHeader, null, h(CardTitle, null, 'Qwen 3 4B'), h(CardDescription, null, 'Text model, 2.5 GB')),
                h(CardContent, null, 'Runs on 8 GB RAM.'),
                h(CardFooter, null, h(Button, { size: 'sm' }, 'Load'))),
        },
    ],
};

export default doc;
