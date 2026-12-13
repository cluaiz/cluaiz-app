import { createElement as h } from 'react';
import { CATEGORIES_CODE, IconPickerDemo, pickerFields } from '../demos/PickerDemos';
import type { ComponentDoc, ControlValues } from '../types';

const fields = pickerFields(true);

function code(values: ControlValues): string {
    const cats = values.categories ? ' categories={categories}' : '';
    const pre = values.categories ? CATEGORIES_CODE : '';
    if (values.multiple || values.presentation === 'modal') {
        const modal = values.presentation === 'modal';
        return `${pre}const [icons, setIcons] = useState<string[]>(['Folder', 'Code']);\n${modal ? 'const [open, setOpen] = useState(false);\n<Button onClick={() => setOpen(true)}>Choose icons</Button>\n' : ''}<MultiIconPicker value={icons} onChange={setIcons}${cats} presentation="${modal ? 'modal' : 'popover'}"${modal ? ' open={open} onOpenChange={setOpen}' : ''} />`;
    }
    if (values.presentation === 'inline') return `${pre}const [icon, setIcon] = useState('Rocket');\n<IconPicker value={icon} onSelect={setIcon}${cats} />`;
    return `${pre}const [icon, setIcon] = useState('Rocket');\n<IconPickerButton value={icon} onChange={setIcon}${cats} />`;
}

const doc: ComponentDoc = {
    id: 'icon-picker',
    title: 'Icon picker',
    group: 'Icons',
    description: 'Search and a grid over the animated icon set. As a trigger button with a popover, inline, or with multiple for several icons.',
    importLine: "import { useState } from 'react';\nimport { Button } from '@cluaiz/ui/button';\nimport { IconPicker, IconPickerButton, MultiIconPicker, iconByName } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'string | string[]', description: 'Selected name; an array marks several.' },
        { name: 'onSelect', type: '(name: string) => void', description: 'IconPicker: called with the clicked name.' },
        { name: 'onChange', type: '(name: string) => void', description: 'IconPickerButton: called with the pick; the popover closes.' },
        { name: 'categories', type: '{ id; label; icons: string[] }[]', description: 'Optional tabs after "All".' },
        { name: 'suggested', type: 'string[]', description: 'Names listed first before a search.' },
        { name: 'pageSize', type: 'number', default: '240', description: 'Icons per page; "Show more" adds a page.' },
        { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'lg'", description: 'Trigger button size.' },
        { name: 'open / onOpenChange', type: 'boolean / (open) => void', description: 'Control the popover from outside.' },
        { name: 'anchor', type: '{ x: number; y: number }', description: 'Open at a screen point; no trigger is drawn.' },
    ],
    examples: [],
    controls: { fields, render: values => h(IconPickerDemo, { values }), code },
};

export default doc;
