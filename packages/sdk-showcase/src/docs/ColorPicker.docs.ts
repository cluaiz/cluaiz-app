import { createElement as h, useState } from 'react';
import { ColorField, ColorPicker } from '@cluaiz/ui/picker';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'variant', kind: 'select', options: ['field', 'swatch'], default: 'field' },
    { name: 'label', kind: 'text', default: 'Accent' },
    { name: 'disabled', kind: 'boolean', default: false },
];

function FieldDemo({ options = {} }: { options?: ControlValues }) {
    const [value, setValue] = useState('#6b98ad');
    return h('div', { style: { width: 320 } },
        h(ColorField, { label: 'Accent', value, onChange: setValue, ...(options as Record<string, never>) }));
}

function InlineDemo() {
    const [value, setValue] = useState('#6fa898');
    return h(ColorPicker, { value, onChange: setValue });
}

const doc: ComponentDoc = {
    id: 'color-picker',
    title: 'ColorPicker',
    group: 'Inputs',
    description: 'The one colour picker: a shade area, a hue bar, a live preview with the hex field and the eyedropper, and the theme\'s own colours as quick picks. ColorField opens it from a field or a round swatch in the dropdown panel.',
    importLine: "import { ColorField, ColorPicker } from '@cluaiz/picker/color';",
    props: [
        { name: 'value', type: 'string', description: 'Required. The colour as hex (#6b98ad).' },
        { name: 'onChange', type: '(hex: string) => void', description: 'Required. Called with the new colour as lower-case #rrggbb.' },
        { name: 'swatches', type: 'string[]', default: 'THEME_SWATCHES', description: 'Quick picks: hex colours or CSS variable names. The default reads the active theme. [] hides them.' },
        { name: 'label', type: 'ReactNode', description: 'ColorField only. The name at the left; also the accessible name.' },
        { name: 'variant', type: "'field' | 'swatch'", default: "'field'", description: 'ColorField only. A field with the hex and a chip, or a round swatch alone.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'ColorField only. Stops opening.' },
        { name: 'triggerClassName', type: 'string', description: 'ColorField only. Classes for the trigger.' },
        { name: 'className', type: 'string', description: 'Class for the wrapper.' },
    ],
    examples: [
        {
            title: 'Field',
            code: "const [value, setValue] = useState('#6b98ad');\n<ColorField label=\"Accent\" value={value} onChange={setValue} />",
            render: () => h(FieldDemo),
        },
        {
            title: 'Inline picker',
            code: "const [value, setValue] = useState('#6fa898');\n<ColorPicker value={value} onChange={setValue} />",
            render: () => h(InlineDemo),
        },
    ],
    controls: {
        fields,
        render: values => h(FieldDemo, { options: values }),
        code: values => `const [value, setValue] = useState('#6b98ad');\n<ColorField value={value} onChange={setValue}${jsxAttrs(fields, values)} />`,
    },
};

export default doc;
