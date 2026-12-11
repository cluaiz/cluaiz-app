import React, { useMemo, useState } from 'react';
import { THEMES } from '../../../sdk/src/theme/themes';
import { deriveThemeVars } from '../../../sdk/src/theme/deriveThemeVars';
import { Badge } from '../../../sdk/src/ui/display/Badge';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Card } from '../../../sdk/src/layout/page/Card';
import { Input } from '../../../sdk/src/ui/input/Input';
import { Select } from '../../../sdk/src/ui/select/Select';
import { RangeSlider } from '../../../sdk/src/ui/slider/RangeSlider';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';
import { Section } from './shared';

const FONTS = [
    { value: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', label: 'System UI' },
    { value: 'Georgia, "Times New Roman", serif', label: 'Serif' },
    { value: 'ui-monospace, Consolas, monospace', label: 'Monospace' },
];
const LIGHT = ['light', 'classic', 'mint', 'rose'];

const FLOW = [
    { title: 'Theme', text: '13 base values per theme in themes.ts: 3 backgrounds, border, accent, glow, 3 text colours, radius base, font, border style, glow effect.' },
    { title: 'Settings knobs', text: 'Accent, background glow, borders and contrast, text size, compact mode, font and reduce motion.' },
    { title: 'Tokens', text: 'deriveThemeVars() mixes the two into CSS variables on the theme root. Fixed scales (space, control sizes, shadows, layers, motion) come from tokens.css.' },
    { title: 'Components', text: 'SDK components only read var(--token), so every component follows every change at once.' },
];

/** The sandbox: the knobs set the derived variables on this wrapper only, never on the App. */
export function HowThemingPage() {
    const [theme, setTheme] = useState('dark');
    const [accent, setAccent] = useState(THEMES.dark.properties['--accent-color']);
    const [glow, setGlow] = useState(15);
    const [border, setBorder] = useState(50);
    const [size, setSize] = useState(14);
    const [compact, setCompact] = useState(false);
    const [font, setFont] = useState(FONTS[0].value);
    const [still, setStill] = useState(false);
    const pickTheme = (name: string) => { setTheme(name); setAccent(THEMES[name].properties['--accent-color']); };
    const style = useMemo(() => {
        const { vars } = deriveThemeVars(THEMES[theme], {
            dark: !LIGHT.includes(theme), accent, bgGlowOpacity: glow, borderStrength: border,
            fontSize: size, textScale: 1, fontFamily: font, compactMode: compact,
        });
        const motion = still ? { '--motion-fast': '0ms', '--motion-normal': '0ms', '--motion-slow': '0ms' } : {};
        // Compact mode changes the root font size (every rem); the sandbox can only imitate it with zoom.
        return { ...vars, ...motion, zoom: compact ? 0.9375 : 1, fontFamily: 'var(--font-family)' } as React.CSSProperties;
    }, [theme, accent, glow, border, size, compact, font, still]);
    const knob = (label: string, control: React.ReactNode) => (
        <label className="sc-tile">{<span className="sc-tile-label">{label}</span>}<span className="flex min-w-0 items-center gap-[var(--sc-s2)]">{control}</span></label>
    );
    return (
        <div className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="The pipeline">
                <ol className="sc-flow">
                    {FLOW.map((step, i) => (
                        <li key={step.title} className="sc-flow-step">
                            <span className="sc-flow-num">{i + 1}</span>
                            <span className="sc-h3">{step.title}</span>
                            <span className="sc-muted">{step.text}</span>
                        </li>
                    ))}
                </ol>
            </Section>
            <Section title="Sandbox" text="Change the knobs: only the screen below changes. Your App settings stay as they are.">
                <div className="sc-card sc-customize">
                    {knob('Theme', <Select size="sm" aria-label="Theme" value={theme} onChange={pickTheme} options={Object.keys(THEMES).map(name => ({ value: name, label: THEMES[name].name }))} />)}
                    {knob('Accent', <Input type="color" variant="bare" aria-label="Accent" className="sc-color-input" value={accent} onChange={event => setAccent(event.target.value)} />)}
                    {knob(`Background glow ${glow}`, <RangeSlider aria-label="Background glow" min={0} max={100} value={glow} onChange={event => setGlow(Number(event.target.value))} />)}
                    {knob(`Border strength ${border}`, <RangeSlider aria-label="Border strength" min={0} max={100} value={border} onChange={event => setBorder(Number(event.target.value))} />)}
                    {knob(`Text size ${size}px`, <RangeSlider aria-label="Text size" min={11} max={18} value={size} onChange={event => setSize(Number(event.target.value))} />)}
                    {knob('Font', <Select size="sm" aria-label="Font" value={font} onChange={setFont} options={FONTS} />)}
                    {knob('Compact', <ToggleSwitch size="sm" aria-label="Compact" active={compact} onToggle={() => setCompact(!compact)} />)}
                    {knob('Reduce motion', <ToggleSwitch size="sm" aria-label="Reduce motion" active={still} onToggle={() => setStill(!still)} />)}
                </div>
                <div className="sc-sandbox" style={style} data-testid="theme-sandbox">
                    <Card className="flex w-full max-w-md flex-col gap-[var(--space-4)] p-[var(--space-6)]">
                        <div className="flex items-center gap-[var(--space-2)]">
                            <h3 className="m-0 text-[length:var(--text-lg)] font-semibold text-[var(--text-primary)]">Project settings</h3>
                            <Badge>Beta</Badge>
                        </div>
                        <p className="m-0 text-[length:var(--text-sm)] text-[var(--text-secondary)]">Secondary text. <span className="text-[var(--text-muted)]">Muted text.</span></p>
                        <Input defaultValue="Daily notes" aria-label="Name" />
                        <Select aria-label="Model" defaultValue="small" options={[{ value: 'small', label: 'Small model' }, { value: 'large', label: 'Large model' }]} />
                        <div className="flex items-center justify-between text-[length:var(--text-sm)] text-[var(--text-primary)]">
                            Sync <ToggleSwitch active aria-label="Sync" onToggle={() => {}} />
                        </div>
                        <div className="flex gap-[var(--space-2)]"><Button>Save</Button><Button variant="outline">Cancel</Button></div>
                    </Card>
                </div>
            </Section>
        </div>
    );
}
