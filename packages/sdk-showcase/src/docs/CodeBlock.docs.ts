import { createElement as h } from 'react';
import { CodeBlock } from '../../../sdk/src/ui/markdown/CodeBlock';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const SAMPLE = "const total = [2, 40].reduce((sum, n) => sum + n, 0);\nconsole.log('total', total);";

const fields: ControlField[] = [
    { name: 'language', kind: 'select', options: ['ts', 'tsx', 'js', 'json', 'bash', 'python', 'css'], default: 'ts' },
];

const doc: ComponentDoc = {
    id: 'code-block',
    title: 'CodeBlock',
    group: 'Display',
    description: 'Highlighted code with a language label, copy and a full-view button. Colours follow the code theme set in Settings.',
    importLine: "import { CodeBlock } from '@cluaiz/sdk';",
    props: [
        { name: 'language', type: 'string', description: 'Required. Highlight language; unknown names fall back to auto-detect.' },
        { name: 'value', type: 'string', description: 'Required. The code.' },
        { name: 'onOpenInWorkspace', type: '(value: string, filename: string) => void', description: 'Shows an "Open in Workspace" button.' },
        { name: 'flowAction', type: '{ name: string; apply: (value: string) => void } | null', description: 'Shows an "Apply to flow" button.' },
    ],
    examples: [{ title: 'TypeScript', code: `<CodeBlock language="ts" value={code} />`, render: () => h('div', { className: 'w-full' }, h(CodeBlock, { language: 'ts', value: SAMPLE })) }],
    controls: {
        fields,
        render: (values: ControlValues) => h('div', { className: 'w-full' }, h(CodeBlock, { language: String(values.language), value: SAMPLE })),
        code: values => `const code = ${JSON.stringify(SAMPLE)};\n<CodeBlock${jsxAttrs(fields, values)} value={code} />`,
    },
};

export default doc;
