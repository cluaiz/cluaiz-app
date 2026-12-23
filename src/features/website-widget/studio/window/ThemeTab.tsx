import { Palette, RotateCcw, Sparkles, Type } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { ColorField } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { contrastColor } from '@cluaiz/ui/theme';
import type { WidgetStudioConfig } from '../types';
import {
    FONT_OPTIONS,
    THEME_PRESETS,
    type WindowDensity,
    type WindowPalette,
    type WindowThemePresetId,
} from './windowTypes';

function luminance(hex: string): number {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return 0.5;
    const rgb = [0, 2, 4].map(i => {
        const v = parseInt(clean.slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fg: string, bg: string): number {
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function ThemeTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const rich = config.window.rich;
    const mode = rich.editPaletteMode;
    const pal = rich.palettes[mode];
    const t = rich.typography;
    const g = rich.geometry;

    const setPaletteKey = (key: keyof WindowPalette, value: string) => {
        onPatch(c => {
            const curPal = { ...c.window.rich.palettes[mode], [key]: value };
            if (key === 'accent') {
                curPal.userBg = value;
                curPal.userText = contrastColor(value);
                c.window.accentMode = 'custom';
                c.window.customAccent = value;
            }
            c.window.rich.themePreset = 'custom';
            c.window.rich.palettes = { ...c.window.rich.palettes, [mode]: curPal };
            return c;
        });
    };

    const applyPreset = (presetId: Exclude<WindowThemePresetId, 'custom'>) => {
        const preset = THEME_PRESETS.find(p => p.id === presetId);
        if (!preset) return;
        onPatch(c => {
            c.window.theme = preset.mode;
            c.window.accentMode = 'custom';
            c.window.customAccent = preset[preset.mode].accent;
            c.window.rich.themePreset = preset.id;
            c.window.rich.editPaletteMode = preset.mode;
            c.window.rich.palettes = { dark: { ...preset.dark }, light: { ...preset.light } };
            c.window.rich.geometry = { ...c.window.rich.geometry, ...(preset.geometry ?? {}) };
            return c;
        });
    };

    const ratio = contrastRatio(pal.text, pal.bg);
    const contrastOk = ratio >= 4.5;

    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Sparkles style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Theme presets</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Start with a balanced preset, then fine-tune any color, font, or radius below.
                            </p>
                        </div>
                    </div>
                    <Badge tone={contrastOk ? 'success' : 'warning'} size="sm">
                        Contrast {ratio.toFixed(1)}:1 {contrastOk ? 'AA' : 'Low'}
                    </Badge>
                </div>

                <div className="grid grid-cols-2 gap-sm md:grid-cols-3">
                    {THEME_PRESETS.map(preset => {
                        const p = preset[preset.mode];
                        const active = rich.themePreset === preset.id;
                        return (
                            <button
                                key={preset.id}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => applyPreset(preset.id)}
                                className={`flex flex-col gap-xs rounded-md border bg-[var(--bg-primary)] p-sm text-left ${
                                    active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)]'
                                }`}
                            >
                                <span
                                    className="flex h-11 flex-col justify-between overflow-hidden rounded-sm border"
                                    style={{ background: p.bg, borderColor: p.border }}
                                >
                                    <span className="h-3 w-full" style={{ background: p.headerBg }} />
                                    <span className="flex gap-1 p-1.5">
                                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.accent }} />
                                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.surface }} />
                                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.text }} />
                                    </span>
                                </span>
                                <span className="text-xs font-medium text-[var(--text-primary)]">{preset.label}</span>
                            </button>
                        );
                    })}
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Palette style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Colors & surface tokens</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Edit Light and Dark palettes separately. Brand accent stays synced with your Launcher bubble.
                            </p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => applyPreset('cluaiz-dark')}>
                        <RotateCcw style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                        Reset
                    </Button>
                </div>

                <Tabs
                    variant="segment"
                    size="md"
                    fullWidth
                    value={mode}
                    onChange={val => {
                        const nextMode = val as 'dark' | 'light';
                        onPatch(c => {
                            c.window.rich.editPaletteMode = nextMode;
                            c.window.theme = nextMode;
                            return c;
                        });
                    }}
                    items={[
                        { id: 'dark', label: 'Editing dark palette' },
                        { id: 'light', label: 'Editing light palette' },
                    ]}
                />

                <div className="grid gap-md md:grid-cols-2">
                    <ColorField label="Brand / Accent (Launcher sync)" value={pal.accent} disabled={!canEdit} onChange={hex => setPaletteKey('accent', hex)} />
                    <ColorField label="Window background" value={pal.bg} disabled={!canEdit} onChange={hex => setPaletteKey('bg', hex)} />
                    <ColorField label="Card / Surface" value={pal.surface} disabled={!canEdit} onChange={hex => setPaletteKey('surface', hex)} />
                    <ColorField label="Border" value={pal.border} disabled={!canEdit} onChange={hex => setPaletteKey('border', hex)} />
                    <ColorField label="Header background" value={pal.headerBg} disabled={!canEdit} onChange={hex => setPaletteKey('headerBg', hex)} />
                    <ColorField label="Header text" value={pal.headerText} disabled={!canEdit} onChange={hex => setPaletteKey('headerText', hex)} />
                    <ColorField label="Primary text" value={pal.text} disabled={!canEdit} onChange={hex => setPaletteKey('text', hex)} />
                    <ColorField label="Muted text" value={pal.muted} disabled={!canEdit} onChange={hex => setPaletteKey('muted', hex)} />
                    <ColorField label="User bubble background" value={pal.userBg} disabled={!canEdit} onChange={hex => setPaletteKey('userBg', hex)} />
                    <ColorField label="User bubble text" value={pal.userText} disabled={!canEdit} onChange={hex => setPaletteKey('userText', hex)} />
                    <ColorField label="Assistant bubble background" value={pal.botBg} disabled={!canEdit} onChange={hex => setPaletteKey('botBg', hex)} />
                    <ColorField label="Assistant bubble text" value={pal.botText} disabled={!canEdit} onChange={hex => setPaletteKey('botText', hex)} />
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Type style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Typography & geometry</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Match your website’s font family, scale, corners, borders, and spacing density.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Font family</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Font family"
                            value={t.fontFamily}
                            disabled={!canEdit}
                            options={FONT_OPTIONS.map(f => ({ value: f.value, label: f.label }))}
                            onChange={val => onPatch(c => { c.window.rich.typography.fontFamily = String(val); return c; })}
                        />
                    </div>

                    {t.fontFamily === 'custom' ? (
                        <Input
                            label="Google Font name"
                            labelPosition="stacked"
                            placeholder="e.g. Manrope, Outfit, Sora"
                            value={t.customGoogleFont}
                            disabled={!canEdit}
                            onChange={e => onPatch(c => { c.window.rich.typography.customGoogleFont = e.target.value; return c; })}
                        />
                    ) : (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Heading weight</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={String(t.headingWeight)}
                                onChange={val => onPatch(c => { c.window.rich.typography.headingWeight = Number(val) as 500 | 600 | 700; return c; })}
                                items={[
                                    { id: '500', label: 'Medium' },
                                    { id: '600', label: 'Semibold' },
                                    { id: '700', label: 'Bold' },
                                ]}
                            />
                        </div>
                    )}

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Base font size</span>
                        <ElasticSlider min={12} max={16} step={1} value={t.fontSizePx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Base font size" onChange={v => onPatch(c => { c.window.rich.typography.fontSizePx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Line height</span>
                        <ElasticSlider min={1.3} max={1.8} step={0.05} value={t.lineHeight} formatValue={v => v.toFixed(2)} disabled={!canEdit} ariaLabel="Line height" onChange={v => onPatch(c => { c.window.rich.typography.lineHeight = Number(v.toFixed(2)); return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Window corner radius</span>
                        <ElasticSlider min={0} max={28} step={2} value={g.windowRadiusPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Window corner radius" onChange={v => onPatch(c => { c.window.rich.geometry.windowRadiusPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Card corner radius</span>
                        <ElasticSlider min={0} max={24} step={2} value={g.cardRadiusPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Card corner radius" onChange={v => onPatch(c => { c.window.rich.geometry.cardRadiusPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Message bubble radius</span>
                        <ElasticSlider min={0} max={24} step={2} value={g.bubbleRadiusPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Message bubble radius" onChange={v => onPatch(c => { c.window.rich.geometry.bubbleRadiusPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Button & input radius</span>
                        <ElasticSlider min={0} max={20} step={2} value={g.controlRadiusPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Button and input radius" onChange={v => onPatch(c => { c.window.rich.geometry.controlRadiusPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Density</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={g.density}
                            onChange={val => onPatch(c => { c.window.rich.geometry.density = val as WindowDensity; return c; })}
                            items={[
                                { id: 'compact', label: 'Compact' },
                                { id: 'balanced', label: 'Balanced' },
                                { id: 'spacious', label: 'Spacious' },
                            ]}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Border width</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={String(g.borderWidthPx)}
                            onChange={val => onPatch(c => { c.window.rich.geometry.borderWidthPx = Number(val); return c; })}
                            items={[
                                { id: '0', label: 'None' },
                                { id: '1', label: '1px' },
                                { id: '2', label: '2px' },
                            ]}
                        />
                    </div>
                </div>

                <div className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md">
                    <span className="text-xs font-medium text-[var(--text-primary)]">Glass backdrop blur on header & floating surfaces</span>
                    <ToggleSwitch
                        size="sm"
                        active={g.glassBlur}
                        disabled={!canEdit}
                        aria-label="Toggle glass blur"
                        onToggle={() => onPatch(c => { c.window.rich.geometry.glassBlur = !c.window.rich.geometry.glassBlur; return c; })}
                    />
                </div>
            </Card>
        </div>
    );
}
