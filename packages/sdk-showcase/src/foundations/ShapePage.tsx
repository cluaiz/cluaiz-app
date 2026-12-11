import React from 'react';
import { deriveRadii } from '../../../sdk/src/theme/deriveThemeVars';
import { Badge } from '../../../sdk/src/ui/display/Badge';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Card } from '../../../sdk/src/layout/page/Card';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';
import { Section, TokenRow, useResolved } from './shared';

const RADII: { name: string; formula: string; demo: React.ReactNode }[] = [
    { name: '--radius-btn', formula: 'base', demo: <Button>Button</Button> },
    { name: '--radius-badge', formula: 'max(4px, round(base x 0.75))', demo: <Badge>Badge</Badge> },
    { name: '--radius-card', formula: 'round(base x 1.5)', demo: <Card className="px-[var(--sc-s4)] py-[var(--sc-s3)]">Card</Card> },
    { name: '--radius-modal', formula: 'base x 2', demo: <div className="sc-radius-box w-32" style={{ borderRadius: 'var(--radius-modal)' }} /> },
    { name: '--radius-pill', formula: '9999px', demo: <ToggleSwitch active aria-label="Pill" onToggle={() => {}} /> },
];

function Samples() {
    return <div className="flex flex-wrap items-center gap-[var(--sc-s3)]">{RADII.map(radius => <span key={radius.name}>{radius.demo}</span>)}</div>;
}

export function ShapePage() {
    const { ref, values } = useResolved(RADII.map(radius => radius.name), 'borderTopLeftRadius');
    const base = useResolved(['--radius-base'], 'width');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <div ref={base.ref} />
            <Section title="Radius base" text={<>Each theme gives one --radius-base (now {base.values['--radius-base'] || '?'}). deriveThemeVars() turns it into five radius tokens, so one value reshapes every component.</>}>
                <div className="sc-trows">
                    {RADII.map(radius => (
                        <TokenRow key={radius.name} name={radius.name} value={values[radius.name]} demo={radius.demo} note={<>Formula: {radius.formula}</>} />
                    ))}
                </div>
            </Section>
            <Section title="Sharp themes" text="A theme with --radius-base 0 (or not a number) sets all five tokens to 0px, the pill too. The same components with those values:">
                <div className="sc-sandbox" style={deriveRadii('0px') as React.CSSProperties}><Samples /></div>
            </Section>
        </div>
    );
}
