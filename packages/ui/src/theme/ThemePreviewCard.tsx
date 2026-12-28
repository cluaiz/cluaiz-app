import { useState, type CSSProperties } from 'react';
import { Check } from '../icon/animated/named';
import { Button } from '../button';
import { cn } from '../utils';
import { Tabs } from '../navigation';
import { ColorPicker } from '../picker/ColorPicker';
import { Dropdown } from '../select/Dropdown';
import { THEMES, THEME_VARIANTS, themePalette, type AppTheme, type ThemeVariant } from './themes';

const PARTS = [{ id: 'bg' as const, label: 'Background' }, { id: 'accent' as const, label: 'Brand' }];

/**
 * Moved from the App's Settings > Theme (src/features/settings/theme) so the showcase Colors page shows the
 * same card the App's theme picker uses.
 *
 * A theme family drawn as a small App window in the colours of its chosen variant (themePalette): sidebar with chat
 * rows, a reply, your message in the accent colour and the input bar. Clicking it applies the theme. Each dot in
 * the row under the picture is a variant: half its background, half its accent, and a click sets both (owner, 2026-12-14).
 * The last dot opens the picker for a background and a brand colour of your own: changing one keeps the other.
 * `background` may be left out; then it is the one themePalette gives for the accent. `onColours` always gets both.
 */
export function ThemePreviewCard({ id, accent, background, active, onClick, onColours }: {
    id: AppTheme; accent: string; background?: string; active: boolean; onClick: () => void; onColours: (colours: ThemeVariant) => void;
}) {
    const [part, setPart] = useState<keyof ThemeVariant>('bg');
    const t = themePalette(id, accent, background).properties;
    const chosen: ThemeVariant = { bg: t['--bg-primary'], accent: t['--accent-color'] };
    const line = (width: string, color: string, height = 4) => <div className="rounded-[var(--radius-full)]" style={{ width, height, background: color }} />;
    const variants = THEME_VARIANTS[id] ?? [];
    const isChosen = (variant: ThemeVariant) => variant.bg === chosen.bg && variant.accent === chosen.accent;
    const custom = !variants.some(isChosen);
    const halves = ({ bg, accent: color }: ThemeVariant) => `linear-gradient(135deg, ${bg} 50%, ${color} 50%)`;
    const ring = '0 0 0 2px var(--bg-primary), 0 0 0 3.5px var(--text-primary)';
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
            {/* This family's variants, under the picture (owner, 2026-12-14: inside the picture the row ran out of narrow
            cards). A click sets background and accent and selects the theme. */}
            <div className="flex items-center justify-between gap-1 px-0.5">
                {variants.map(variant => (
                    <span
                        key={variant.accent}
                        role="button"
                        tabIndex={0}
                        title={variant.accent}
                        aria-pressed={isChosen(variant)}
                        onClick={event => { event.stopPropagation(); onColours(variant); }}
                        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onColours(variant); } }}
                        className="w-4 h-4 max-sm:w-3.5 max-sm:h-3.5 shrink-0 rounded-[var(--radius-full)] cursor-pointer transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                        style={{ background: halves(variant), boxShadow: isChosen(variant) ? ring : 'inset 0 0 0 1px var(--border-color)' }}
                    />
                ))}
                {/* Any colour (owner, 2026-12-14): the last dot opens the SDK colour picker, for the background or the
                    brand colour. It shows the colour wheel, or both picked colours once they are no ready dot. A span, not a button,
                    because the card itself is a button; clicks inside the picker do not reach the card. */}
                <span aria-hidden="true" className="w-px h-3.5 max-sm:h-3 shrink-0 bg-[var(--border-color)]" />
                <span className="contents" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
                    <Dropdown
                        popupRole="dialog"
                        align="end"
                        aria-label={`${THEMES[id].name}: your own colours`}
                        trigger={
                            <span
                                role="button"
                                tabIndex={0}
                                title="Any colour"
                                aria-label={`${THEMES[id].name}: your own colours`}
                                data-custom={custom || undefined}
                                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); (event.currentTarget as HTMLElement).click(); } }}
                                className="ui-cp-wheel w-4 h-4 max-sm:w-3.5 max-sm:h-3.5 shrink-0 rounded-[var(--radius-full)] cursor-pointer transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                                style={{ ['--ui-cp-colour' as string]: halves(chosen), boxShadow: custom ? ring : undefined } as CSSProperties}
                            />
                        }
                    >
                        <div className="p-sm pb-0">
                            <Tabs variant="segment" size="sm" fullWidth aria-label="Colour to change" items={PARTS} value={part} onChange={setPart} />
                        </div>
                        {/* One picker per part, so the hue bar of one never moves the other */}
                        <ColorPicker key={part} value={chosen[part]} onChange={color => onColours({ ...chosen, [part]: color })} swatches={variants.map(variant => variant[part])} />
                    </Dropdown>
                </span>
            </div>
            <div className="flex items-center justify-between px-0.5">
                <span className={cn('text-sm font-semibold', active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]')}>{THEMES[id].name}</span>
                {active && <Check className="w-3.5 h-3.5 text-[var(--text-primary)]" />}
            </div>
        </Button>
    );
}
