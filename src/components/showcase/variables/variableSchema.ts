import type { ComponentId } from '../types';

export type VariableControl =
    | { key: string; label: string; kind: 'select'; options: readonly string[]; defaultValue: string }
    | { key: string; label: string; kind: 'text'; placeholder: string; defaultValue: string }
    | { key: string; label: string; kind: 'boolean'; defaultValue: boolean };

export type VariableValues = Record<string, string | boolean>;

export interface ComponentExampleSpec {
    id: string;
    title: string;
    description: string;
    code: string;
}

export interface ComponentShowcaseSpec {
    exports: readonly string[];
    variables: readonly VariableControl[];
    buildCode: (values: VariableValues) => string;
    examples: readonly ComponentExampleSpec[];
}

const uiImport = (exports: readonly string[]) =>
    `import { ${exports.join(', ')} } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';`;

/** Strongly-typed variable definitions and multiple Preview+Code examples per component. */
export const COMPONENT_SHOWCASE_SPECS: Partial<Record<ComponentId, ComponentShowcaseSpec>> = {
    button: {
        exports: ['Button'],
        variables: [
            { key: 'variant', label: 'Variant', kind: 'select', options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'cyber', 'pixel', 'link'], defaultValue: 'default' },
            { key: 'size', label: 'Size', kind: 'select', options: ['sm', 'default', 'lg'], defaultValue: 'default' },
            { key: 'label', label: 'Label', kind: 'text', placeholder: 'Button text...', defaultValue: 'Run Action' },
            { key: 'disabled', label: 'Disabled', kind: 'boolean', defaultValue: false },
        ],
        buildCode: (v) => `${uiImport(['Button'])}\n\nexport default function Example() {\n  return (\n    <Button variant="${v.variant}" size="${v.size}"${v.disabled ? ' disabled' : ''}>\n      ${v.label || 'Run Action'}\n    </Button>\n  );\n}`,
        examples: [
            {
                id: 'btn-variants',
                title: 'All Visual Variants',
                description: 'Standard, semantic, and themed button styles.',
                code: `${uiImport(['Button'])}\n\n<div className="flex flex-wrap gap-3">\n  <Button variant="default">Default</Button>\n  <Button variant="secondary">Secondary</Button>\n  <Button variant="outline">Outline</Button>\n  <Button variant="ghost">Ghost</Button>\n  <Button variant="destructive">Destructive</Button>\n  <Button variant="cyber">Cyber</Button>\n  <Button variant="pixel">Pixel</Button>\n</div>`,
            },
            {
                id: 'btn-sizes',
                title: 'Sizing Scale & Disabled State',
                description: 'Compact sm, default, and large buttons.',
                code: `${uiImport(['Button'])}\n\n<div className="flex items-center gap-3">\n  <Button size="sm" variant="outline">Small</Button>\n  <Button size="default" variant="outline">Default</Button>\n  <Button size="lg" variant="outline">Large</Button>\n  <Button disabled>Disabled</Button>\n</div>`,
            },
        ],
    },
    badge: {
        exports: ['Badge'],
        variables: [
            { key: 'variant', label: 'Variant', kind: 'select', options: ['default', 'secondary', 'outline', 'destructive', 'cyber', 'pixel'], defaultValue: 'default' },
            { key: 'label', label: 'Text', kind: 'text', placeholder: 'Badge label...', defaultValue: 'Local Engine' },
        ],
        buildCode: (v) => `${uiImport(['Badge'])}\n\nexport default function Example() {\n  return <Badge variant="${v.variant}">${v.label || 'Local Engine'}</Badge>;\n}`,
        examples: [
            {
                id: 'badge-all',
                title: 'Badge Variants',
                description: 'Status and category indicators.',
                code: `${uiImport(['Badge'])}\n\n<div className="flex flex-wrap gap-2">\n  <Badge>Default</Badge>\n  <Badge variant="secondary">Secondary</Badge>\n  <Badge variant="outline">Outline</Badge>\n  <Badge variant="cyber">Cyber</Badge>\n</div>`,
            },
        ],
    },
    tag: {
        exports: ['Tag'],
        variables: [
            { key: 'label', label: 'Label', kind: 'text', placeholder: 'Tag label...', defaultValue: 'Favourite' },
            { key: 'active', label: 'Active', kind: 'boolean', defaultValue: true },
        ],
        buildCode: (v) => `import { useState } from 'react';\n${uiImport(['Tag'])}\n\nexport default function Example() {\n  const [active, setActive] = useState(${Boolean(v.active)});\n  return <Tag active={active} onClick={() => setActive(!active)}>${v.label || 'Favourite'}</Tag>;\n}`,
        examples: [],
    },
    input: {
        exports: ['Input'],
        variables: [
            { key: 'sizeVariant', label: 'Size', kind: 'select', options: ['sm', 'default', 'lg'], defaultValue: 'default' },
            { key: 'label', label: 'Placeholder', kind: 'text', placeholder: 'Placeholder...', defaultValue: 'Enter prompt...' },
            { key: 'disabled', label: 'Disabled', kind: 'boolean', defaultValue: false },
        ],
        buildCode: (v) => `import { useState } from 'react';\n${uiImport(['Input'])}\n\nexport default function Example() {\n  const [value, setValue] = useState('');\n  return (\n    <Input\n      sizeVariant="${v.sizeVariant}"\n      value={value}\n      onChange={(e) => setValue(e.target.value)}\n      placeholder="${v.label || 'Enter prompt...'}"${v.disabled ? '\n      disabled' : ''}\n    />\n  );\n}`,
        examples: [],
    },
    toggleswitch: {
        exports: ['ToggleSwitch'],
        variables: [
            { key: 'size', label: 'Size', kind: 'select', options: ['sm', 'md'], defaultValue: 'md' },
            { key: 'active', label: 'Active', kind: 'boolean', defaultValue: true },
            { key: 'disabled', label: 'Disabled', kind: 'boolean', defaultValue: false },
        ],
        buildCode: (v) => `import { useState } from 'react';\n${uiImport(['ToggleSwitch'])}\n\nexport default function Example() {\n  const [active, setActive] = useState(${Boolean(v.active)});\n  return <ToggleSwitch active={active} size="${v.size}"${v.disabled ? ' disabled' : ''} onToggle={() => setActive(!active)} />;\n}`,
        examples: [],
    },
    alertbanner: {
        exports: ['AlertBanner'],
        variables: [
            { key: 'variant', label: 'Variant', kind: 'select', options: ['info', 'success', 'warning', 'error'], defaultValue: 'info' },
            { key: 'label', label: 'Message', kind: 'text', placeholder: 'Banner message...', defaultValue: 'Engine is connected and ready.' },
        ],
        buildCode: (v) => `${uiImport(['AlertBanner'])}\n\nexport default function Example() {\n  return <AlertBanner variant="${v.variant}" title="Status" message="${v.label || 'Ready.'}" />;\n}`,
        examples: [],
    },
    card: {
        exports: ['Card', 'CardHeader', 'CardTitle', 'CardContent'],
        variables: [
            { key: 'label', label: 'Title', kind: 'text', placeholder: 'Card title...', defaultValue: 'Extension Card' },
            { key: 'active', label: 'Hover', kind: 'boolean', defaultValue: true },
        ],
        buildCode: (v) => `${uiImport(['Card', 'CardHeader', 'CardTitle', 'CardContent'])}\n\nexport default function Example() {\n  return (\n    <Card${v.active ? ' hover' : ''}>\n      <CardHeader><CardTitle>${v.label || 'Extension Card'}</CardTitle></CardHeader>\n      <CardContent>Uses Cluaiz surface and text tokens.</CardContent>\n    </Card>\n  );\n}`,
        examples: [],
    },
};

/** Returns default variable values for a component spec. */
export function defaultVariableValues(spec?: ComponentShowcaseSpec): VariableValues {
    const out: VariableValues = {};
    if (!spec) return out;
    for (const ctrl of spec.variables) out[ctrl.key] = ctrl.defaultValue;
    return out;
}
