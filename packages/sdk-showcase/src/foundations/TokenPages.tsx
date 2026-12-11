import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';

/** Token groups shown on the Foundations pages. Every name here is defined in packages/sdk/src/theme/tokens.css or set by a theme in themes.ts. */
export const COLOR_GROUPS: { title: string; tokens: string[] }[] = [
    { title: 'Backgrounds', tokens: ['--bg-primary', '--bg-secondary', '--bg-tertiary'] },
    { title: 'Text', tokens: ['--text-primary', '--text-secondary', '--text-muted'] },
    { title: 'Borders', tokens: ['--border-color'] },
    { title: 'Accent', tokens: ['--accent-color', '--accent-glow', '--focus-ring-color'] },
    { title: 'Status and window', tokens: ['--chat-error-color', '--window-close-bg', '--window-close-text'] },
];
export const FONT_TOKENS = ['--font-family', '--font-sans'];
export const TEXT_SIZES = ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl'];
export const TEXT_PX = ['--text-px-7', '--text-px-8', '--text-px-9', '--text-px-10', '--text-px-11', '--text-px-12', '--text-px-13', '--text-px-14', '--text-px-15', '--text-px-16', '--text-px-17'];
export const SPACE_TOKENS = Array.from({ length: 13 }, (_, i) => `--space-${i}`);
export const CONTROL_TOKENS = ['--control-h-xs', '--control-h-sm', '--control-h-md', '--control-h-lg', '--control-px-sm', '--control-px-md', '--control-px-lg', '--control-gap'];
export const ICON_TOKENS = ['--icon-xs', '--icon-sm', '--icon-md', '--icon-lg'];
export const RADIUS_TOKENS = ['--radius-badge', '--radius-btn', '--radius-card', '--radius-modal', '--radius-pill', '--radius-base'];
export const SHADOW_TOKENS = ['--shadow-none', '--shadow-sm', '--shadow-md', '--shadow-lg', '--shadow-inset', '--shadow-overlay', '--glow-effect'];

/** Live values of `names`, read with getComputedStyle under the page, and read again when the theme changes. */
function useTokenValues(names: string[]) {
    const ref = useRef<HTMLDivElement>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    useEffect(() => {
        const read = () => {
            if (!ref.current) return;
            const style = getComputedStyle(ref.current);
            setValues(Object.fromEntries(names.map(name => [name, style.getPropertyValue(name).trim()])));
        };
        read();
        // Themes set classes and inline variables on <html>, <body> or a host element; watch all of them.
        const observer = new MutationObserver(read);
        const options = { attributes: true, attributeFilter: ['class', 'style', 'data-theme'], subtree: true };
        observer.observe(document.documentElement, options);
        return () => observer.disconnect();
    }, [names.join(' ')]);
    return { ref, values };
}

function CopyName({ name, children }: { name: string; children: React.ReactNode }) {
    const [copied, setCopied] = useState(false);
    return (
        <Button variant="bare" title={`Copy var(${name})`} aria-label={`Copy var(${name})`}
            className="sc-token flex w-full cursor-pointer flex-col items-stretch gap-[var(--sc-s2)] text-left"
            onClick={() => void navigator.clipboard?.writeText(`var(${name})`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); })}>
            {children}
            <span className="sc-token-name">{copied ? 'Copied' : name}</span>
        </Button>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return <section className="sc-stack"><h2 className="sc-h2">{title}</h2>{children}</section>;
}

export function ColorsPage() {
    const { ref, values } = useTokenValues(COLOR_GROUPS.flatMap(group => group.tokens));
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <p className="sc-muted">Values are read live, so they change with the theme. Click a token to copy its <code>var()</code>.</p>
            {COLOR_GROUPS.map(group => (
                <Section key={group.title} title={group.title}>
                    <div className="sc-token-grid">
                        {group.tokens.map(name => (
                            <CopyName key={name} name={name}>
                                <span className="sc-swatch-lg" style={{ background: `var(${name})` }} />
                                <span className="sc-token-value">{values[name] || 'not set'}</span>
                            </CopyName>
                        ))}
                    </div>
                </Section>
            ))}
        </div>
    );
}

export function TypographyPage() {
    const { ref, values } = useTokenValues([...FONT_TOKENS, ...TEXT_SIZES, ...TEXT_PX]);
    const row = (name: string, style: React.CSSProperties, sample = 'The quick brown fox jumps over the lazy dog') => (
        <CopyName key={name} name={name}>
            <span className="sc-type-sample" style={style}>{sample}</span>
            <span className="sc-token-value">{values[name] || 'not set'}</span>
        </CopyName>
    );
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <p className="sc-muted">Text sizes follow the Text size setting through <code>--text-scale</code>. Font weights have no tokens; components use the plain CSS weights 400 to 700.</p>
            <Section title="Font families">{FONT_TOKENS.map(name => row(name, { fontFamily: `var(${name})` }))}</Section>
            <Section title="Size scale">{TEXT_SIZES.map(name => row(name, { fontSize: `var(${name})` }))}</Section>
            <Section title="Pixel sizes">{TEXT_PX.map(name => row(name, { fontSize: `var(${name})` }))}</Section>
        </div>
    );
}

function Bars({ tokens, values }: { tokens: string[]; values: Record<string, string> }) {
    return (
        <div className="flex flex-col gap-[var(--sc-s2)]">
            {tokens.map(name => (
                <CopyName key={name} name={name}>
                    <span className="flex items-center gap-[var(--sc-s3)]">
                        <span className="sc-bar" style={{ width: `var(${name})` }} />
                        <span className="sc-token-value">{values[name] || 'not set'}</span>
                    </span>
                </CopyName>
            ))}
        </div>
    );
}

export function SpacingPage() {
    const { ref, values } = useTokenValues([...SPACE_TOKENS, ...CONTROL_TOKENS, ...ICON_TOKENS]);
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <p className="sc-muted">Spacing steps are multiples of <code>--space-unit</code>. Compact mode shrinks every rem token at once.</p>
            <Section title="Spacing"><Bars tokens={SPACE_TOKENS} values={values} /></Section>
            <Section title="Control sizes"><Bars tokens={CONTROL_TOKENS} values={values} /></Section>
            <Section title="Icon sizes"><Bars tokens={ICON_TOKENS} values={values} /></Section>
        </div>
    );
}

export function RadiusPage() {
    const { ref, values } = useTokenValues([...RADIUS_TOKENS, ...SHADOW_TOKENS]);
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Radius">
                <div className="sc-token-grid">
                    {RADIUS_TOKENS.map(name => (
                        <CopyName key={name} name={name}>
                            <span className="sc-radius-box" style={{ borderRadius: `var(${name})` }} />
                            <span className="sc-token-value">{values[name] || 'not set'}</span>
                        </CopyName>
                    ))}
                </div>
            </Section>
            <Section title="Shadows">
                <div className="sc-token-grid">
                    {SHADOW_TOKENS.map(name => (
                        <CopyName key={name} name={name}>
                            <span className="sc-radius-box" style={{ boxShadow: `var(${name})` }} />
                            <span className="sc-token-value">{values[name] || 'not set'}</span>
                        </CopyName>
                    ))}
                </div>
            </Section>
        </div>
    );
}
