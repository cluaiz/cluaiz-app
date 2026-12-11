import { createElement as h, useState } from 'react';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';
import type { ComponentDoc } from '../types';

function Demo({ size }: { size?: 'sm' | 'md' }) {
    const [active, setActive] = useState(true);
    return h(ToggleSwitch, { active, size, onToggle: () => setActive(!active), 'aria-label': 'Dark mode' });
}

const doc: ComponentDoc = {
    id: 'toggle-switch',
    title: 'ToggleSwitch',
    group: 'Inputs',
    description: 'An on/off switch with a spring thumb. It is keyboard accessible (Enter and Space) and uses role="switch".',
    importLine: "import { ToggleSwitch } from '@cluaiz/sdk';",
    props: [
        { name: 'active', type: 'boolean', description: 'Required. On or off.' },
        { name: 'onToggle', type: '() => void', description: 'Called on click, Enter or Space.' },
        { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Switch size.' },
        { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks toggling and dims the switch.' },
        { name: 'loading', type: 'boolean', default: 'false', description: 'Shows a spinner in the thumb and blocks toggling.' },
        { name: 'id', type: 'string', description: 'Element id.' },
        { name: 'aria-label', type: 'string', description: 'Name for screen readers.' },
        { name: 'className', type: 'string', description: 'Extra classes.' },
    ],
    examples: [
        {
            title: 'Default',
            code: 'const [active, setActive] = useState(true);\n<ToggleSwitch active={active} onToggle={() => setActive(!active)} aria-label="Dark mode" />',
            render: () => h(Demo),
        },
        {
            title: 'Small',
            code: '<ToggleSwitch size="sm" active={active} onToggle={() => setActive(!active)} aria-label="Dark mode" />',
            render: () => h(Demo, { size: 'sm' }),
        },
        {
            title: 'Loading and disabled',
            code: '<ToggleSwitch active loading />\n<ToggleSwitch active={false} disabled />',
            render: () => [h(ToggleSwitch, { key: 1, active: true, loading: true }), h(ToggleSwitch, { key: 2, active: false, disabled: true })],
        },
    ],
};

export default doc;
