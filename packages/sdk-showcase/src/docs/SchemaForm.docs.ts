import { createElement as h, useState } from 'react';
import { SchemaForm } from '../../../sdk/src/ui/form/SchemaForm';
import type { ComponentDoc } from '../types';

const schema = {
    type: 'object',
    required: ['name'],
    properties: {
        name: { type: 'string', description: 'Display name' },
        temperature: { type: 'number' },
        stream: { type: 'boolean' },
        mode: { enum: ['fast', 'balanced', 'careful'] },
    },
};

function Demo() {
    const [value, setValue] = useState<Record<string, unknown>>({ name: 'Assistant' });
    return h('div', { style: { width: 360 } }, h(SchemaForm, {
        schema,
        value,
        onChange: (name, next) => setValue(current => {
            const copy = { ...current };
            if (next === undefined) delete copy[name]; else copy[name] = next;
            return copy;
        }),
    }));
}

const doc: ComponentDoc = {
    id: 'schema-form',
    title: 'SchemaForm',
    group: 'Inputs',
    description: 'A form made from a JSON Schema. Text, numbers, enums and booleans become inputs; structured values are edited as YAML. Required and filled-in fields show first; the rest wait under "more".',
    importLine: "import { SchemaForm } from '@cluaiz/sdk';",
    props: [
        { name: 'schema', type: 'Record<string, unknown>', description: 'Required. An object schema; its properties become the fields.' },
        { name: 'value', type: 'unknown', description: 'Required. The current object.' },
        { name: 'onChange', type: '(name: string, value: unknown) => void', description: 'Required. One field changed; undefined removes it.' },
        { name: 'resolve', type: '(part: Schema) => Schema', default: 'identity', description: 'Follows $refs of the schema document.' },
        { name: 'exclude', type: 'string[]', default: '[]', description: 'Fields not shown here.' },
        { name: 'custom', type: 'Record<string, (value, set) => ReactNode>', default: '{}', description: 'Fields drawn by the caller instead, by name.' },
    ],
    examples: [
        {
            title: 'Default',
            code: [
                "const schema = { type: 'object', required: ['name'], properties: {",
                "    name: { type: 'string', description: 'Display name' },",
                "    temperature: { type: 'number' },",
                "    stream: { type: 'boolean' },",
                "    mode: { enum: ['fast', 'balanced', 'careful'] },",
                '} };',
                "const [value, setValue] = useState({ name: 'Assistant' });",
                '<SchemaForm schema={schema} value={value} onChange={(name, next) => setValue(current => {',
                '    const copy = { ...current };',
                '    if (next === undefined) delete copy[name]; else copy[name] = next;',
                '    return copy;',
                '})} />',
            ].join('\n'),
            render: () => h(Demo),
        },
    ],
};

export default doc;
