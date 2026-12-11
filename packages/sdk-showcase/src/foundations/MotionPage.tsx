import { useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';
import { IconButton } from '../../../sdk/src/ui/icon-button/IconButton';
import { Input } from '../../../sdk/src/ui/input/Input';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';
import * as Lucide from '../../../sdk/src/icons/lucide';
import { Section, TokenRow, useResolved } from './shared';

const SPEEDS: [string, string][] = [['--motion-fast', 'hover and press'], ['--motion-normal', 'open and close'], ['--motion-slow', 'large panels']];

/** The states the SDK styles, the rule that draws each, and the tokens it reads (src/styles/components.css). */
const STATES: { state: string; rule: string; tokens: string }[] = [
    { state: 'Hover', rule: '.ui-btn-primary:hover, .ui-btn-outline:hover', tokens: '--accent-glow (primary); --bg-tertiary and --text-muted border (outline)' },
    { state: 'Active / pressed', rule: '.ui-btn:active', tokens: 'scale(0.98); no colour token' },
    { state: 'Focus visible', rule: '.ui-btn:focus-visible, .ui-input:focus-visible', tokens: '--focus-ring-w and --focus-ring-color (button); --accent-color border and ring (input)' },
    { state: 'Disabled', rule: '.ui-btn:disabled, .ui-input:disabled', tokens: 'opacity 0.5; no colour token' },
];

export function MotionPage() {
    const [on, setOn] = useState(false);
    const [sync, setSync] = useState(true);
    const { ref, values } = useResolved(SPEEDS.map(([name]) => name), 'transitionDuration');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Durations" text="Every transition uses one of three durations with --ease-standard. Press replay to run them.">
                <div className="flex justify-end">
                    <IconButton size="sm" className="sc-icon" aria-label="Replay" onClick={() => setOn(!on)}><Lucide.RotateCcw size={14} /></IconButton>
                </div>
                <div className="sc-trows">
                    {SPEEDS.map(([name, use]) => (
                        <TokenRow key={name} name={name} value={values[name]} note={<>Use for: {use}.</>}
                            demo={<span className="sc-track"><span className="sc-dot" style={{ transform: on ? 'translateX(var(--sc-dot-end))' : 'none', transition: `transform var(${name}) var(--ease-standard)` }} /></span>} />
                    ))}
                </div>
            </Section>
            <Section title="Easing" text="--ease-standard is cubic-bezier(0, 0, 0.2, 1): it starts fast and slows into place.">
                <svg viewBox="0 0 100 100" className="sc-curve" role="img" aria-label="Easing curve cubic-bezier(0, 0, 0.2, 1)">
                    <path d="M0 100 C0 100 20 0 100 0" fill="none" stroke="var(--accent-color)" strokeWidth="3" />
                    <path d="M0 100 L100 0" fill="none" stroke="var(--border-color)" strokeWidth="1" strokeDasharray="4 4" />
                </svg>
            </Section>
            <Section title="Reduce motion" text="Settings > Theme > Reduce motion adds the reduce-motion class to <html>; tokens.css then sets all three durations to 0ms, and framer-motion animations stop too.">
                <span />
            </Section>
            <Section title="States" text="Try hover, press, Tab for focus, and the disabled copies.">
                <div className="sc-sandbox flex-wrap gap-[var(--sc-s3)]">
                    <Button>Primary</Button><Button variant="outline">Outline</Button><Button disabled>Disabled</Button>
                    <Input className="w-40" aria-label="Field" defaultValue="Input" /><Input className="w-40" aria-label="Disabled field" disabled defaultValue="Disabled" />
                    <ToggleSwitch aria-label="Toggle" active={sync} onToggle={() => setSync(!sync)} /><ToggleSwitch aria-label="Disabled toggle" disabled active={false} />
                </div>
                <div className="sc-card overflow-x-auto">
                    <table className="sc-table">
                        <thead><tr><th>State</th><th>CSS rule</th><th>Tokens</th></tr></thead>
                        <tbody>{STATES.map(row => <tr key={row.state}><td>{row.state}</td><td className="font-mono">{row.rule}</td><td>{row.tokens}</td></tr>)}</tbody>
                    </table>
                </div>
            </Section>
        </div>
    );
}
