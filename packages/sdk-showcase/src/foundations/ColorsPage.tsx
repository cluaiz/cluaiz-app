import { Section, TokenRow, useResolved } from './shared';

interface ColorToken { name: string; changedBy: string; useFor: string }

/** Every colour token. changedBy names what sets it (themes.ts field or Settings knob, through deriveThemeVars). */
const GROUPS: { title: string; tokens: ColorToken[] }[] = [
    { title: 'Surfaces', tokens: [
        { name: '--bg-primary', changedBy: 'theme, accent, background glow (glow x 10%)', useFor: 'page background' },
        { name: '--bg-secondary', changedBy: 'theme, accent, background glow (glow x 10%)', useFor: 'cards, panels, sidebars' },
        { name: '--bg-tertiary', changedBy: 'theme, accent, background glow (glow x 10%)', useFor: 'hover and pressed surfaces, wells' },
    ] },
    { title: 'Text', tokens: [
        { name: '--text-primary', changedBy: 'theme', useFor: 'body text, headings' },
        { name: '--text-secondary', changedBy: 'theme, borders and contrast above 50', useFor: 'labels, secondary text' },
        { name: '--text-muted', changedBy: 'theme, borders and contrast above 50', useFor: 'hints, placeholders, meta text' },
    ] },
    { title: 'Border', tokens: [
        { name: '--border-color', changedBy: 'theme, accent, background glow (glow x 15%), borders and contrast', useFor: 'every border and divider' },
    ] },
    { title: 'Accent', tokens: [
        { name: '--accent-color', changedBy: 'accent (one for dark themes, one for light)', useFor: 'primary buttons, selection, links' },
        { name: '--accent-contrast', changedBy: 'accent: black or white by brightness', useFor: 'text on an accent background' },
        { name: '--accent-glow', changedBy: 'accent at 25% opacity', useFor: 'primary button hover glow' },
        { name: '--focus-ring-color', changedBy: 'accent (tokens.css: var(--accent-color))', useFor: 'keyboard focus outline' },
    ] },
    { title: 'Status', tokens: [
        { name: '--chat-error-color', changedBy: 'fixed in tokens.css', useFor: 'chat error mark, failed message border' },
        { name: '--window-close-bg', changedBy: 'fixed in tokens.css', useFor: 'window Close button hover' },
        { name: '--window-close-text', changedBy: 'fixed in tokens.css', useFor: 'window Close button hover text' },
    ] },
];

export function ColorsPage() {
    const { ref, values } = useResolved(GROUPS.flatMap(group => group.tokens.map(token => token.name)), 'color');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <p className="sc-muted">Values are what the browser resolves right now for the active theme and your settings. Click a name to copy its var().</p>
            {GROUPS.map(group => (
                <Section key={group.title} title={group.title}>
                    <div className="sc-trows">
                        {group.tokens.map(token => (
                            <TokenRow key={token.name} name={token.name}
                                demo={<span className="sc-swatch-lg" style={{ background: `var(${token.name})` }} />}
                                value={values[token.name]}
                                note={<>Changed by: {token.changedBy}. Use for: {token.useFor}.</>} />
                        ))}
                    </div>
                </Section>
            ))}
        </div>
    );
}
