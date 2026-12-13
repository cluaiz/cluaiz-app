import { createElement as h, useState } from 'react';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const sliderFields: ControlField[] = [
    { name: 'step', kind: 'range', min: 1, max: 20, step: 1, default: 1 },
    { name: 'label', kind: 'text', default: 'Volume' },
    { name: 'showPercent', kind: 'boolean', default: true },
    { name: 'disabled', kind: 'boolean', default: false },
];

function Demo({ options = {} }: { options?: ControlValues }) {
    const [value, setValue] = useState(40);
    return h('div', { style: { width: 320 } },
        h(ElasticSlider, { label: 'Volume', min: 0, max: 100, value, onChange: setValue, ...(options as Record<string, never>) }));
}

const doc: ComponentDoc = {
    id: 'elastic-slider',
    title: 'ElasticSlider',
    group: 'Inputs',
    description: 'A button-sized number slider: tick dots across, a fill up to the value with a handle line, the label at the left and the percent at the right. Native range input underneath for keys and screen readers.',
    importLine: "import { ElasticSlider } from '@cluaiz/ui/choice';",
    props: [
        { name: 'min', type: 'number', description: 'Required. Lowest value.' },
        { name: 'max', type: 'number', description: 'Required. Highest value.' },
        { name: 'value', type: 'number', description: 'Required. Current value.' },
        { name: 'onChange', type: '(value: number) => void', description: 'Required. Called with the new value.' },
        { name: 'step', type: 'number', default: '1', description: 'Value step.' },
        { name: 'label', type: 'ReactNode', description: 'What the slider sets, shown at the left. Also its accessible name.' },
        { name: 'ariaLabel', type: 'string', description: 'Accessible name when there is no text label.' },
        { name: 'showPercent', type: 'boolean', default: 'true', description: 'Percent of the range shown at the right.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Dims it and stops input.' },
        { name: 'formatValue', type: '(value: number) => string', description: 'Text at the right instead of the percent.' },
        { name: 'className', type: 'string', description: 'Class for the wrapper.' },
    ],
    examples: [
        {
            title: 'Default',
            code: 'const [value, setValue] = useState(40);\n<ElasticSlider label="Volume" min={0} max={100} value={value} onChange={setValue} />',
            render: () => h(Demo),
        },
    ],
    controls: {
        fields: sliderFields,
        render: values => h(Demo, { options: values }),
        code: values => `const [value, setValue] = useState(40);\n<ElasticSlider min={0} max={100} value={value} onChange={setValue}${jsxAttrs(sliderFields, values)} />`,
    },
};

export default doc;
