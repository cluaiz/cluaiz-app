import { createElement as h, lazy, Suspense } from 'react';
import { Spinner } from '../../../sdk/src/ui/spinner/Spinner';
import type { MarkdownReference } from '../../../sdk/src/ui/markdown/MarkdownRenderer';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// react-markdown and the diagram code load only when this page draws them; mermaid itself is a further lazy import.
const MarkdownRenderer = lazy(() => import('../../../sdk/src/ui/markdown/MarkdownRenderer').then(m => ({ default: m.MarkdownRenderer })));

const SAMPLES: Record<string, string> = {
    text: '## Meeting notes\n\nThe **draft** is ready for review.\n\n- Check the numbers\n- Fix the typos\n\nSee [the guide](docs/guide.md) and @[src/app/main.ts].',
    table: '| Model | Size | Context |\n| --- | ---: | ---: |\n| Qwen 3 4B | 2.5 GB | 32k |\n| Gemma 3 1B | 0.8 GB | 32k |',
    callout: '> [!TIP]\n> Keep the model loaded between chats to skip the load time.\n\n> [!WARNING]\n> A long context uses more memory.',
    code: 'Check the work tree:\n\n```bash\ngit status --short\n```',
    mermaid: '```mermaid\nflowchart LR\n  Prompt --> Model --> Answer\n```',
};

const fields: ControlField[] = [
    { name: 'content', kind: 'select', options: Object.keys(SAMPLES), default: 'text' },
    { name: 'renderReference', kind: 'boolean', default: true },
];

const reference = (ref: MarkdownReference) =>
    h('code', { className: 'px-1 rounded bg-[var(--bg-tertiary)] text-[var(--accent-color)]' }, ref.name ?? ref.path);

function Demo({ values = {} }: { values?: ControlValues }) {
    const content = SAMPLES[String(values.content ?? 'text')];
    return h('div', { className: 'w-full text-sm text-[var(--text-primary)]' },
        h(Suspense, { fallback: h(Spinner, null) },
            h(MarkdownRenderer, { content, renderReference: values.renderReference === false ? undefined : reference })));
}

const USAGE = (values: ControlValues) => {
    const sample = SAMPLES[String(values.content)];
    const ref = values.renderReference === false ? '' : `
    renderReference={ref => <code className="px-1 rounded bg-[var(--bg-tertiary)] text-[var(--accent-color)]">{ref.name ?? ref.path}</code>}`;
    return `const content = ${JSON.stringify(sample)};\n<MarkdownRenderer content={content}${ref} />`;
};

const doc: ComponentDoc = {
    id: 'markdown-renderer',
    title: 'MarkdownRenderer',
    group: 'Display',
    description: 'Draws Markdown with GitHub extensions: tables with copy and full view, callouts ([!NOTE], [!TIP], ...), code through CodeBlock, mermaid diagrams, and file references from @[path] mentions and file links. Every special block can be swapped with a render prop.',
    importLine: "import { MarkdownRenderer } from '@cluaiz/sdk';",
    props: [
        { name: 'content', type: 'string', description: 'Required. The Markdown text.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper.' },
        { name: 'renderCodeBlock', type: '(block: { language: string; value: string }) => ReactNode', description: 'Draws a fenced code block. Default: CodeBlock.' },
        { name: 'renderMermaid', type: '(content: string) => ReactNode', description: 'Draws a mermaid block. Default: MermaidDiagram, which loads mermaid on first use.' },
        { name: 'renderReference', type: '(reference: MarkdownReference) => ReactNode', description: 'Draws a file or folder reference, for example as a ContextChip. Default: the link text, or the path for mentions.' },
        { name: 'isKnownFile', type: '(path: string) => boolean', description: 'Treats a relative link without an extension as a file when it returns true.' },
        { name: 'MarkdownReference', type: "{ kind: 'mention' | 'link'; path; isFolder; lineRange?; name? }", description: 'What renderReference gets.' },
    ],
    examples: [
        { title: 'Text and references', code: USAGE({ content: 'text', renderReference: true }), render: () => h(Demo) },
        { title: 'Mermaid diagram', code: USAGE({ content: 'mermaid', renderReference: false }), render: () => h(Demo, { values: { content: 'mermaid' } }) },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(values),
    },
};

export default doc;
