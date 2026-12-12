import { createElement as h } from 'react';
import { CATEGORIES_CODE, IconEmojiDemo } from '../demos/PickerDemos';
import type { ComponentDoc, ControlValues } from '../types';

function code(values: ControlValues): string {
    const cats = values.categories ? ' categories={categories}' : '';
    const pre = (values.categories ? CATEGORIES_CODE : '') + "const [choice, setChoice] = useState<IconEmojiChoice>({ type: 'icon', value: 'Folder' });\n";
    if (values.presentation === 'inline') return `${pre}<IconEmojiPicker value={choice} onSelect={setChoice}${cats} />`;
    return `${pre}<IconEmojiPickerButton value={choice} onChange={setChoice}${cats} />\n// Draw a saved choice: <ChoiceGlyph choice={choice} />`;
}

const doc: ComponentDoc = {
    id: 'icon-emoji-picker',
    title: 'Icon and emoji picker',
    group: 'Icons',
    description: 'Icons and Emoji tabs in one picker. The result is { type, value }, so one field can hold either.',
    importLine: "import { IconEmojiPicker, IconEmojiPickerButton, ChoiceGlyph, type IconEmojiChoice } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: "{ type: 'icon' | 'emoji'; value: string }", description: 'The current choice; its tab opens first.' },
        { name: 'onSelect', type: '(choice) => void', description: 'IconEmojiPicker: called with the pick.' },
        { name: 'onChange', type: '(choice) => void', description: 'IconEmojiPickerButton: called with the pick; the popover closes.' },
        { name: 'categories / suggested / pageSize', type: 'see Icon picker', description: 'Passed to the Icons tab.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'lg'", description: 'Trigger button size.' },
    ],
    examples: [],
    controls: {
        fields: [
            { name: 'presentation', kind: 'select', options: ['popover', 'inline'], default: 'popover' },
            { name: 'categories', kind: 'boolean', default: true },
        ],
        render: values => h(IconEmojiDemo, { values }),
        code: values => `import { useState } from 'react';\n\n${code(values)}`,
    },
};

export default doc;
