import { createElement as h, useState } from 'react';
import { RichHoverCard } from '../../../sdk/src/ui/hover-card/RichHoverCard';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'position', kind: 'select', options: ['top', 'bottom', 'right', 'left'], default: 'bottom' },
    { name: 'title', kind: 'text', default: 'notes.md' },
    { name: 'filePath', kind: 'text', default: 'docs/notes.md' },
    { name: 'lineRange', kind: 'text', default: '' },
    { name: 'stepBadge', kind: 'text', default: 'Step 2 of 4' },
    { name: 'previewText', kind: 'text', default: 'Load the model once, keep it warm, and stream tokens to every open chat.' },
];

const trigger = (text: string) => h('span', { className: 'underline decoration-dotted cursor-default text-base text-[var(--text-primary)]' }, text);

function Demo({ values = {} }: { values?: ControlValues }) {
    return h('div', { className: 'py-10' },
        h(RichHoverCard, { position: 'bottom', title: 'notes.md', filePath: 'docs/notes.md', stepBadge: 'Step 2 of 4', previewText: fields[5].default as string, ...values, children: trigger('Hover this file') }));
}

function TurnDemo() {
    const [saved, setSaved] = useState(false);
    return h('div', { className: 'py-10' },
        h(RichHoverCard, {
            position: 'bottom', userPrompt: 'How do I lower memory use?',
            aiSnippet: 'Use a **smaller quantization** such as Q4_K_M, and shorten the context window to what the chat needs.',
            isBookmarked: saved, onToggleBookmark: () => setSaved(!saved), children: trigger('Hover this chat turn'),
        }));
}

const USAGE = (attrs: string) => `<RichHoverCard${attrs} onOpenInEditor={() => openFile('docs/notes.md')}>
    <span className="underline decoration-dotted">Hover this file</span>
</RichHoverCard>`;

const TURN_CODE = `const [saved, setSaved] = useState(false);
<RichHoverCard position="bottom" userPrompt="How do I lower memory use?"
    aiSnippet="Use a **smaller quantization** such as Q4_K_M, and shorten the context window to what the chat needs."
    isBookmarked={saved} onToggleBookmark={() => setSaved(!saved)}>
    <span className="underline decoration-dotted">Hover this chat turn</span>
</RichHoverCard>`;

const doc: ComponentDoc = {
    id: 'rich-hover-card',
    title: 'RichHoverCard',
    group: 'Overlays',
    description: 'A card that opens at once on hover over its child. It previews a file or document (name, line range, step badge, text) or a chat turn (one line of the question, two lines of the answer, Markdown stripped). All text comes from props or loadPreview.',
    importLine: "import { RichHoverCard } from '@cluaiz/sdk';",
    props: [
        { name: 'children', type: 'ReactNode', description: 'Required. The hover target.' },
        { name: 'title', type: 'string', description: 'Card heading; by default the base name of filePath, else "Document".' },
        { name: 'filePath', type: 'string', description: 'Shows the file-type icon; loadPreview gets it.' },
        { name: 'lineRange', type: 'string', description: 'Badge after the name, for example "L14-L35".' },
        { name: 'stepBadge', type: 'string', description: 'Accent line above the preview.' },
        { name: 'previewText', type: 'string', description: 'Preview body; wins over loadPreview.' },
        { name: 'loadPreview', type: '(filePath: string, displayName: string) => string | null | undefined', description: 'Called when the card opens; the first 240 characters are shown.' },
        { name: 'userPrompt', type: 'string', description: 'Chat-turn mode: the question, one line.' },
        { name: 'aiSnippet', type: 'string', description: 'Chat-turn mode: the answer, two lines.' },
        { name: 'isBookmarked', type: 'boolean', description: 'Filled bookmark in chat-turn mode.' },
        { name: 'onToggleBookmark', type: '() => void', description: 'Shows the bookmark button in chat-turn mode.' },
        { name: 'onOpenInEditor', type: '() => void', description: 'Shows an "Open" button in file mode.' },
        { name: 'position', type: "'top' | 'bottom' | 'right' | 'left'", default: "'right'", description: 'Side the card opens on.' },
        { name: 'usePortal', type: 'boolean', default: 'false', description: 'Draws the card in a portal at the right of the target, for clipped parents.' },
        { name: 'onClick', type: '() => void', description: 'Target clicked.' },
        { name: 'className', type: 'string', description: 'Classes on the card.' },
    ],
    examples: [
        { title: 'File preview', code: USAGE(' position="bottom" title="notes.md" filePath="docs/notes.md" stepBadge="Step 2 of 4"\n    previewText="Load the model once, keep it warm, and stream tokens to every open chat."'), render: () => h(Demo) },
        { title: 'Chat turn', code: TURN_CODE, render: () => h(TurnDemo) },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
