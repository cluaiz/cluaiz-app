import { useState } from 'react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Tag } from '../ui/Tag';
import { Input } from '../ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { AlertBanner, type AlertBannerVariant } from '../ui/AlertBanner';
import type { ComponentId } from './types';

export interface CustomizerState {
    variant: string;
    size: string;
    disabled: boolean;
    active: boolean;
    label: string;
}

const CUSTOMIZABLE_IDS = new Set<ComponentId>([
    'button', 'badge', 'tag', 'input', 'toggleswitch', 'alertbanner', 'card',
]);

export function isCustomizableComponent(id: ComponentId): boolean {
    return CUSTOMIZABLE_IDS.has(id);
}

/** Generates live JSX usage code matching the user's current Customize bar settings. */
export function buildCustomizedCode(id: ComponentId, state: CustomizerState): string | null {
    switch (id) {
        case 'button':
            return `import { Button } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  return (\n    <Button variant="${state.variant}" size="${state.size}"${state.disabled ? ' disabled' : ''}>\n      ${state.label || 'Run Action'}\n    </Button>\n  );\n}`;
        case 'badge':
            return `import { Badge } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  return <Badge variant="${state.variant === 'default' ? 'default' : state.variant}">${state.label || 'Local Engine'}</Badge>;\n}`;
        case 'tag':
            return `import { useState } from 'react';\nimport { Tag } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  const [active, setActive] = useState(${state.active});\n  return <Tag active={active} onClick={() => setActive(!active)}>${state.label || 'Favourite'}</Tag>;\n}`;
        case 'input':
            return `import { useState } from 'react';\nimport { Input } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  const [value, setValue] = useState('');\n  return (\n    <Input\n      value={value}\n      onChange={(e) => setValue(e.target.value)}\n      placeholder="${state.label || 'Type something...'}"${state.disabled ? '\n      disabled' : ''}\n    />\n  );\n}`;
        case 'toggleswitch':
            return `import { useState } from 'react';\nimport { ToggleSwitch } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  const [active, setActive] = useState(${state.active});\n  return <ToggleSwitch active={active} size="${state.size === 'sm' ? 'sm' : 'md'}"${state.disabled ? ' disabled' : ''} onToggle={() => setActive(!active)} />;\n}`;
        case 'alertbanner': {
            const v = (['warning', 'error', 'info', 'success'].includes(state.variant) ? state.variant : 'info') as AlertBannerVariant;
            return `import { AlertBanner } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  return <AlertBanner variant="${v}" title="Status" message="${state.label || 'Ready to run.'}" />;\n}`;
        }
        case 'card':
            return `import { Card, CardHeader, CardTitle, CardContent } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';\n\nexport default function Example() {\n  return (\n    <Card${state.active ? ' hover' : ''}>\n      <CardHeader><CardTitle>${state.label || 'My Extension'}</CardTitle></CardHeader>\n      <CardContent>Uses Cluaiz surface and text tokens.</CardContent>\n    </Card>\n  );\n}`;
        default:
            return null;
    }
}

const BUTTON_VARIANTS = ['default', 'secondary', 'outline', 'ghost', 'destructive', 'cyber', 'pixel', 'link'] as const;
const BADGE_VARIANTS = ['default', 'secondary', 'outline', 'destructive', 'cyber', 'pixel'] as const;
const ALERT_VARIANTS = ['info', 'success', 'warning', 'error'] as const;
const BUTTON_SIZES = ['sm', 'default', 'lg'] as const;

