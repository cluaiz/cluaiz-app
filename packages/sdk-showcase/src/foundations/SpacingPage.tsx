import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';
import { IconButton } from '../../../sdk/src/ui/icon-button/IconButton';
import { Input } from '../../../sdk/src/ui/input/Input';
import { Select } from '../../../sdk/src/ui/select/Select';
import { SegmentedControl } from '../../../sdk/src/ui/segmented-control/SegmentedControl';
import { Tabs } from '../../../sdk/src/layout/tabs/Tabs';
import * as Lucide from '../../../sdk/src/icons/lucide';
import { Section, TokenRow, useResolved } from './shared';

const SPACE = Array.from({ length: 13 }, (_, i) => `--space-${i}`);
const CONTROL_H = [['--control-h-sm', 'sm'], ['--control-h-md', 'default'], ['--control-h-lg', 'lg']] as const;
const OTHER = ['--control-h-xs', '--control-px-sm', '--control-px-md', '--control-px-lg', '--control-gap', '--icon-xs', '--icon-sm', '--icon-md', '--icon-lg'];

/** One control with a dashed outline and its measured outer height (getBoundingClientRect). */
function Measured({ name, children }: { name: string; children: React.ReactNode }) {
    const ref = useRef<HTMLSpanElement>(null);
    const [h, setH] = useState('?');
    useEffect(() => {
        const el = ref.current?.firstElementChild as HTMLElement | null;
        if (!el) return;
        const read = () => setH(`${Math.round(el.getBoundingClientRect().height * 100) / 100}px`);
        read();
        const observer = new ResizeObserver(read);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return (
        <span className="flex flex-col items-start gap-[var(--sc-s1)]">
            <span ref={ref} className="inline-flex outline outline-1 outline-dashed outline-[var(--accent-color)]">{children}</span>
            <span className="sc-muted font-mono text-[length:var(--text-xs)]">{name}: {h}</span>
        </span>
    );
}

function Buttons() {
    return <div className="flex flex-wrap items-center gap-[var(--sc-s3)]">{CONTROL_H.map(([, size]) => <Button key={size} size={size}>Button {size}</Button>)}</div>;
}

export function SpacingPage() {
    const { ref, values } = useResolved([...SPACE, ...CONTROL_H.map(([name]) => name), ...OTHER], 'width');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Space scale" text="--space-N is N times --space-unit (0.25rem). Use it for padding, margin and gap.">
                <div className="sc-trows">
                    {SPACE.map(name => <TokenRow key={name} name={name} value={values[name]} demo={<span className="sc-bar" style={{ width: `var(${name})` }} />} />)}
                </div>
            </Section>
            <Section title="Control height rule: 40px total" text="Every default control is exactly --control-h (40px) tall in total, border-box: padding and border sit inside. The dashed outline is the measured outer box.">
                <div className="sc-sandbox flex-wrap items-start gap-[var(--sc-s4)]">
                    <Measured name="Button"><Button>Button</Button></Measured>
                    <Measured name="IconButton"><IconButton size="md" aria-label="Star"><Lucide.Star size={16} /></IconButton></Measured>
                    <Measured name="Input"><Input className="w-40" aria-label="Field" defaultValue="Input" /></Measured>
                    <Measured name="Select"><Select aria-label="Pick" defaultValue="a" options={[{ value: 'a', label: 'Select' }]} /></Measured>
                    <Measured name="SegmentedControl"><SegmentedControl aria-label="Mode" value="a" onChange={() => {}} options={[{ value: 'a', label: 'GGUF' }, { value: 'b', label: 'ONNX' }]} /></Measured>
                    <Measured name="Tabs (pills)"><Tabs items={['One', 'Two']} value="One" onChange={() => {}} /></Measured>
                </div>
            </Section>
            <Section title="Control heights" text="Default (md) is --control-h, 40px. sm (2rem) and xs stay for compact forms only.">
                <div className="sc-trows">
                    {CONTROL_H.map(([name, size]) => (
                        <TokenRow key={name} name={name} value={values[name]}
                            demo={<Button size={size}>Button {size}</Button>} />
                    ))}
                </div>
            </Section>
            <Section title="Compact mode" text="Compact sets the root font size to 93.75%, so every rem token (space, control sizes, text) shrinks by the same amount. Here the right side imitates it with zoom.">
                <div className="grid gap-[var(--sc-s4)] md:grid-cols-2">
                    <div className="sc-sandbox flex-col items-start"><span className="sc-muted">Normal (100%)</span><Buttons /></div>
                    <div className="sc-sandbox flex-col items-start" style={{ zoom: 0.9375 }}><span className="sc-muted">Compact (93.75%)</span><Buttons /></div>
                </div>
            </Section>
            <Section title="Other sizes">
                <div className="sc-trows">
                    {OTHER.map(name => <TokenRow key={name} name={name} value={values[name]} demo={<span className="sc-bar" style={{ width: `var(${name})` }} />} />)}
                </div>
            </Section>
        </div>
    );
}
