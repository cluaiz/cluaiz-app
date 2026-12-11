import { createElement as h, useState } from 'react';
import { ElasticSlider } from '../../../sdk/src/ui/slider/ElasticSlider';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const sliderFields: ControlField[] = [
    { name: 'step', kind: 'range', min: 1, max: 20, step: 1, default: 1 },
    { name: 'height', kind: 'range', min: 20, max: 72, step: 2, unit: 'px', default: 36 },
    { name: 'bars', kind: 'range', min: 8, max: 64, step: 1, default: 36 },
];

function Demo({ options = {} }: { options?: ControlValues }) {
    const [value, setValue] = useState(40);
    return h('div', { style: { width: 280 } },
        h(ElasticSlider, { min: 0, max: 100, value, onChange: setValue, ...(options as Record<string, number>) }),
        h('div', { className: 'text-xs' }, `Value: ${value}`));
}

const doc: ComponentDoc = {
    id: 'elastic-slider',
    title: 'ElasticSlider',
    group: 'Inputs',
    description: 'A number slider drawn as a row of bars that react as the value moves.',
    importLine: "import { ElasticSlider } from '@cluaiz/sdk';",
    props: [
        { name: 'min', type: 'number', description: 'Required. Lowest value.' },
        { name: 'max', type: 'number', description: 'Required. Highest value.' },
        { name: 'value', type: 'number', description: 'Required. Current value.' },
        { name: 'onChange', type: '(value: number) => void', description: 'Required. Called with the new value.' },
        { name: 'step', type: 'number', default: '1', description: 'Value step.' },
        { name: 'height', type: 'number', default: '36', description: 'Height in pixels.' },
        { name: 'bars', type: 'number', default: '36', description: 'Number of bars drawn.' },
        { name: 'className', type: 'string', description: 'Class for the wrapper.' },
    ],
    examples: [
        {
            title: 'Default',
            code: 'const [value, setValue] = useState(40);\n<ElasticSlider min={0} max={100} value={value} onChange={setValue} />',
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
