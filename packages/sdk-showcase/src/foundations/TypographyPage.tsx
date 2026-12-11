import { Section, TokenRow, useResolved } from './shared';

const SIZES = ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl'];
const BASE: Record<string, string> = {
    '--text-xs': '0.75rem x --text-scale', '--text-sm': '0.875rem x --text-scale', '--text-base': '1rem x --text-scale', '--text-lg': '1.125rem x --text-scale', '--text-xl': '1.25rem x --text-scale',
    '--text-2xl': '1.5rem x --text-scale', '--text-3xl': '1.875rem x --text-scale', '--text-4xl': '2.25rem, not scaled', '--text-5xl': '3rem x --text-scale', '--text-6xl': '3.75rem x --text-scale',
};

export function TypographyPage() {
    const { ref, values } = useResolved(SIZES, 'fontSize');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Font family" text="--font-family comes from the theme and is replaced by Settings > Theme > Font. Components use var(--font-family); --font-sans points at it with Inter as the fallback.">
                <div className="sc-trows">
                    <TokenRow name="--font-family" demo={<span className="sc-type-sample" style={{ fontFamily: 'var(--font-family)' }}>The quick brown fox</span>} note="Changed by: theme, then the Font setting." />
                    <TokenRow name="--font-sans" demo={<span className="sc-type-sample" style={{ fontFamily: 'var(--font-sans)' }}>The quick brown fox</span>} note="var(--font-family, Inter, sans-serif)" />
                </div>
            </Section>
            <Section title="Size scale" text="Each size is its rem value times --text-scale (Settings text size / 14). Compact mode makes every rem 93.75%.">
                <div className="sc-trows">
                    {SIZES.map(name => (
                        <TokenRow key={name} name={name} value={`${values[name] ?? '?'} now (${BASE[name]})`}
                            demo={<span className="sc-type-sample" style={{ fontSize: `var(${name})` }}>Aa Build with the SDK</span>} />
                    ))}
                </div>
            </Section>
        </div>
    );
}
