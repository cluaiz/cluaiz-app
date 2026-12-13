import type { VariableControl, VariableValues } from '../variables/variableSchema';

export type ButtonExampleKind = 'sizes' | 'states' | 'with-icon' | 'in-form';

export interface ComponentExampleDoc {
    id: string;
    title: string;
    description: string;
    kind: ButtonExampleKind;
    code: string;
}

export interface ComponentPropDoc {
    name: string;
    type: string;
    defaultValue: string;
    meaning: string;
}

export interface ComponentPageDoc {
    id: 'button';
    title: string;
    description: string;
    installCommand: string;
    importStatement: string;
    controls: readonly VariableControl[];
    buildCode: (values: VariableValues) => string;
    examples: readonly ComponentExampleDoc[];
    propsTable: readonly ComponentPropDoc[];
}

export const BUTTON_DOCS: ComponentPageDoc = {
    id: 'button',
    title: 'Button',
    description: 'Trigger actions, form submissions, and commands with consistent Cluaiz theme styling.',
    installCommand: 'npm i @cluaiz/sdk',
    importStatement: "import { Button } from '@cluaiz/sdk';",
    controls: [
        {
            key: 'variant',
            label: 'Variant',
            kind: 'select',
            options: ['default', 'secondary', 'outline', 'ghost', 'destructive', 'cyber', 'pixel', 'link'],
            defaultValue: 'default',
        },
        {
            key: 'size',
            label: 'Size',
            kind: 'select',
            options: ['sm', 'default', 'lg', 'icon'],
            defaultValue: 'default',
        },
        {
            key: 'label',
            label: 'Label',
            kind: 'text',
            placeholder: 'Button text...',
            defaultValue: 'Run Action',
        },
        {
            key: 'disabled',
            label: 'Disabled',
            kind: 'boolean',
            defaultValue: false,
        },
        {
            key: 'icon',
            label: 'Icon',
            kind: 'boolean',
            defaultValue: false,
        },
    ],
    buildCode: (values) => {
        const variant = String(values.variant || 'default');
        const size = String(values.size || 'default');
        const label = String(values.label || 'Run Action');
        const disabled = Boolean(values.disabled);
        const withIcon = Boolean(values.icon);

        const imports = withIcon
            ? "import { Button, Icons } from '@cluaiz/sdk';\n\nconst { Sparkles } = Icons;"
            : "import { Button } from '@cluaiz/sdk';";

        const props = [
            variant !== 'default' ? `variant="${variant}"` : '',
            size !== 'default' ? `size="${size}"` : '',
            disabled ? 'disabled' : '',
        ].filter(Boolean);

        const propString = props.length > 0 ? ` ${props.join(' ')}` : '';
        const iconNode = withIcon
            ? size === 'icon'
                ? '<Sparkles className="h-4 w-4" />'
                : '<Sparkles className="mr-sm h-4 w-4" />'
            : '';
        const content = size === 'icon' ? (iconNode || '★') : `${iconNode}${label}`;

        return `${imports}\n\nexport default function Example() {\n  return (\n    <Button${propString}>\n      ${content}\n    </Button>\n  );\n}`;
    },
    examples: [
        {
            id: 'button-sizes',
            title: 'Sizes',
            description: 'Compact sm, standard default, prominent lg, and square icon sizes.',
            kind: 'sizes',
            code: `import { Button, Icons } from '@cluaiz/sdk';

const { Sparkles } = Icons;

export function ButtonSizes() {
  return (
    <div className="flex flex-wrap items-center gap-md">
      <Button size="sm" variant="outline">Small</Button>
      <Button size="default" variant="outline">Default</Button>
      <Button size="lg" variant="outline">Large</Button>
      <Button size="icon" variant="outline" aria-label="Sparkles">
        <Sparkles className="h-4 w-4" />
      </Button>
    </div>
  );
}`,
        },
        {
            id: 'button-states',
            title: 'States',
            description: 'Interactive semantic variants and disabled state.',
            kind: 'states',
            code: `import { Button } from '@cluaiz/sdk';

export function ButtonStates() {
  return (
    <div className="flex flex-wrap items-center gap-md">
      <Button variant="default">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="destructive">Destructive</Button>
      <Button disabled>Disabled</Button>
    </div>
  );
}`,
        },
        {
            id: 'button-with-icon',
            title: 'With Icon',
            description: 'Pair leading or trailing icons with action labels.',
            kind: 'with-icon',
            code: `import { Button, Icons } from '@cluaiz/sdk';

const { Sparkles, ArrowRight } = Icons;

export function ButtonWithIcon() {
  return (
    <div className="flex flex-wrap items-center gap-md">
      <Button variant="default">
        <Sparkles className="mr-sm h-4 w-4" />
        Generate
      </Button>
      <Button variant="outline">
        Continue
        <ArrowRight className="ml-sm h-4 w-4" />
      </Button>
    </div>
  );
}`,
        },
        {
            id: 'button-in-form',
            title: 'In a Form',
            description: 'Combine Input with secondary Cancel and primary Submit buttons.',
            kind: 'in-form',
            code: `import { Button, Input } from '@cluaiz/sdk';

export function ButtonInForm() {
  return (
    <div className="flex w-full max-w-md flex-col gap-md">
      <Input placeholder="Project name..." />
      <div className="flex justify-end gap-sm">
        <Button variant="outline">Cancel</Button>
        <Button variant="default">Create Project</Button>
      </div>
    </div>
  );
}`,
        },
    ],
    propsTable: [
        {
            name: 'variant',
            type: "'default' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link' | 'cyber' | 'pixel'",
            defaultValue: "'default'",
            meaning: 'Visual style and emphasis of the button.',
        },
        {
            name: 'size',
            type: "'sm' | 'default' | 'lg' | 'icon'",
            defaultValue: "'default'",
            meaning: 'Controls height, horizontal padding, or square icon dimensions.',
        },
        {
            name: 'disabled',
            type: 'boolean',
            defaultValue: 'false',
            meaning: 'Prevents user clicks and applies dimmed disabled styling.',
        },
        {
            name: 'onClick',
            type: '(event: MouseEvent) => void',
            defaultValue: 'undefined',
            meaning: 'Callback fired when the user clicks the button.',
        },
        {
            name: 'children',
            type: 'ReactNode',
            defaultValue: 'required',
            meaning: 'Text label, icon, or mixed content rendered inside the button.',
        },
    ],
};
