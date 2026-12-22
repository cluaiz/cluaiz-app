import { createElement as h } from 'react';
import { CATEGORIES_CODE, IconPickerDemo, pickerFields } from '../demos/PickerDemos';
import type { ComponentDoc, ControlValues } from '../types';

const fields = pickerFields(true);

function code(values: ControlValues): string {
    const cats = values.categories ? ' categories={categories}' : '';
    const pre = values.categories ? CATEGORIES_CODE : '';
    if (values.multiple) {
        const state = `${pre}const [icons, setIcons] = useState<string[]>(['Folder', 'Code']);\n`;
        if (values.presentation === 'inline') return `${state}<IconPicker multiple value={icons} onChange={setIcons}${cats} />`;
        return `${state}<IconPickerButton multiple value={icons} onChange={setIcons}${cats} />`;
    }
    if (values.presentation === 'inline') return `${pre}const [icon, setIcon] = useState('Rocket');\n<IconPicker value={icon} onSelect={setIcon}${cats} />`;
    return `${pre}const [icon, setIcon] = useState('Rocket');\n<IconPickerButton value={icon} onChange={setIcon}${cats} />`;
}

const doc: ComponentDoc = {
    id: 'icon-picker',
    title: 'Icon picker',
    group: 'Icons',
    description: 'Search and a grid over the animated icon set. As a trigger button with a popover, or inline. With multiple, picked icons show as removable chips with a count; the button version saves on Done and drops the draft on Cancel.',
    importLine: "import { useState } from 'react';\nimport { IconPicker, IconPickerButton } from '@cluaiz/picker/icon';",
    props: [
        { name: 'multiple', type: 'boolean', default: 'false', description: 'Pick several icons; value is then string[].' },
        { name: 'value', type: 'string | string[]', description: 'Selected name, or names with multiple.' },
        { name: 'onSelect', type: '(name: string) => void', description: 'IconPicker, one icon: called with the clicked name.' },
        { name: 'onChange', type: '(name: string) => void | (names: string[]) => void', description: 'IconPickerButton: called with the pick and the popover closes; with multiple, called on Done. IconPicker with multiple: called on every toggle.' },
        { name: 'label', type: 'string', default: "'Choose icons'", description: 'IconPickerButton with multiple: trigger text.' },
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
