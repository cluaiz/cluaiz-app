import React, { useState } from 'react';
import { deriveRadii } from '../../../sdk/src/theme/deriveThemeVars';
import { Badge } from '../../../sdk/src/ui/display/Badge';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Card } from '../../../sdk/src/layout/page/Card';
import { Input } from '../../../sdk/src/ui/input/Input';
import { RangeSlider } from '../../../sdk/src/ui/slider/RangeSlider';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';
import { Section, TokenRow, useResolved } from './shared';

/** The radius scale and how deriveRadii() makes each step from the theme's --radius-base. */
const SCALE: [string, string][] = [
    ['--radius-none', '0'], ['--radius-sm', 'max(2px, round(base x 0.5))'], ['--radius-md', 'base'],
    ['--radius-lg', 'round(base x 1.5)'], ['--radius-xl', 'base x 2'], ['--radius-full', '9999px'],
];

/** Default step per component (packages/sdk/DESIGN.md, Radius rules). */
const RULES: { step: string; components: string; demo: React.ReactNode }[] = [
    { step: '--radius-md', components: 'Button, IconButton, Input, TextArea, Select trigger, tab and segment items', demo: <Button>Button</Button> },
    { step: '--radius-sm', components: 'Badge, Tag, Tooltip, Chip, ContextChip, inline code', demo: <Badge>Badge</Badge> },
    { step: '--radius-lg', components: 'Card, panels, Sidebar rows, SelectableCard, Accordion, CodeBlock, AlertBanner', demo: <Card className="px-[var(--sc-s4)] py-[var(--sc-s3)]">Card</Card> },
    { step: '--radius-xl', components: 'Dialog, Drawer, ConfirmationModal, menus and dropdowns, popovers, toasts', demo: <div className="sc-radius-box w-32" style={{ borderRadius: 'var(--radius-xl)' }} /> },
    { step: '--radius-full', components: 'Toggle track and thumb, pill counters, avatars, dots', demo: <ToggleSwitch active aria-label="Pill" onToggle={() => {}} /> },
    { step: 'nest-inner', components: 'Anything rounded inside a rounded, padded container: menu items, segment items, pill tabs', demo: <span className="sc-muted">see the rule below</span> },
];

function Nesting() {
    const [pad, setPad] = useState(8);
    const box = (inner: string, label: string) => (
        <div className="flex flex-col items-center gap-[var(--sc-s2)]">
            <div style={{ borderRadius: 'var(--radius-xl)', padding: pad, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)' }}>
                <div style={{ borderRadius: inner, width: 120, height: 56, background: 'var(--accent-color)' }} />
            </div>
            <span className="sc-muted">{label}</span>
        </div>
    );
    return (
        <div className="sc-card flex flex-col gap-[var(--sc-s3)]">
            <label className="flex items-center gap-[var(--sc-s3)]">
                <span className="sc-muted whitespace-nowrap">Padding {pad}px</span>
                <RangeSlider aria-label="Padding" min={0} max={20} value={pad} onChange={event => setPad(Number(event.target.value))} />
            </label>
            <div className="flex flex-wrap gap-[var(--sc-s6)]">
                {box('var(--radius-xl)', 'Wrong: inner = outer')}
                {box(`max(0px, calc(var(--radius-xl) - ${pad}px))`, 'Right: inner = outer - padding')}
            </div>
        </div>
    );
}

export function ShapePage() {
    const { ref, values } = useResolved(SCALE.map(([name]) => name), 'borderTopLeftRadius');
    const base = useResolved(['--radius-base'], 'width');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <div ref={base.ref} />
            <Section title="Radius rules" text="Components pick a step from one scale; nobody writes a radius number. Default step per component:">
                <div className="sc-card overflow-x-auto">
                    <table className="sc-table">
                        <thead><tr><th>Step</th><th>Components</th><th>Live</th></tr></thead>
                        <tbody>{RULES.map(rule => <tr key={rule.step}><td className="font-mono">{rule.step}</td><td>{rule.components}</td><td>{rule.demo}</td></tr>)}</tbody>
                    </table>
                </div>
            </Section>
            <Section title="Scale" text={<>Each theme gives one --radius-base (now {base.values['--radius-base'] || '?'}). deriveThemeVars() turns it into the scale below; a base of 0 makes every step 0.</>}>
                <div className="sc-trows">
                    {SCALE.map(([name, formula]) => (
                        <TokenRow key={name} name={name} value={values[name]} note={<>Formula: {formula}</>}
                            demo={<div className="sc-radius-box w-24" style={{ borderRadius: `var(${name})` }} />} />
                    ))}
                </div>
            </Section>
            <Section title="Nested radius rule" text="Outer radius = inner radius + padding. A container sets --nest-r and --nest-p and takes .nest-outer; its child takes .nest-inner. Move the padding: the right pair keeps an even gap.">
                <Nesting />
            </Section>
            <Section title="Sharp themes" text="A theme with --radius-base 0 (or not a number) sets every step to 0px, full too. The same components:">
                <div className="sc-sandbox flex flex-wrap items-center gap-[var(--sc-s3)]" style={deriveRadii('0px') as React.CSSProperties}>
                    <Button>Button</Button><Badge>Badge</Badge><Input className="w-40" aria-label="Field" defaultValue="Input" /><ToggleSwitch active aria-label="Pill" onToggle={() => {}} />
                </div>
            </Section>
        </div>
    );
}
