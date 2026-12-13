import { createElement as h } from 'react';
import { ComposerDemo } from '../demos/ChatDemos';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'placeholder', kind: 'text', default: 'Ask AI...' },
    { name: 'isPrivate', kind: 'boolean', default: false },
    { name: 'draggingOver', kind: 'boolean', default: false },
    { name: 'voiceActive', kind: 'boolean', default: false },
    { name: 'streaming', kind: 'boolean', default: false },
];
const frameFields = fields.filter(f => ['isPrivate', 'draggingOver', 'voiceActive'].includes(f.name));
const CODE = (frame = '', placeholder = '', streaming = '') => `<ComposerFrame${frame}>
  <InlinePromptInput ref={input}${placeholder} onTextChange={setText} onSubmit={send} />
  <ComposerToolbar
    left={<ComposerAttachButton open={menuOpen} onClick={toggleMenu} />}
    right={<ComposerSendButton${streaming} canSend={!!text.trim()} onSend={sendNow} onStop={stop} />}
  />
</ComposerFrame>`;

const doc: ComponentDoc = {
    id: 'composer-frame',
    title: 'Composer',
    group: 'Chat patterns',
    order: 3,
    description: "The App chat's input box, built from the same pieces ChatInput renders: ComposerFrame (the --radius-lg box with a glow border on hover and during voice input, file drop zone, dashed border for a private chat), InlinePromptInput (the prompt field: Enter sends, Shift+Enter adds a line, @ opens mentions) and ComposerToolbar with ComposerAttachButton and ComposerSendButton. Type here: Send turns on, and Enter or Send sends.",
    importLine: "import { ComposerFrame, InlinePromptInput, ComposerToolbar, ComposerAttachButton, ComposerSendButton } from '@cluaiz/ui/chat';",
    props: [
        { name: 'ComposerFrame.isPrivate / draggingOver / voiceActive', type: 'boolean', default: 'false', description: 'Dashed muted border / accent drop border / glow driven by voiceFrequency.' },
        { name: 'ComposerFrame.onDragOver / onDragLeave / onDrop', type: 'DragEventHandler', description: 'Drop zone handlers.' },
        { name: 'InlinePromptInput.placeholder', type: 'string', default: "'Ask AI...'", description: 'Empty-field text.' },
        { name: 'InlinePromptInput.onTextChange / onSubmit', type: '(text) => void / (text, { files, skills }) => void', description: 'Every edit / Enter.' },
        { name: 'InlinePromptInput.mentionItems / onMentionPick', type: 'MentionItem[] / (item) => void', description: 'The @ list.' },
        { name: 'InlinePromptInput.renderChip', type: '({ id, data, onRemove }) => ReactNode', description: 'Draws file and skill chips; the App passes its ContextChip.' },
        { name: 'InlinePromptInput ref', type: 'InlinePromptInputHandle', description: 'focus, clear, insertText, insertChip, getSerializedContent, isEmpty.' },
        { name: 'ComposerToolbar.left / right', type: 'ReactNode', description: 'Tools on the left; voice and send on the right.' },
        { name: 'ComposerAttachButton.open / disabled / onClick', type: 'boolean / boolean / () => void', description: 'The + button; turns 45 degrees while open.' },
        { name: 'ComposerSendButton.streaming / canSend / disabled / onSend / onStop', type: '…', description: 'Send (muted until canSend), Stop while streaming.' },
    ],
    examples: [
        { title: 'Default', code: CODE(), render: () => h(ComposerDemo) },
        { title: 'Private chat', code: CODE(' isPrivate'), render: () => h(ComposerDemo, { isPrivate: true }) },
    ],
    controls: {
        fields,
        render: v => h(ComposerDemo, {
            placeholder: String(v.placeholder), isPrivate: Boolean(v.isPrivate), draggingOver: Boolean(v.draggingOver),
            voiceActive: Boolean(v.voiceActive), streaming: Boolean(v.streaming),
        }),
        code: v => CODE(jsxAttrs(frameFields, v).replace(/ (\w+)=\{false\}/g, ''), v.placeholder ? ` placeholder="${v.placeholder}"` : '', v.streaming ? ' streaming' : ''),
    },
};

export default doc;
