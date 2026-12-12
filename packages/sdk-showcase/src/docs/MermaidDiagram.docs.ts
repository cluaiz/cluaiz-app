import { createElement as h } from 'react';
import { MermaidDiagram } from '../../../sdk/src/ui/markdown/MermaidDiagram';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// The component imports mermaid itself the first time it draws, so this page adds no mermaid code to the main bundle.
const DIAGRAMS: Record<string, string> = {
    flowchart: 'flowchart LR\n  Prompt --> Model --> Answer\n  Model --> Tools --> Model',
    sequence: 'sequenceDiagram\n  App->>Engine: chat request\n  Engine-->>App: streamed tokens',
    pie: 'pie title Disk use\n  "Models" : 70\n  "Cache" : 20\n  "Logs" : 10',
};

const fields: ControlField[] = [
    { name: 'content', kind: 'select', options: Object.keys(DIAGRAMS), default: 'flowchart' },
];

const render = (values: ControlValues = {}) =>
    h('div', { className: 'w-full' }, h(MermaidDiagram, { content: DIAGRAMS[String(values.content ?? 'flowchart')] }));

const code = (values: ControlValues) =>
    `const content = ${JSON.stringify(DIAGRAMS[String(values.content)])};\n<MermaidDiagram content={content} themeKey={themeName} />`;

const doc: ComponentDoc = {
    id: 'mermaid-diagram',
    title: 'MermaidDiagram',
    group: 'Display',
    description: 'Draws a mermaid diagram with the theme colours. It loads mermaid on first use, renders with securityLevel "strict", and shows the error text when the source does not parse. MarkdownRenderer uses it for mermaid code blocks.',
    importLine: "import { MermaidDiagram } from '@cluaiz/sdk';",
    props: [
        { name: 'content', type: 'string', description: 'Required. The mermaid source.' },
        { name: 'themeKey', type: 'unknown', description: 'Any value that changes with the theme; a change draws the diagram again with the new colours.' },
    ],
    examples: [{ title: 'Flowchart', code: code({ content: 'flowchart' }), render: () => render() }],
    controls: { fields, render, code },
};

export default doc;
