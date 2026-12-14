import type { CSSProperties } from 'react';
import { Check } from '../icon/animated/named';
import { Button } from '../button';
import { cn } from '../utils';
import { ColorField } from '../picker/ColorPicker';
import { THEMES, THEME_VARIANTS, themePalette, type AppTheme } from './themes';

/**
 * Moved from the App's Settings > Theme (src/features/settings/theme) so the showcase Colors page shows the
 * same card the App's theme picker uses.
 *
 * A theme family drawn as a small App window in the colours of its chosen variant (themePalette): sidebar with chat
 * rows, a reply, your message in the accent colour and the input bar. Clicking it applies the theme. Each dot at
 * the top right is a variant: half its background, half its accent, and a click sets both (owner, 2026-12-14).
 */
export function ThemePreviewCard({ id, accent, active, onClick, onAccent }: {
    id: AppTheme; accent: string; active: boolean; onClick: () => void; onAccent: (color: string) => void;
}) {
    const t = themePalette(id, accent).properties;
    const line = (width: string, color: string, height = 4) => <div className="rounded-[var(--radius-full)]" style={{ width, height, background: color }} />;
    const variants = THEME_VARIANTS[id] ?? [];
    const presets = variants.map(variant => variant.accent);
    const custom = !presets.some(color => color.toLowerCase() === accent.toLowerCase());
    const ring = `0 0 0 2px ${t['--bg-secondary']}, 0 0 0 3.5px ${t['--text-primary']}`;
    // No press on the whole card (owner, 2026-12-14): the press belongs to the colour dot that is clicked.
    return (
        <Button variant="bare" type="button" onClick={onClick} aria-pressed={active} data-no-press="" className="group flex flex-col gap-2.5 text-left cursor-pointer">
            <div
                className={cn(
                    'relative w-full aspect-[16/10] rounded-[var(--radius-lg)] overflow-hidden transition-all',
                    active ? 'border-2' : 'border group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-lg)]'
                )}
                style={{ background: t['--bg-primary'], borderColor: active ? 'var(--accent-color)' : t['--border-color'] }}
            >
                {/* This family's variants, top right: a click sets background and accent and selects the theme */}
                <div className="absolute top-2 right-2 max-sm:top-1.5 max-sm:right-1.5 z-sticky flex items-center gap-1.5 max-sm:gap-1 rounded-[var(--radius-full)] px-1.5 py-1 max-sm:px-1 shadow-[var(--shadow-sm)]" style={{ background: t['--bg-secondary'], border: `1px solid ${t['--border-color']}` }}>
                    {variants.map(({ bg, accent: color }) => (
                        <span
                            key={color}
                            role="button"
                            tabIndex={0}
                            title={color}
                            onClick={event => { event.stopPropagation(); onAccent(color); }}
                            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onAccent(color); } }}
                            className="w-3.5 h-3.5 max-sm:w-3 max-sm:h-3 shrink-0 rounded-[var(--radius-full)] cursor-pointer transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                            style={{ background: `linear-gradient(135deg, ${bg} 50%, ${color} 50%)`, boxShadow: color.toLowerCase() === accent.toLowerCase() ? ring : `inset 0 0 0 1px ${t['--border-color']}` }}
                        />
                    ))}
                    {/* Any colour (owner, 2026-12-14): the last dot opens the SDK colour picker. It shows the colour
                        wheel, or the picked colour once a colour outside the dots is chosen. A span, not a button,
                        because the card itself is a button; clicks inside the picker do not reach the card. */}
                    <span aria-hidden="true" className="w-px h-3 max-sm:h-2.5 shrink-0" style={{ background: t['--border-color'] }} />
                    <span className="contents" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
                        <ColorField
                            value={accent}
                            onChange={onAccent}
                            swatches={presets}
                            aria-label={`${THEMES[id].name}: any accent colour`}
                            trigger={
                                <span
                                    role="button"
                                    tabIndex={0}
                                    title="Any colour"
                                    data-custom={custom || undefined}
                                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); (event.currentTarget as HTMLElement).click(); } }}
                                    className="ui-cp-wheel w-3.5 h-3.5 max-sm:w-3 max-sm:h-3 shrink-0 rounded-[var(--radius-full)] cursor-pointer transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                                    style={{ ['--ui-cp-colour' as string]: accent, boxShadow: custom ? ring : undefined } as CSSProperties}
                                />
                            }
                        />
                    </span>
                </div>
                <div className="absolute inset-y-0 left-0 w-[30%] p-sm flex flex-col gap-1.5" style={{ background: t['--bg-secondary'], borderRight: `1px solid ${t['--border-color']}` }}>
                    <div className="w-3 h-3 rounded-[var(--radius-full)] mb-xs" style={{ background: t['--text-muted'], opacity: 0.6 }} />
                    {line('80%', t['--text-muted'])}
                    <div className="rounded-sm px-xs py-xs" style={{ background: t['--bg-tertiary'] }}>{line('70%', t['--text-secondary'])}</div>
                    {line('60%', t['--text-muted'])}
                    {line('75%', t['--text-muted'])}
                </div>
                <div className="absolute inset-y-0 right-0 w-[70%] p-2.5 pt-xl flex flex-col gap-1.5">
                    <div className="self-end rounded-[var(--radius-md)] px-sm py-1.5 w-[55%]" style={{ background: accent }}>
                        {line('100%', 'rgba(127,127,127,0.55)', 3)}
                    </div>
                    <div className="flex flex-col gap-xs w-[80%]">
                        {line('100%', t['--text-muted'], 3)}
                        {line('85%', t['--text-muted'], 3)}
                        {line('60%', t['--text-muted'], 3)}
                    </div>
                    <div className="mt-auto rounded-[var(--radius-md)] h-4 flex items-center justify-end px-xs" style={{ background: t['--bg-secondary'], border: `1px solid ${t['--border-color']}` }}>
                        <div className="w-2 h-2 rounded-[var(--radius-full)]" style={{ background: accent }} />
                    </div>
                </div>
            </div>
            <div className="flex items-center justify-between px-0.5">
                <span className={cn('text-sm font-semibold', active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]')}>{THEMES[id].name}</span>
                {active && <Check className="w-3.5 h-3.5 text-[var(--text-primary)]" />}
            </div>
        </Button>
    );
}
