import { createElement as h } from 'react';
import { CATEGORIES_CODE, IconPickerDemo } from '../demos/PickerDemos';
import type { ComponentDoc, ControlValues } from '../types';

function code(values: ControlValues): string {
    const cats = values.categories ? ' categories={categories}' : '';
    const pre = (values.categories ? CATEGORIES_CODE : '') + "const [icons, setIcons] = useState<string[]>(['Folder', 'Code']);\n";
    if (values.presentation === 'modal') return `${pre}const [open, setOpen] = useState(false);\n<Button onClick={() => setOpen(true)}>Choose icons</Button>\n<MultiIconPicker presentation="modal" open={open} onOpenChange={setOpen} value={icons} onChange={setIcons}${cats} />`;
    return `${pre}<MultiIconPicker value={icons} onChange={setIcons}${cats} />`;
}

const doc: ComponentDoc = {
    id: 'multi-icon-picker',
    title: 'Multi icon picker (modal)',
    group: 'Icons',
    description: 'Pick several icons. Chosen icons show as removable chips with a count; Done saves the draft and Cancel drops it. Opens in a modal Dialog or a popover.',
    importLine: "import { useState } from 'react';\nimport { Button } from '@cluaiz/ui/button';\nimport { MultiIconPicker } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'string[]', description: 'Saved icon names.' },
        { name: 'onChange', type: '(names: string[]) => void', description: 'Called on Done with the new list.' },
        { name: 'presentation', type: "'popover' | 'modal'", default: "'popover'", description: 'Popover with its own trigger, or a Dialog you open.' },
        { name: 'open / onOpenChange', type: 'boolean / (open) => void', description: 'Open state; needed for modal.' },
        { name: 'label', type: 'string', default: "'Choose icons'", description: 'Trigger text and modal title.' },
        { name: 'categories / suggested / pageSize', type: 'see Icon picker', description: 'Passed to the grid.' },
    ],
    examples: [],
    controls: {
        fields: [
            { name: 'presentation', kind: 'select', options: ['modal', 'popover'], default: 'modal' },
            { name: 'categories', kind: 'boolean', default: true },
            { name: 'multiple', kind: 'boolean', default: true },
        ],
        render: values => h(IconPickerDemo, { values: { ...values, multiple: true } }),
        code,
    },
};

export default doc;
