import {
    AppWindow,
    ArrowLeft,
    Monitor,
    Palette,
    PanelLeft,
    PanelRight,
    SlidersHorizontal,
    Smartphone,
    Sparkles,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { ColorField } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig, WindowDockSide, WindowElevation, WindowLayout } from '../types';
import {
    BRAND_SWATCHES,
    DESIGN_SKINS,
    FONT_OPTIONS,
    type WindowDensity,
    type WindowDesignSkin,
    type WindowHeaderStyle,
} from './windowTypes';

const borderLabel = (v: number) => (v === 0 ? 'None' : v < 50 ? 'Soft' : v === 50 ? 'Default' : v < 100 ? 'Strong' : 'High');

export function ThemeTab({
    config,
    canEdit,
    previewOpen,
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    previewOpen: boolean;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const w = config.window;
    const rich = w.rich;
    const isSidePanel = w.layout === 'sidepanel';
    const widthPx = Math.max(320, Math.min(520, w.widthPx || 380));
    const heightPx = Math.max(400, Math.min(720, w.heightPx || 540));
    const startOptions = rich.pages
        .filter(p => p.kind === 'home' || p.kind === 'chat')
        .filter(p => p.kind === 'chat' || p.enabled)
        .map(p => ({ value: p.kind === 'home' ? 'home' : 'chat', label: p.label || (p.kind === 'home' ? 'Home' : 'Chat') }));

    const showWindow = () => {
        onPreviewVisibleChange(true);
        onPreviewOpenChange(true);
    };

    const setBrandColor = (hex: string) => {
        onPatch(c => {
            c.window.accentMode = 'custom';
            c.window.customAccent = hex;
            c.window.rich.brandColor = hex;
            return c;
        });
    };

    const pickSkin = (skinId: WindowDesignSkin) => {
        const meta = DESIGN_SKINS.find(s => s.id === skinId);
        if (!meta) return;
        onPatch(c => {
            c.window.headerStyle = meta.defaults.headerStyle === 'flat' ? 'minimal' : meta.defaults.headerStyle === 'glass' ? 'glass' : 'solid';
            c.window.elevation = 'elevated';
            c.window.rich.skin = skinId;
            c.window.rich.headerStyle = meta.defaults.headerStyle;
            c.window.rich.borderStrength = meta.defaults.borderStrength;
            c.window.rich.radiusPx = meta.defaults.radiusPx;
            c.window.rich.density = meta.defaults.density;
            return c;
        });
        showWindow();
    };

    return (
        <div className="flex flex-col gap-lg">
            {/* 1. Theme design skin + Mode + ONE single Brand Color */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Palette style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Navigation layout & brand color</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Pick how visitors move between pages — each layout changes the real structure and behavior. One brand color styles everything.
                            </p>
                        </div>
                    </div>
                    <Badge tone="accent" size="sm">Synced with Launcher</Badge>
                </div>

                <div className="grid grid-cols-2 gap-sm md:grid-cols-4">
                    {DESIGN_SKINS.map(skin => {
                        const active = rich.skin === skin.id;
                        return (
                            <button
                                key={skin.id}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => pickSkin(skin.id)}
                                className={`flex flex-col gap-xs rounded-md border bg-[var(--bg-primary)] p-sm text-left ${
                                    active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)]'
                                }`}
                            >
                                <span
                                    className="relative flex h-20 flex-col overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)]"
                                >
                                    {skin.id === 'bottom-bar' && (
                                        <>
                                            <span className="h-4 w-full" style={{ background: rich.brandColor }} />
                                            <span className="flex flex-1 flex-col gap-1 p-1.5">
                                                <span className="h-2 w-3/4 rounded bg-[var(--bg-tertiary)]" />
                                                <span className="h-2 w-1/2 rounded bg-[var(--bg-tertiary)]" />
                                            </span>
                                            <span className="flex items-center justify-around border-t border-[var(--border-color)] bg-[var(--bg-primary)] px-1 py-1">
                                                <span className="h-1.5 w-3 rounded-full" style={{ background: rich.brandColor }} />
                                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]/50" />
                                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]/50" />
                                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]/50" />
                                            </span>
                                        </>
                                    )}
                                    {skin.id === 'side-drawer' && (
                                        <>
                                            <span className="flex h-4 items-center justify-end px-1.5" style={{ background: rich.brandColor }}>
                                                <span className="h-0.5 w-2.5 bg-white/90" />
                                            </span>
                                            <span className="relative flex flex-1">
                                                <span className="flex-1 bg-[var(--bg-primary)]/40 p-1.5">
                                                    <span className="block h-2 w-2/3 rounded bg-[var(--bg-tertiary)]/60" />
                                                </span>
                                                <span className="flex w-1/2 flex-col gap-1 border-l border-[var(--border-color)] bg-[var(--bg-primary)] p-1.5">
                                                    <span className="h-1.5 rounded-full" style={{ background: rich.brandColor }} />
                                                    <span className="h-1.5 rounded-full bg-[var(--bg-tertiary)]" />
                                                    <span className="h-1.5 rounded-full bg-[var(--bg-tertiary)]" />
                                                    <span className="h-1.5 rounded-full bg-[var(--bg-tertiary)]" />
                                                </span>
                                            </span>
                                        </>
                                    )}
                                    {skin.id === 'back-stack' && (
                                        <>
                                            <span className="flex h-5 items-center gap-1 border-b border-[var(--border-color)] bg-[var(--bg-primary)] px-1.5 text-[9px] text-[var(--text-primary)]">
                                                <span>←</span>
                                                <span className="h-1.5 w-8 rounded bg-[var(--bg-tertiary)]" />
                                            </span>
                                            <span className="flex flex-1 flex-col gap-1.5 p-2">
                                                <span className="h-4 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)]" />
                                                <span className="h-3 w-2/3 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)]" />
                                            </span>
                                        </>
                                    )}
                                    {skin.id === 'bottom-sheet' && (
                                        <>
                                            <span className="h-5 w-full opacity-55" style={{ background: rich.brandColor }} />
                                            <span className="mt-auto flex flex-col gap-1 rounded-t-xl border-t border-[var(--border-color)] bg-[var(--bg-primary)] p-1.5">
                                                <span className="mx-auto h-0.5 w-5 rounded-full bg-[var(--text-muted)]/60" />
                                                <span className="grid grid-cols-2 gap-1">
                                                    <span className="h-4 rounded" style={{ background: rich.brandColor }} />
                                                    <span className="h-4 rounded bg-[var(--bg-tertiary)]" />
                                                    <span className="h-4 rounded bg-[var(--bg-tertiary)]" />
                                                    <span className="h-4 rounded bg-[var(--bg-tertiary)]" />
                                                </span>
                                            </span>
                                        </>
                                    )}
                                </span>
                                <span className="text-xs font-semibold text-[var(--text-primary)]">{skin.label}</span>
                                <span className="text-2xs leading-snug text-[var(--text-muted)]">{skin.desc}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Default mode</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={rich.themeMode}
                            onChange={val => onPatch(c => {
                                const next = val as 'auto' | 'light' | 'dark';
                                c.window.rich.themeMode = next;
                                c.window.theme = next;
                                return c;
                            })}
                            items={[
                                { id: 'auto', label: 'Auto' },
                                { id: 'light', label: 'Light' },
                                { id: 'dark', label: 'Dark' },
                            ]}
                        />
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Brand color (entire widget)</span>
                        <ColorField
                            label="Brand color"
                            value={rich.brandColor}
                            swatches={BRAND_SWATCHES}
                            disabled={!canEdit}
                            onChange={setBrandColor}
                        />
                    </div>
                </div>
            </Card>

            {/* 2. Surface, borders, glow, fonts & chrome */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <SlidersHorizontal style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Surface & typography</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Customize header look, borders, glow, font, corner radius, and start page — works with any navigation layout.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Borders & contrast</span>
                        <ElasticSlider min={0} max={100} step={5} value={rich.borderStrength} formatValue={v => borderLabel(v)} disabled={!canEdit} ariaLabel="Borders and contrast" onChange={v => onPatch(c => { c.window.rich.borderStrength = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Background glow</span>
                        <ElasticSlider min={0} max={100} step={5} value={rich.bgGlowPct} formatValue={v => `${v}%`} disabled={!canEdit} ariaLabel="Background glow" onChange={v => onPatch(c => { c.window.rich.bgGlowPct = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Corner radius</span>
                        <ElasticSlider min={0} max={24} step={2} value={rich.radiusPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Corner radius" onChange={v => onPatch(c => { c.window.rich.radiusPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Density</span>
                        <Tabs variant="segment" size="md" fullWidth value={rich.density} onChange={val => onPatch(c => { c.window.rich.density = val as WindowDensity; return c; })} items={[{ id: 'compact', label: 'Compact' }, { id: 'balanced', label: 'Balanced' }, { id: 'spacious', label: 'Spacious' }]} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Font family</span>
                        <Dropdown trigger="button" size="md" select="single" aria-label="Font family" disabled={!canEdit} value={rich.typography.fontFamily} options={FONT_OPTIONS.map(f => ({ value: f.value, label: f.label }))} onChange={val => onPatch(c => { c.window.rich.typography.fontFamily = String(val); return c; })} />
                    </div>
                    {rich.typography.fontFamily === 'custom' ? (
                        <Input label="Google Font name" labelPosition="stacked" placeholder="e.g. Manrope, Sora, Outfit" value={rich.typography.customGoogleFont} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.typography.customGoogleFont = e.target.value; return c; })} />
                    ) : (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Text size</span>
                            <ElasticSlider min={12} max={16} step={1} value={rich.typography.fontSizePx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Text size" onChange={v => onPatch(c => { c.window.rich.typography.fontSizePx = v; return c; })} />
                        </div>
                    )}
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Header style</span>
                        <Tabs variant="segment" size="md" fullWidth value={rich.headerStyle} onChange={val => onPatch(c => { c.window.rich.headerStyle = val as WindowHeaderStyle; return c; })} items={[{ id: 'brand', label: 'Brand' }, { id: 'flat', label: 'Clean' }, { id: 'glass', label: 'Frosted' }]} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Start page</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Start page"
                            disabled={!canEdit}
                            value={w.startView === 'home' && startOptions.some(o => o.value === 'home') ? 'home' : 'chat'}
                            options={startOptions.length > 0 ? startOptions : [{ value: 'chat', label: 'Chat' }]}
                            onChange={val => onPatch(c => {
                                const next = val === 'home' ? 'home' : 'chat';
                                c.window.startView = next;
                                if (next === 'home') c.window.showHomePage = true;
                                return c;
                            })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Shadow & depth</span>
                        <Tabs variant="segment" size="md" fullWidth value={w.elevation || 'elevated'} onChange={val => onPatch(c => { c.window.elevation = val as WindowElevation; return c; })} items={[{ id: 'flat', label: 'Flat' }, { id: 'subtle', label: 'Subtle' }, { id: 'elevated', label: 'Elevated' }]} />
                    </div>
                </div>

                <div className="grid gap-md md:grid-cols-2">
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <div className="flex items-center gap-sm">
                            <ArrowLeft style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">Back button in header</span>
                        </div>
                        <ToggleSwitch size="sm" active={rich.showHeaderBack} disabled={!canEdit} aria-label="Toggle header back button" onToggle={() => onPatch(c => { c.window.rich.showHeaderBack = !c.window.rich.showHeaderBack; return c; })} />
                    </div>
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <div className="flex items-center gap-sm">
                            <Sparkles style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">Show “Powered by Cluaiz”</span>
                        </div>
                        <ToggleSwitch size="sm" active={rich.showPoweredBy} disabled={!canEdit} aria-label="Toggle Powered by Cluaiz" onToggle={() => onPatch(c => { c.window.rich.showPoweredBy = !c.window.rich.showPoweredBy; return c; })} />
                    </div>
                </div>
            </Card>

            {/* 3. Window placement & docking */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <AppWindow style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Window layout & docking</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Drag the live window to the left or right edge to dock full-height, or pull outward to float.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-xs">
                        <Badge tone="neutral" size="sm">{isSidePanel ? `Side panel · ${w.dockSide}` : `${widthPx}×${heightPx}`}</Badge>
                        <Button variant="outline" size="sm" onClick={() => (previewOpen ? onPreviewOpenChange(false) : showWindow())}>
                            {previewOpen ? 'Hide preview' : 'Open window'}
                        </Button>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Default layout</span>
                        <Tabs variant="segment" size="md" fullWidth value={w.layout} onChange={val => { onPatch(c => { c.window.layout = val as WindowLayout; return c; }); showWindow(); }} items={[{ id: 'floating', label: 'Floating popup' }, { id: 'sidepanel', label: 'Side panel' }]} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Dock side</span>
                        <Tabs variant="segment" size="md" fullWidth value={w.dockSide || 'right'} onChange={val => { onPatch(c => { c.window.dockSide = val as WindowDockSide; c.launcher.horizontal = val as WindowDockSide; return c; }); if (isSidePanel) showWindow(); }} items={[{ id: 'left', label: 'Left', icon: <PanelLeft style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> }, { id: 'right', label: 'Right', icon: <PanelRight style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> }]} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Window width</span>
                        <ElasticSlider min={320} max={520} step={10} value={widthPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Window width" onChange={v => onPatch(c => { c.window.widthPx = v; return c; })} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Preview viewport</span>
                        <Tabs variant="segment" size="md" fullWidth value={rich.previewViewport} onChange={val => onPatch(c => { const next = val as 'desktop' | 'mobile'; c.window.rich.previewViewport = next; if (next === 'mobile') c.window.widthPx = 340; return c; })} items={[{ id: 'desktop', label: 'Desktop', icon: <Monitor style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> }, { id: 'mobile', label: 'Mobile', icon: <Smartphone style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> }]} />
                    </div>
                </div>
            </Card>
        </div>
    );
}
