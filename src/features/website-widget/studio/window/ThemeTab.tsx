import {
    AppWindow,
    ArrowLeft,
    Menu,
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
            c.window.headerStyle = skinId === 'minimal' ? 'minimal' : skinId === 'glass' ? 'glass' : 'solid';
            c.window.elevation = skinId === 'minimal' ? 'flat' : 'elevated';
            c.window.rich.skin = skinId;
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
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Theme & brand color</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Choose a layout design, default mode, and one brand color — the entire widget updates automatically.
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
                                    className={`flex h-20 flex-col overflow-hidden p-1.5 ${
                                        skin.id === 'bold'
                                            ? 'gap-1 rounded-sm border-2 border-[var(--text-primary)] bg-[var(--bg-secondary)] p-0'
                                            : skin.id === 'glass'
                                                ? 'gap-1.5 rounded-xl border border-[var(--border-color)]'
                                                : skin.id === 'minimal'
                                                    ? 'gap-1.5 rounded-md border border-[var(--border-color)]/60 bg-[var(--bg-primary)]'
                                                    : 'gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0'
                                    }`}
                                    style={
                                        skin.id === 'glass'
                                            ? {
                                                background: `radial-gradient(circle at top left, color-mix(in srgb, ${rich.brandColor} 32%, transparent), transparent 65%), var(--bg-secondary)`,
                                            }
                                            : undefined
                                    }
                                >
                                    {skin.id === 'classic' && (
                                        <>
                                            <span className="flex h-7 items-center gap-1.5 rounded-b-lg px-2" style={{ background: rich.brandColor }}>
                                                <span className="h-2.5 w-2.5 rounded-full bg-white/90" />
                                                <span className="h-1.5 w-10 rounded-full bg-white/80" />
                                            </span>
                                            <span className="mx-2 -mt-2.5 h-3.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-sm" />
                                            <span className="mx-2 flex flex-1 flex-col justify-center gap-1">
                                                <span className="h-2.5 rounded-md bg-[var(--bg-tertiary)]" />
                                                <span className="h-2.5 rounded-md bg-[var(--bg-tertiary)]" />
                                            </span>
                                        </>
                                    )}
                                    {skin.id === 'minimal' && (
                                        <>
                                            <span className="flex items-center justify-between border-b border-[var(--border-color)] pb-1">
                                                <span className="h-2 w-2 rounded-full" style={{ background: rich.brandColor }} />
                                                <span className="h-0.5 w-2.5 rounded bg-[var(--text-muted)]" />
                                            </span>
                                            <span className="h-2 w-12 rounded bg-[var(--text-primary)]/80" />
                                            <span className="h-1.5 w-full border-b border-[var(--border-color)]/60" />
                                            <span className="h-1.5 w-full border-b border-[var(--border-color)]/60" />
                                            <span className="mt-auto h-3 w-12 rounded-full" style={{ background: rich.brandColor }} />
                                        </>
                                    )}
                                    {skin.id === 'glass' && (
                                        <>
                                            <span className="flex items-center justify-between rounded-full border border-white/15 bg-white/10 px-2 py-1 backdrop-blur">
                                                <span className="h-2 w-2 rounded-full" style={{ background: rich.brandColor }} />
                                                <span className="h-0.5 w-2.5 rounded bg-[var(--text-primary)]/60" />
                                            </span>
                                            <span className="h-6 rounded-xl border border-white/15 bg-white/10 backdrop-blur" />
                                            <span className="h-4 w-3/4 rounded-xl border border-white/15 bg-white/10 backdrop-blur" />
                                        </>
                                    )}
                                    {skin.id === 'bold' && (
                                        <>
                                            <span className="flex h-6 items-center gap-1.5 border-b-2 border-[var(--text-primary)] px-2" style={{ background: rich.brandColor }}>
                                                <span className="h-2.5 w-2.5 rounded-none bg-[var(--bg-primary)]" />
                                                <span className="h-1.5 w-11 bg-[var(--bg-primary)]" />
                                            </span>
                                            <span className="grid flex-1 grid-cols-2 gap-1 p-1.5">
                                                <span className="rounded-none border border-[var(--text-primary)] bg-[var(--bg-primary)]" />
                                                <span className="rounded-none border border-[var(--text-primary)] bg-[var(--bg-primary)]" />
                                            </span>
                                            <span className="mx-1.5 mb-1.5 h-2.5 border border-[var(--text-primary)] bg-[var(--text-primary)]" />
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
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Surface, typography & header</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Fine-tune borders, glow, font, and corner radius. Navigation stays cleanly inside the single header (Back + Menu).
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
                            <Menu style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">Header menu button</span>
                        </div>
                        <ToggleSwitch size="sm" active={rich.showHeaderMenu} disabled={!canEdit} aria-label="Toggle header menu button" onToggle={() => onPatch(c => { c.window.rich.showHeaderMenu = !c.window.rich.showHeaderMenu; return c; })} />
                    </div>
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <div className="flex items-center gap-sm">
                            <ArrowLeft style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">Back button in header</span>
                        </div>
                        <ToggleSwitch size="sm" active={rich.showHeaderBack} disabled={!canEdit} aria-label="Toggle header back button" onToggle={() => onPatch(c => { c.window.rich.showHeaderBack = !c.window.rich.showHeaderBack; return c; })} />
                    </div>
                </div>
                <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                    <div className="flex items-center gap-sm">
                        <Sparkles style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                        <span className="text-xs font-medium text-[var(--text-primary)]">Show “Powered by Cluaiz”</span>
                    </div>
                    <ToggleSwitch size="sm" active={rich.showPoweredBy} disabled={!canEdit} aria-label="Toggle Powered by Cluaiz" onToggle={() => onPatch(c => { c.window.rich.showPoweredBy = !c.window.rich.showPoweredBy; return c; })} />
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
