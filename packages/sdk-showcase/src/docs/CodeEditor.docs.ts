import { createElement as h, lazy, Suspense, useState } from 'react';
import { Spinner } from '@cluaiz/ui/feedback';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// Monaco is large, so the editor module loads only when this page draws it.
const CodeEditor = lazy(() => import('@cluaiz/ui/code').then(m => ({ default: m.CodeEditor })));

const ORIGINAL = '{\n  "model": "qwen3-4b",\n  "temperature": 0.7\n}';
const SAMPLE = '{\n  "model": "qwen3-8b",\n  "temperature": 0.7,\n  "max_tokens": 512\n}';
const TS = 'export function greet(name: string): string {\n    return `Hello, ${name}`;\n}\n';

const fields: ControlField[] = [
    { name: 'language', kind: 'select', options: ['json', 'typescript', 'python', 'rust', 'markdown', 'yaml'], default: 'json' },
    { name: 'diff', kind: 'boolean', default: false },
    { name: 'readOnly', kind: 'boolean', default: false },
    { name: 'showLineNumbers', kind: 'boolean', default: true },
    { name: 'height', kind: 'range', min: 160, max: 480, step: 20, unit: 'px', default: 280 },
    { name: 'showStatusBar', kind: 'boolean', default: true },
];

function Demo({ values = {}, initial = SAMPLE }: { values?: ControlValues; initial?: string }) {
    const [value, setValue] = useState(initial);
    const props: ControlValues = { language: 'json', height: 280, ...values };
    return h('div', { className: 'w-full' },
        h(Suspense, { fallback: h(Spinner, null) },
            // key: line numbers and the diff mode are read when the editor mounts
            h(CodeEditor, { key: `${props.showLineNumbers}-${props.diff}`, value, onChange: setValue, original: ORIGINAL, fileName: 'config.json', minHeight: 160, ...props })));
}

const USAGE = (attrs: string) => `const [value, setValue] = useState('{ "model": "qwen3-8b" }');
<CodeEditor fileName="config.json" value={value} onChange={setValue}${attrs} />`;

const doc: ComponentDoc = {
    id: 'code-editor',
    title: 'CodeEditor',
    group: 'Inputs',
    description: 'The one Monaco code editor of the App and the SDK. Plain mode has a toolbar (language, find, format, fold, minimap, wrap, zoom, copy, full screen), an error list and a line and column status bar. With diff it shows original against value, side by side or inline, with the diff toolbar (next and previous change, hide unchanged, ignore whitespace, swap, copy). The colours follow the page theme and accent.',
    importLine: "import { CodeEditor } from '@cluaiz/editor/code';",
    props: [
        { name: 'value', type: 'string', description: 'Required. The text; in diff mode the new (right) side.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Called on every edit.' },
        { name: 'language', type: 'CodeEditorLanguage', default: "'json'", description: 'Monaco language id or alias (ts, py, rs, ...).' },
        { name: 'readOnly', type: 'boolean', default: 'false', description: 'Blocks edits.' },
        { name: 'diff', type: 'boolean', default: 'false', description: 'Diff mode: original on the left, value on the right.' },
        { name: 'original', type: 'string', description: 'Diff mode: the old text.' },
        { name: 'onOriginalChange', type: '(value: string) => void', description: 'Diff mode: the original side was edited.' },
        { name: 'originalEditable', type: 'boolean', default: 'false', description: 'Diff mode: the original side can be edited.' },
        { name: 'originalLanguage', type: 'CodeEditorLanguage', description: 'Diff mode: language of the original side.' },
        { name: 'initialRenderSideBySide', type: 'boolean', default: 'true', description: 'Diff mode: side by side at start; false starts inline.' },
        { name: 'height', type: 'string | number', default: "'100%'", description: 'Editor height.' },
        { name: 'minHeight', type: 'string | number', default: '240', description: 'Smallest height outside full screen.' },
        { name: 'showToolbar', type: 'boolean', description: 'By default fileName shows the Cluaiz breadcrumb. False hides the header. True enables the optional tools.' },
        { name: 'showStatusBar', type: 'boolean', default: 'true', description: 'The line, column and settings strip under it.' },
        { name: 'showLineNumbers', type: 'boolean', default: 'true', description: 'Start value of the line-number toggle.' },
        { name: 'showMinimap', type: 'boolean', default: 'false', description: 'Start value of the minimap toggle.' },
        { name: 'allowLanguageChange', type: 'boolean', default: 'true', description: 'Language picker in the toolbar.' },
        { name: 'onLanguageChange', type: '(language: CodeEditorLanguage) => void', description: 'Language picked in the toolbar.' },
        { name: 'theme / accentColor / lightThemes', type: 'string / string / string[]', description: 'Optional. By default the editor reads the theme class and --accent-color of the page; pass these to pin a theme.' },
        { name: 'askAi', type: 'boolean', default: 'false', description: 'An "Ask AI" button over a selection.' },
        { name: 'extraToolbarActions', type: 'ReactNode', description: 'Your own buttons in the toolbar.' },
        { name: 'onMount', type: '(editor, monaco) => void', description: 'Raw Monaco instances after mount (the diff editor in diff mode).' },
        { name: 'onContextMenu', type: '(e: { x, y, editor, monaco }) => void', description: 'Right-click handler; disableNativeContextMenu hides Monaco’s own menu.' },
        { name: 'filePath / fileName', type: 'string', description: 'filePath is the Monaco model path; both name the file for the Ask AI action.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper.' },
    ],
    examples: [
        { title: 'JSON editor', code: USAGE(' language="json" height={280}'), render: () => h(Demo) },
        { title: 'Read-only TypeScript', code: USAGE(' language="typescript" readOnly height={200}'), render: () => h(Demo, { initial: TS, values: { language: 'typescript', readOnly: true, height: 200 } }) },
        { title: 'Diff', code: USAGE(' diff original={original} height={300}'), render: () => h(Demo, { values: { diff: true, height: 300 } }) },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
