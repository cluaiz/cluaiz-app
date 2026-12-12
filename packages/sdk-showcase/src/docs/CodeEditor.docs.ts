import { createElement as h, lazy, Suspense, useState } from 'react';
import { Spinner } from '../../../sdk/src/ui/spinner/Spinner';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// Monaco is large, so the editor module loads only when this page draws it.
const CodeEditor = lazy(() => import('../../../sdk/src/ui/code-editor/CodeEditor').then(m => ({ default: m.CodeEditor })));

const SAMPLE = '{\n  "model": "qwen3-4b",\n  "temperature": 0.7,\n  "max_tokens": 512\n}';

const fields: ControlField[] = [
    { name: 'language', kind: 'select', options: ['json', 'typescript', 'python', 'rust', 'markdown', 'yaml'], default: 'json' },
    { name: 'theme', kind: 'select', options: ['dark', 'oled', 'light', 'midnight', 'graphite', 'cyberpunk', 'matrix'], default: 'dark' },
    { name: 'height', kind: 'range', min: 160, max: 480, step: 20, unit: 'px', default: 260 },
    { name: 'readOnly', kind: 'boolean', default: false },
    { name: 'showToolbar', kind: 'boolean', default: true },
    { name: 'showStatusBar', kind: 'boolean', default: true },
    { name: 'showLineNumbers', kind: 'boolean', default: true },
    { name: 'showMinimap', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [value, setValue] = useState(SAMPLE);
    const props: ControlValues = { language: 'json', theme: 'dark', height: 260, ...values };
    return h('div', { className: 'w-full' },
        h(Suspense, { fallback: h(Spinner, null) },
            // key: the line-number and minimap toggles are read once, when the editor mounts
            h(CodeEditor, { key: `${props.showLineNumbers}-${props.showMinimap}`, value, onChange: setValue, lightThemes: ['light'], ...props })));
}

const USAGE = (attrs: string) => `const [value, setValue] = useState('{ "model": "qwen3-4b" }');
<CodeEditor value={value} onChange={setValue}${attrs} />`;

const doc: ComponentDoc = {
    id: 'code-editor',
    title: 'CodeEditor',
    group: 'Inputs',
    description: 'A Monaco code editor with a toolbar (language, wrap, format, copy, search, zoom, full screen), an error list and a line and column status bar. DiffEditor from the same module shows two versions side by side.',
    importLine: "import { CodeEditor } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'string', description: 'Required. The text.' },
        { name: 'onChange', type: '(value: string) => void', description: 'Called on every edit.' },
        { name: 'language', type: 'CodeEditorLanguage', default: "'json'", description: 'Monaco language id or alias (ts, py, rs, ...).' },
        { name: 'readOnly', type: 'boolean', default: 'false', description: 'Blocks edits.' },
        { name: 'height', type: 'string | number', default: "'100%'", description: 'Editor height.' },
        { name: 'minHeight', type: 'string | number', default: '240', description: 'Smallest height outside full screen.' },
        { name: 'theme', type: 'string', default: "'cyberpunk'", description: 'Theme key from the SDK THEMES map; pass the App theme so the editor matches it.' },
        { name: 'accentColor', type: 'string', description: 'Cursor, selection and line highlight colour, as a hex value (Monaco themes take no CSS variables). Default: the accent of the chosen theme.' },
        { name: 'lightThemes', type: 'readonly string[]', default: '[]', description: 'Theme keys that have a light background.' },
        { name: 'showToolbar', type: 'boolean', default: 'true', description: 'The toolbar above the editor.' },
        { name: 'showStatusBar', type: 'boolean', default: 'true', description: 'The line, column and settings strip under it.' },
        { name: 'showLineNumbers', type: 'boolean', default: 'true', description: 'Start value of the line-number toggle.' },
        { name: 'showMinimap', type: 'boolean', default: 'false', description: 'Start value of the minimap toggle.' },
        { name: 'allowLanguageChange', type: 'boolean', default: 'true', description: 'Language picker in the toolbar.' },
        { name: 'onLanguageChange', type: '(language: CodeEditorLanguage) => void', description: 'Language picked in the toolbar.' },
        { name: 'askAi', type: 'boolean', default: 'false', description: 'An "Ask AI" button over a selection.' },
        { name: 'extraToolbarActions', type: 'ReactNode', description: 'Your own buttons in the toolbar.' },
        { name: 'onMount', type: '(editor, monaco) => void', description: 'Raw Monaco instances after mount.' },
        { name: 'onContextMenu', type: '(e: { x, y, editor, monaco }) => void', description: 'Right-click handler; disableNativeContextMenu hides Monaco’s own menu.' },
        { name: 'filePath / fileName', type: 'string', description: 'filePath is the Monaco model path; both name the file for the Ask AI action.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper.' },
    ],
    examples: [{ title: 'JSON editor', code: USAGE(' language="json" theme="dark" height={260}'), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