/** React Bits-inspired interactive stage + bottom Customize bar for live prop experimentation. */
export function ShowcaseCustomizer({
    id,
    state,
    onChange,
}: {
    id: ComponentId;
    state: CustomizerState;
    onChange: (next: CustomizerState) => void;
}) {
    const [resetKey, setResetKey] = useState(0);

    const variantList = id === 'button' ? BUTTON_VARIANTS : id === 'badge' ? BADGE_VARIANTS : id === 'alertbanner' ? ALERT_VARIANTS : null;
    const activeVariant = variantList && (variantList as readonly string[]).includes(state.variant) ? state.variant : variantList?.[0] ?? 'default';

    return (
        <div className="space-y-4">
            <div key={resetKey} className="relative flex min-h-[220px] items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/30 p-8">
                <button
                    type="button"
                    title="Reset preview"
                    onClick={() => setResetKey(k => k + 1)}
                    className="absolute right-3 top-3 cursor-pointer rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2 py-1 text-px-10 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                    Reset
                </button>

                {id === 'button' && (
                    <Button variant={activeVariant as any} size={state.size as any} disabled={state.disabled}>
                        {state.label || 'Run Action'}
                    </Button>
                )}
                {id === 'badge' && (
                    <Badge variant={activeVariant as any}>{state.label || 'Local Engine'}</Badge>
                )}
                {id === 'tag' && (
                    <Tag active={state.active} onClick={() => onChange({ ...state, active: !state.active })}>
                        {state.label || 'Favourite'}
                    </Tag>
                )}
                {id === 'input' && (
                    <div className="w-full max-w-sm">
                        <Input placeholder={state.label || 'Type something...'} disabled={state.disabled} />
                    </div>
                )}
                {id === 'toggleswitch' && (
                    <ToggleSwitch
                        active={state.active}
                        size={state.size === 'sm' ? 'sm' : 'md'}
                        disabled={state.disabled}
                        onToggle={() => onChange({ ...state, active: !state.active })}
                    />
                )}
                {id === 'alertbanner' && (
                    <div className="w-full max-w-md">
                        <AlertBanner variant={activeVariant as AlertBannerVariant} title="Status" message={state.label || 'Ready to run.'} />
                    </div>
                )}
                {id === 'card' && (
                    <Card hover={state.active} className="w-full max-w-sm">
                        <CardHeader><CardTitle>{state.label || 'My Extension'}</CardTitle></CardHeader>
                        <CardContent className="text-xs text-[var(--text-secondary)]">Uses Cluaiz surface and text tokens.</CardContent>
                    </Card>
                )}
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/30 p-4">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Customize</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {variantList && (
                        <div className="space-y-1">
                            <span className="block text-px-11 text-[var(--text-muted)]">Variant</span>
                            <select
                                value={activeVariant}
                                onChange={e => onChange({ ...state, variant: e.target.value })}
                                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                                {variantList.map(v => <option key={v} value={v}>{v}</option>)}
                            </select>
                        </div>
                    )}

                    {(id === 'button' || id === 'toggleswitch') && (
                        <div className="space-y-1">
                            <span className="block text-px-11 text-[var(--text-muted)]">Size</span>
                            <div className="flex gap-1">
                                {(id === 'button' ? BUTTON_SIZES : ['sm', 'md'] as const).map(s => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => onChange({ ...state, size: s })}
                                        className={`flex-1 cursor-pointer rounded-lg border px-2 py-1 text-xs ${
                                            state.size === s
                                                ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/15 text-[var(--text-primary)]'
                                                : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="space-y-1">
                        <span className="block text-px-11 text-[var(--text-muted)]">{id === 'input' ? 'Placeholder' : 'Label / Text'}</span>
                        <input
                            type="text"
                            value={state.label}
                            onChange={e => onChange({ ...state, label: e.target.value })}
                            placeholder="Custom text..."
                            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                    </div>

                    {(id === 'button' || id === 'input' || id === 'toggleswitch') && (
                        <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs">
                            <input type="checkbox" checked={state.disabled} onChange={e => onChange({ ...state, disabled: e.target.checked })} className="accent-[var(--accent-color)]" />
                            <span>Disabled</span>
                        </label>
                    )}

                    {(id === 'tag' || id === 'toggleswitch' || id === 'card') && (
                        <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs">
                            <input type="checkbox" checked={state.active} onChange={e => onChange({ ...state, active: e.target.checked })} className="accent-[var(--accent-color)]" />
                            <span>{id === 'card' ? 'Hover Effect' : 'Active'}</span>
                        </label>
                    )}
                </div>
            </div>
        </div>
    );
}
