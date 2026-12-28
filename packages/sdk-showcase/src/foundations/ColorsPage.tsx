import { useState } from 'react';
import { THEME_ACCENTS, THEME_CHOICES, THEMES, ThemePreviewCard, type AppTheme } from '@cluaiz/ui/theme';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox, type SandboxSettings } from './sandbox';
import { Section, TokenName, useResolved } from './shared';

/**
 * The 8 colours of the App. Nothing else: hover, selected and disabled reuse these (see Rules below).
 * `uses` counts var(--name) in src/ and packages/{ui,sdk}/src on 2026-12-12 (grep -o, .ts/.tsx/.css).
 */
export const COLOR_VARS: { name: string; group: string; setBy: string; use: string; uses: number }[] = [
    { name: '--bg-primary', group: 'Surface', setBy: 'theme, background glow', use: 'page background, chat area, drawers', uses: 343 },
    { name: '--bg-secondary', group: 'Surface', setBy: 'theme, background glow', use: 'sidebar, title bar, cards, panels, chat input', uses: 438 },
    { name: '--bg-tertiary', group: 'Surface', setBy: 'theme, background glow', use: 'hovered and active rows, wells inside a card', uses: 365 },
    { name: '--text-primary', group: 'Text', setBy: 'theme', use: 'headings, body text, active items', uses: 895 },
    { name: '--text-secondary', group: 'Text', setBy: 'theme, borders and contrast', use: 'labels, descriptions, idle rows', uses: 504 },
    { name: '--text-muted', group: 'Text', setBy: 'theme, borders and contrast', use: 'hints, placeholders, times, disabled text', uses: 987 },
    { name: '--border-color', group: 'Border', setBy: 'theme, background glow, borders and contrast', use: 'every border and divider line', uses: 888 },
    { name: '--accent-color', group: 'Accent', setBy: 'the accent you pick (one per theme)', use: 'primary buttons, selected items, switches, focus ring', uses: 938 },
];

const NAMES = COLOR_VARS.map(item => item.name);

