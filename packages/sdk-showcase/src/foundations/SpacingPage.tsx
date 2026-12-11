import { Button } from '../../../sdk/src/ui/button/Button';
import { Section, TokenRow, useResolved } from './shared';

const SPACE = Array.from({ length: 13 }, (_, i) => `--space-${i}`);
const CONTROL_H = [['--control-h-sm', 'sm'], ['--control-h-md', 'default'], ['--control-h-lg', 'lg']] as const;
const OTHER = ['--control-h-xs', '--control-px-sm', '--control-px-md', '--control-px-lg', '--control-gap', '--icon-xs', '--icon-sm', '--icon-md', '--icon-lg'];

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
            <Section title="Control heights" text="Button sm, default and lg are 2rem, 2.25rem and 2.5rem high: the same values as these tokens.">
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
