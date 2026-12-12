import { createElement as h, useState } from 'react';
import WakeSlider from '../../../sdk/src/ui/slider/WakeSlider';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

// The component's own colour defaults are fixed dark greys; the page passes theme tokens so it follows the theme.
const fields: ControlField[] = [
    { name: 'bars', kind: 'range', min: 8, max: 64, step: 1, default: 32 },
    { name: 'height', kind: 'range', min: 24, max: 96, step: 2, unit: 'px', default: 56 },
    { name: 'gap', kind: 'range', min: 1, max: 10, step: 1, unit: 'px', default: 4 },
    { name: 'reach', kind: 'range', min: 1, max: 16, step: 1, default: 6 },
    { name: 'step', kind: 'range', min: 1, max: 20, step: 1, default: 1 },
    { name: 'fillColor', kind: 'color', default: 'var(--accent-color)' },
    { name: 'trackColor', kind: 'color', default: 'var(--bg-tertiary)' },
    { name: 'showValue', kind: 'boolean', default: true },
    { name: 'disabled', kind: 'boolean', default: false },
];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [value, setValue] = useState(40);
    const props = { fillColor: 'var(--accent-color)', trackColor: 'var(--bg-tertiary)', showValue: true, ...values };
    return h('div', { style: { width: 300 } },
        h(WakeSlider, { ariaLabel: 'Volume', min: 0, max: 100, value, onChange: setValue, ...props }));
}

const USAGE = (attrs: string) => `const [value, setValue] = useState(40);
<WakeSlider ariaLabel="Volume" min={0} max={100} value={value} onChange={setValue}${attrs} />`;

const doc: ComponentDoc = {
    id: 'wake-slider',
    title: 'WakeSlider',
    group: 'Inputs',
    description: 'A number slider drawn as bars that rise in a wave around the thumb while it moves, then settle. It has the slider role and arrow-key steps; reduced motion turns the wave off.',
    importLine: "import { WakeSlider } from '@cluaiz/sdk';",
    props: [
        { name: 'value', type: 'number', description: 'Current value (controlled). Leave it out to use defaultValue.' },
        { name: 'defaultValue', type: 'number', default: '50', description: 'Start value when uncontrolled.' },
        { name: 'onChange', type: '(value: number) => void', description: 'Called with the new value.' },
        { name: 'min / max / step', type: 'number', default: '0 / 100 / 1', description: 'Value limits and step.' },
        { name: 'bars', type: 'number', default: '32', description: 'Number of bars drawn.' },
        { name: 'height', type: 'number', default: '56', description: 'Full bar height in pixels.' },
        { name: 'restHeight', type: 'number', default: '12', description: 'Bar height at rest, in pixels.' },
        { name: 'gap', type: 'number', default: '4', description: 'Space between bars in pixels.' },
        { name: 'fillColor', type: 'string', default: "'#f5f5f5'", description: 'Colour of the filled bars. Pass a theme token such as var(--accent-color).' },
        { name: 'trackColor', type: 'string', default: "'#27272a'", description: 'Colour of the empty bars. Pass a theme token such as var(--bg-tertiary).' },
        { name: 'crestColor', type: 'string', description: 'Colour at the top of the wave; fillColor when empty.' },
        { name: 'sensitivity / reach / skew / glide / smoothing', type: 'number', default: '1 / 6 / 0.6 / 0.3 / 100', description: 'Wave shape: how strong, how many bars wide, how lopsided, how long it trails, how soft.' },
        { name: 'showValue', type: 'boolean', default: 'false', description: 'Shows the value next to the bars.' },
        { name: 'formatValue', type: '(value: number) => string', description: 'Formats the shown value.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks input.' },
        { name: 'ariaLabel', type: 'string', default: "'Value'", description: 'Name read by screen readers.' },
        { name: 'className', type: 'string', description: 'Classes on the wrapper.' },
    ],
    examples: [{
        title: 'Default',
        code: USAGE(' fillColor="var(--accent-color)" trackColor="var(--bg-tertiary)" showValue'),
        render: () => h(Demo),
    }],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => USAGE(jsxAttrs(fields, values)),
    },
};

export default doc;
