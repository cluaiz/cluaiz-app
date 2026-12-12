import { createElement as h, lazy, Suspense } from 'react';
import { Spinner } from '../../../sdk/src/ui/spinner/Spinner';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// Monaco is large, so the diff module loads only when this page draws it.
const DiffEditor = lazy(() => import('../../../sdk/src/ui/code-editor/DiffEditor').then(m => ({ default: m.DiffEditor })));

const ORIGINAL = '{\n  "model": "qwen3-4b",\n  "temperature": 0.7\n}';
const MODIFIED = '{\n  "model": "qwen3-8b",\n  "temperature": 0.7,\n  "max_tokens": 512\n}';

const fields: ControlField[] = [
    { name: 'language', kind: 'select', options: ['json', 'typescript', 'python', 'yaml'], default: 'json' },
    { name: 'theme', kind: 'select', options: ['dark', 'oled', 'light', 'midnight', 'graphite', 'cyberpunk', 'matrix'], default: 'dark' },
    { name: 'height', kind: 'range', min: 200, max: 480, step: 20, unit: 'px', default: 300 },
    { name: 'readOnly', kind: 'boolean', default: false },
    { name: 'showToolbar', kind: 'boolean', default: true },
    { name: 'initialRenderSideBySide', kind: 'boolean', default: true },
];

function Demo({ values }: { values: ControlValues }) {
    return h('div', { className: 'w-full' }, h(Suspense, { fallback: h(Spinner, null) },
        h(DiffEditor, { key: String(values.initialRenderSideBySide), original: ORIGINAL, modified: MODIFIED, minHeight: 200, lightThemes: ['light'], ...values })));
}

const doc: ComponentDoc = {
    id: 'diff-editor',
    title: 'DiffEditor',
    group: 'Inputs',
    description: 'Two versions of a text side by side or inline, with added and removed lines marked, a toolbar (view mode, hide unchanged, ignore whitespace, language) and line counts. Built on Monaco like CodeEditor.',
    importLine: "import { DiffEditor } from '@cluaiz/sdk';",
    props: [
        { name: 'original / modified', type: 'string', description: 'Required. The old and new text.' },
        { name: 'onOriginalChange / onModifiedChange', type: '(value: string) => void', description: 'Called when a side is edited.' },
        { name: 'language', type: 'CodeEditorLanguage', default: "'json'", description: 'Language for both sides; originalLanguage and modifiedLanguage set one side.' },
        { name: 'readOnly', type: 'boolean', default: 'false', description: 'Locks the modified side.' },
        { name: 'originalEditable', type: 'boolean', default: 'false', description: 'Lets the original side be edited.' },
        { name: 'height / minHeight', type: 'string | number', default: "'100%' / 300", description: 'Editor size.' },
        { name: 'showToolbar', type: 'boolean', default: 'true', description: 'Shows the toolbar.' },
        { name: 'initialRenderSideBySide', type: 'boolean', default: 'true', description: 'Side by side at start; false starts inline.' },
        { name: 'allowLanguageChange / onLanguageChange', type: 'boolean / (language) => void', default: 'true', description: 'Language menu in the toolbar.' },
        { name: 'theme / accentColor / lightThemes', type: 'string / string / string[]', description: 'Theme key, accent colour and which theme keys are light.' },
        { name: 'extraToolbarActions', type: 'ReactNode', description: 'Your own buttons in the toolbar.' },
        { name: 'onMount', type: '(diffEditor, monaco) => void', description: 'Access to the Monaco diff editor.' },
    ],
    examples: [],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => `const original = '{ "model": "qwen3-4b" }';\nconst modified = '{ "model": "qwen3-8b" }';\n<DiffEditor original={original} modified={modified}${jsxAttrs(fields, values)} />`,
    },
};

export default doc;
