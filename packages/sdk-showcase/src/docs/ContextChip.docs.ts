import { createElement as h, useState } from 'react';
import { ContextChip } from '../../../sdk/src/ui/context-chip/ContextChip';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'type', kind: 'select', options: ['file', 'folder', 'skill'], default: 'file' },
    { name: 'id', kind: 'text', default: 'src/app/main.ts' },
    { name: 'lineRange', kind: 'text', default: 'L14-L35' },
    { name: 'disabled', kind: 'boolean', default: false },
];

const PREVIEW = "import { createRoot } from 'react-dom/client';\nimport { App } from './App';\n\ncreateRoot(document.getElementById('root')!).render(<App />);";

function Demo({ values = {} }: { values?: ControlValues }) {
    const [removed, setRemoved] = useState(false);
    const [opened, setOpened] = useState('nothing');
    const chip = removed ? h('button', { type: 'button', className: 'underline', onClick: () => setRemoved(false) }, 'bring the chip back')
        : h(ContextChip, {
            type: 'file', id: 'src/app/main.ts', lineRange: 'L14-L35', ...values,
            onRemove: () => setRemoved(true),
            onOpenFile: (path: string, range?: string) => setOpened(`${path} ${range ?? ''}`),
            onOpenFolder: (path: string) => setOpened(path),
            loadPreview: () => PREVIEW,
        } as Parameters<typeof ContextChip>[0]);
    return h('div', { className: 'flex flex-col gap-sm text-base text-[var(--text-primary)]' },
        h('p', null, 'Explain the start-up code in ', chip, ' please.'),
        h('span', { className: 'text-sm text-[var(--text-secondary)]' }, `Opened: ${opened}`));
}

const USAGE = (attrs: string) => `<p>
    Explain the start-up code in
    <ContextChip${attrs}
        onRemove={() => removeReference(id)}
        onOpenFile={(path, lineRange) => openInEditor(path, lineRange)}
        onOpenFolder={path => openFolder(path)}
        loadPreview={path => readCachedFile(path)} />
    please.
</p>`;

const doc: ComponentDoc = {
    id: 'context-chip',
    title: 'ContextChip',
    group: 'Display',
    description: 'An inline chip for a file, folder or skill reference inside text, with the file-type icon and an optional line range. A file chip shows a preview card on hover; a remove button appears on hover when onRemove is set. Opening is left to your callbacks.',
    importLine: "import { ContextChip } from '@cluaiz/sdk';",
    props: [
        { name: 'id', type: 'string', description: 'Required. Path for files and folders, identifier for skills.' },
        { name: 'type', type: "'file' | 'folder' | 'skill'", default: "'file'", description: 'Picks the icon, the hover content and the click action.' },
        { name: 'name', type: 'string', description: 'Shown text; by default the base name of rawPath or id.' },
        { name: 'rawPath', type: 'string', description: 'Full path when id is not the path.' },
        { name: 'lineRange', type: 'string', description: 'Selection badge, for example "L14-L35".' },
        { name: 'icon', type: 'ReactNode', description: 'Custom icon (skills and plugins).' },
        { name: 'onRemove', type: '() => void', description: 'Shows the remove button on hover.' },
        { name: 'onPreview', type: '() => void', description: 'Makes the chip a button that calls it instead of opening.' },
        { name: 'onOpenFile', type: '(fullPath: string, lineRange?: string) => void', description: 'File chip clicked, or "Open" in its card.' },
        { name: 'onOpenFolder', type: '(fullPath: string) => void', description: 'Folder chip clicked.' },
        { name: 'loadPreview', type: '(filePath: string, displayName: string) => string | null | undefined', description: 'Text for the hover card; without it the card shows the path.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Hides the remove button.' },
        { name: 'className', type: 'string', description: 'Classes on the chip.' },
    ],
    examples: [{ title: 'File reference in text', code: USAGE(' type="file" id="src/app/main.ts" lineRange="L14-L35"'), render: () => h(Demo) }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
