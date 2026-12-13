import { createElement as h } from 'react';
import { EmojiPickerDemo } from '../demos/PickerDemos';
import type { ComponentDoc, ControlValues } from '../types';

function code(values: ControlValues): string {
    if (values.presentation === 'inline') return "const [emoji, setEmoji] = useState('🚀');\n<EmojiPicker onSelect={setEmoji} />";
    return "const [emoji, setEmoji] = useState('🚀');\n<EmojiPickerButton value={emoji} onChange={setEmoji} />";
}

const doc: ComponentDoc = {
    id: 'emoji-picker',
    title: 'Emoji picker',
    group: 'Icons',
    description: 'Search and category tabs over the emoji set. As a trigger button with a popover, or inline in your own panel.',
    importLine: "import { useState } from 'react';\nimport { EmojiPicker } from '@cluaiz/ui/emoji';\nimport { EmojiPickerButton } from '@cluaiz/ui/picker';",
    props: [
        { name: 'onSelect', type: '(emoji: string) => void', description: 'EmojiPicker: called with the clicked emoji.' },
        { name: 'noAnimation', type: 'boolean', default: 'false', description: 'EmojiPicker: skip the open animation.' },
        { name: 'value', type: 'string', description: 'EmojiPickerButton: the emoji shown on the trigger.' },
        { name: 'onChange', type: '(emoji: string) => void', description: 'EmojiPickerButton: called with the pick; the popover closes.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'lg'", description: 'Trigger button size.' },
    ],
    examples: [],
    controls: {
        fields: [{ name: 'presentation', kind: 'select', options: ['popover', 'inline'], default: 'popover' }],
        render: values => h(EmojiPickerDemo, { values }),
        code,
    },
};

export default doc;