/** Relative brightness 0..1 of "#rrggbb" or "rgba(r, g, b, a)" (alpha ignored), for the white-to-black order. */
function brightness(value: string): number {
    const hex = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    const rgb = value.match(/rgba?\((\d+), (\d+), (\d+)/);
    const [r, g, b] = hex ? hex.slice(1).map(v => parseInt(v, 16)) : rgb ? rgb.slice(1).map(Number) : [0, 0, 0];
    return (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
}

/** The 8 colours as a ring, lightest at the top, going round to the darkest. */
function ColorRing({ values }: { values: Record<string, string> }) {
    const order = [...NAMES].sort((a, b) => brightness(values[b] ?? '') - brightness(values[a] ?? ''));
    const size = 220, r = 80, stroke = 34, c = 2 * Math.PI * r, gap = 3;
    const part = c / order.length;
    return (
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-[var(--space-lg)] @md:justify-start @md:gap-[var(--space-xl)]">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="h-auto max-w-full shrink-0" role="img" aria-label="The 8 colours from lightest to darkest">
                <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
                    {order.map((name, i) => (
                        <circle key={name} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`var(${name})`} strokeWidth={stroke}
                            strokeDasharray={`${part - gap} ${c - part + gap}`} strokeDashoffset={-i * part} />
                    ))}
                    <circle cx={size / 2} cy={size / 2} r={r + stroke / 2} fill="none" stroke="var(--border-color)" strokeWidth={1} />
                    <circle cx={size / 2} cy={size / 2} r={r - stroke / 2} fill="none" stroke="var(--border-color)" strokeWidth={1} />
                </g>
                <text x="50%" y="47%" textAnchor="middle" fill="var(--text-primary)" fontSize="28" fontWeight="600">8</text>
                <text x="50%" y="58%" textAnchor="middle" fill="var(--text-muted)" fontSize="11">colours</text>
            </svg>
            <ol className="m-0 flex min-w-0 list-none flex-col gap-[var(--space-xs)] p-0">
                {order.map((name, i) => (
                    <li key={name} className="flex min-w-0 flex-wrap items-center gap-[var(--space-sm)] text-[length:var(--text-sm)]">
                        <span className="w-4 shrink-0 text-right text-[var(--text-muted)]">{i + 1}</span>
                        <span className="h-4 w-4 shrink-0 rounded-[var(--radius-sm)] border border-[var(--border-color)]" style={{ background: `var(${name})` }} />
                        <code className="break-all font-mono text-[var(--text-primary)]">{name}</code>
                        <span className="font-mono text-[var(--text-muted)]">{values[name]}</span>
                    </li>
                ))}
                <li className="pt-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--text-muted)]">1 = lightest, 8 = darkest, for this theme.</li>
            </ol>
        </div>
    );
}

/** The resolved colours inside the sandbox: the ring, then one tile per colour with its variable and use. */
function ColorList() {
    const { ref, values } = useResolved(NAMES, 'color');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--space-xl)]">
            <ColorRing values={values} />
            {['Surface', 'Text', 'Border', 'Accent'].map(group => (
                <div key={group} className="flex flex-col gap-[var(--space-sm)]">
                    <span className="text-[length:var(--text-sm)] font-semibold text-[var(--text-secondary)]">{group}</span>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-[var(--space-md)]">
                        {COLOR_VARS.filter(item => item.group === group).map(item => (
                            <div key={item.name} className="flex items-start gap-[var(--space-md)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-md)]">
                                <span className="h-10 w-10 shrink-0 rounded-[var(--radius-md)] border border-[var(--border-color)]" style={{ background: `var(${item.name})` }} />
                                <span className="flex min-w-0 flex-col gap-[var(--space-xs)]">
                                    <TokenName name={item.name} />
                                    <span className="font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">{values[item.name]}</span>
                                    <span className="text-[length:var(--text-xs)] text-[var(--text-secondary)]">{item.use}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

/**
 * The main preview: the theme cards from Settings > Theme (the same ThemePreviewCard) and the 8 colours they
 * give. A click on a card picks that theme and its first dot; a dot or the last dot's picker sets background and brand.
 */
export function ColorsPreview({ settings, onChange }: { settings: SandboxSettings; onChange: (next: SandboxSettings) => void }) {
    return (
        <Sandbox settings={settings} className="flex flex-col gap-[var(--space-xl)]">
            <div className="grid grid-cols-1 gap-[var(--space-lg)] @sm:grid-cols-2 @xl:grid-cols-4">
                {THEME_CHOICES.map(id => (
                    <ThemePreviewCard key={id} id={id as AppTheme} active={settings.theme === id}
                        accent={settings.theme === id && settings.accent ? settings.accent : THEME_ACCENTS[id][0]}
                        background={settings.theme === id ? settings.background : undefined}
                        onClick={() => onChange({ theme: id, accent: THEME_ACCENTS[id][0], background: THEMES[id].properties['--bg-primary'] })}
                        onColours={({ bg, accent }) => onChange({ theme: id, accent, background: bg })} />
                ))}
            </div>
            <div className="h-px bg-[var(--border-color)]" />
            <ColorList />
        </Sandbox>
    );
}

/** Example: the three surfaces stacked the way the App stacks them. */
export function SurfacesExample(settings: SandboxSettings) {
    return (
        <Sandbox settings={settings}>
            <div className="flex flex-col gap-[var(--space-md)]">
                <Caption name="--bg-primary" note="page" />
                <div className="flex flex-col gap-[var(--space-md)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
                    <Caption name="--bg-secondary" note="card, panel, sidebar on the page" />
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] p-[var(--space-md)]">
                        <Caption name="--bg-tertiary" note="well or hovered row inside the card" />
                    </div>
                </div>
            </div>
        </Sandbox>
    );
}

/** Example: the three text colours on a card. */
export function TextExample(settings: SandboxSettings) {
    return (
        <Sandbox settings={settings}>
            <div className="flex flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
                <span className="text-[length:var(--text-lg)] font-semibold text-[var(--text-primary)]">Daily notes (--text-primary)</span>
                <span className="text-[length:var(--text-base)] text-[var(--text-secondary)]">Summaries of every chat from today (--text-secondary)</span>
                <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">Edited 2 minutes ago (--text-muted)</span>
            </div>
        </Sandbox>
    );
}

const ROWS = ['Chats', 'Projects', 'Library', 'Settings'];

/** Example: hover, selected and disabled with only the 8 colours: no opacity, no new colour. */
export function StatesExample(settings: SandboxSettings) {
    return <StatesDemo settings={settings} />;
}

function StatesDemo({ settings }: { settings: SandboxSettings }) {
    const [selected, setSelected] = useState('Projects');
    return (
        <Sandbox settings={settings}>
            <div className="flex flex-wrap items-start gap-[var(--space-xl)]">
                <div className="flex w-56 flex-col gap-[var(--space-xs)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-sm)]">
                    {ROWS.map(row => (
                        <Button key={row} variant="bare" onClick={() => setSelected(row)} aria-pressed={selected === row}
                            className={`flex items-center rounded-[var(--radius-md)] border px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] transition-colors duration-fast ${selected === row
                                ? 'border-[var(--accent-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                                : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]'}`}>
                            {row}
                        </Button>
                    ))}
                    <span className="cursor-not-allowed px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] text-[var(--text-muted)]">Archive (disabled)</span>
                </div>
                <ul className="m-0 flex max-w-xs list-none flex-col gap-[var(--space-sm)] p-0 text-[length:var(--text-sm)] text-[var(--text-secondary)]">
                    <li><b className="text-[var(--text-primary)]">Idle:</b> --text-secondary on the card colour.</li>
                    <li><b className="text-[var(--text-primary)]">Hover:</b> the next surface (--bg-secondary to --bg-tertiary) and --text-primary.</li>
                    <li><b className="text-[var(--text-primary)]">Selected:</b> hover look plus an --accent-color border.</li>
                    <li><b className="text-[var(--text-primary)]">Disabled:</b> --text-muted, no hover. No opacity anywhere.</li>
                </ul>
            </div>
        </Sandbox>
    );
}

/** Example: one piece of markup in a dark and a light theme, side by side. */
export function LightDarkExample() {
    const card = (
        <div className="flex flex-col gap-[var(--space-md)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
            <span className="text-[length:var(--text-base)] font-semibold text-[var(--text-primary)]">Same code</span>
            <span className="text-[length:var(--text-sm)] text-[var(--text-secondary)]">Only the variable values change.</span>
            <Button className="w-fit">Save</Button>
        </div>
    );
    return (
        <div className="grid w-full gap-[var(--space-lg)] sm:grid-cols-2">
            <Sandbox settings={{ theme: 'dark' }}>{card}</Sandbox>
            <Sandbox settings={{ theme: 'light' }}>{card}</Sandbox>
        </div>
    );
}

function Row({ hover }: { hover: 'surface' | 'fade' }) {
    return (
        <div className="flex w-56 flex-col gap-[var(--space-xs)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-sm)]">
            {['Chats', 'Projects', 'Library'].map(row => (
                <span key={row} className={`cursor-pointer rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] text-[var(--text-secondary)] transition-[background-color,color,opacity] duration-fast ${hover === 'surface' ? 'hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]' : 'hover:opacity-50'}`}>{row}</span>
            ))}
        </div>
    );
}

function Fill({ tint }: { tint: boolean }) {
    return tint
        ? <span className="rounded-[var(--radius-md)] px-[var(--space-lg)] py-[var(--space-sm)] text-[length:var(--text-sm)] font-medium text-[var(--accent-color)]" style={{ background: 'color-mix(in srgb, var(--accent-color) 20%, transparent)', boxShadow: '0 0 1rem var(--accent-color)' }}>Save</span>
        : <Button>Save</Button>;
}

function Off({ muted }: { muted: boolean }) {
    return (
        <div className="flex w-56 flex-col gap-[var(--space-xs)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-sm)]">
            <span className="px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] text-[var(--text-secondary)]">Export chat</span>
            <span className={`cursor-not-allowed px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-base)] ${muted ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)] opacity-50'}`}>Archive (off)</span>
        </div>
    );
}

/** Text under the examples: how dark and light work, then the colour rules as live pairs. */
export function ColorsNotes() {
    return (
        <div className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="How dark and light themes work">
                <ol className="sc-muted m-0 flex flex-col gap-[var(--sc-s2)] pl-[var(--sc-s6)]">
                    <li>Each theme in packages/ui/src/theme/themes.ts gives its own value for the 8 colours. A dark theme gives dark surfaces and light text; a light theme gives the reverse.</li>
                    <li>Each theme keeps its own accent. The dots on a theme card are the accents offered for it; the first one is its default.</li>
                    <li>Settings &gt; Theme adds three knobs: Background glow mixes a little accent into the surfaces and the border; Borders and contrast fades or strengthens the border and the secondary and muted text; the accent you pick replaces the theme's accent.</li>
                    <li>deriveThemeVars() turns the theme plus the knobs into the variables, and ThemeProvider sets them on the page. Components only write var(--name), so one change of theme changes every screen.</li>
                    <li>Match system theme switches to the light or dark theme you picked last when your computer changes mode.</li>
                </ol>
            </Section>
            <Feel>
                <Pair good={<Row hover="surface" />} bad={<Row hover="fade" />}
                    goodNote="Point at it: the row steps up to the next surface, the text gets stronger."
                    badNote="Point at it: the row fades. On a dark card it looks broken, not hovered." />
                <Pair good={<Fill tint={false} />} bad={<Fill tint />}
                    goodNote="The accent as it is: one colour, black or white text picked for it."
                    badNote="A see-through copy of the accent with a glow: a ninth colour nobody chose." />
                <Pair good={<Off muted />} bad={<Off muted={false} />}
                    goodNote="Disabled = --text-muted: clearly off, still readable."
                    badNote="Disabled = half opacity: the card shows through and the text blurs." />
            </Feel>
        </div>
    );
}
