import { useEffect, useId, useRef, useState } from 'react';
import {
    AppWindow,
    ArrowLeft,
    ArrowUpDown,
    ArrowRight,
    Camera,
    Check,
    ImagePlus,
    LayoutGrid,
    Monitor,
    Palette,
    PanelLeft,
    PanelRight,
    SlidersHorizontal,
    Smartphone,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { ColorField } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { useWidgetRuntime } from '../widgetRuntimeContext';
import { useResolvedAssetUrl } from '../widgetAssets';
import type { WidgetStudioConfig, WindowDockSide, WindowElevation, WindowLayout } from '../types';
import {
    BRAND_SWATCHES,
    DARK_BG_PRESETS,
    DESIGN_SKINS,
    FONT_OPTIONS,
    LIGHT_BG_PRESETS,
    buildThemeSurfaceVars,
    computeCoverClipPath,
    getCoverApexRatio,
    getHomeHeroBlock,
    patchHomeHeroBlock,
    resolveBannerIndicatorPlacement,
    type BannerIndicatorPos,
    type BannerIndicatorStyle,
    type BannerTransitionEffect,
    type WindowDensity,
    type WindowDesignSkin,
    type WindowHeaderStyle,
    type WindowLogoAlign,
} from './windowTypes';
import { BannerIndicators, BannerSlideLayers } from './BannerSlides';

const indPosLabel = (pos: 'top-left' | 'bottom-left' | 'bottom-right') =>
    pos === 'top-left' ? 'Top left' : pos === 'bottom-right' ? 'Bottom right' : 'Bottom left';

const borderLabel = (v: number) => (v === 0 ? 'None' : v < 50 ? 'Soft' : v === 50 ? 'Default' : v < 100 ? 'Strong' : 'High');
const curveLabel = (v: number) => (v === 0 ? 'Flat' : v < 0 ? `Reverse ${Math.abs(v)}%` : `Round ${v}%`);

function readImageFiles(files: FileList | null, maxCount: number, cb: (urls: string[]) => void) {
    if (!files || files.length === 0) return;
    const picked = Array.from(files).slice(0, maxCount);
    Promise.all(
        picked.map(
            file =>
                new Promise<string>(resolve => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
                    reader.onerror = () => resolve('');
                    reader.readAsDataURL(file);
                }),
        ),
    ).then(urls => {
        const valid = urls.filter(Boolean);
        if (valid.length > 0) cb(valid);
    });
}

function BannerThumb({ url, idx }: { url: string; idx: number }) {
    const src = useResolvedAssetUrl(url);
    if (!src) return null;
    return <img src={src} alt={`Banner ${idx + 1}`} className="h-full w-full object-cover" />;
}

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
    const runtime = useWidgetRuntime();
    const resolvedLogoUrl = useResolvedAssetUrl(config.window.rich.about.logoUrl);
    const logoInputRef = useRef<HTMLInputElement>(null);
    const bannerInputRef = useRef<HTMLInputElement>(null);
    const [mockBannerState, setMockBannerState] = useState({ idx: 0, prev: -1 });
    const mockClipId = `cw-mk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const banners = rich.home.banners ?? [];
    const safeMockIdx = banners.length > 0 ? mockBannerState.idx % banners.length : 0;
    const curveVal = rich.coverCurvePct ?? -40;
    const mockCurvePath = computeCoverClipPath(curveVal);
    const mockApexRatio = getCoverApexRatio(curveVal);
    const logoAlign: WindowLogoAlign = rich.logoAlign || 'center';
    const resolvedIndPos = resolveBannerIndicatorPlacement(rich.home.bannerIndicatorPos || 'auto', curveVal, logoAlign);
    const intervalSec = Math.max(2, Math.min(15, rich.home.bannerIntervalSec || 6));
    const heroBlock = getHomeHeroBlock(rich);
    const heroTitle = heroBlock.title ?? 'Hi there';
    const heroSubtitle = heroBlock.subtitle ?? 'Ask us anything or browse quick help below.';
    const heroCta = heroBlock.ctaLabel ?? 'Start chat';

    useEffect(() => {
        if (!rich.home.bannerAutoSlide || banners.length < 2) return;
        const t = window.setInterval(
            () => setMockBannerState(s => ({ prev: s.idx % banners.length, idx: (s.idx + 1) % banners.length })),
            intervalSec * 1000,
        );
        return () => window.clearInterval(t);
    }, [rich.home.bannerAutoSlide, banners.length, intervalSec]);
    const mockAvPosStyle =
        logoAlign === 'left'
            ? { left: '1.5rem', right: 'auto', transform: 'translate(0, -50%)' }
            : logoAlign === 'right'
                ? { left: 'auto', right: '1.5rem', transform: 'translate(0, -50%)' }
                : { left: '50%', right: 'auto', transform: 'translate(-50%, -50%)' };
    const mockCaptionJustify = logoAlign === 'left' ? 'justify-start' : logoAlign === 'right' ? 'justify-end' : 'justify-center';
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

    const setModeBg = (mode: 'dark' | 'light', bgHex: string) => {
        onPatch(c => {
            c.window.theme = mode;
            c.window.rich.themeMode = mode;
            if (mode === 'dark') c.window.rich.darkBgColor = bgHex;
            else c.window.rich.lightBgColor = bgHex;
            return c;
        });
        showWindow();
    };

    const pickMode = (mode: 'dark' | 'light') => {
        onPatch(c => {
            c.window.theme = mode;
            c.window.rich.themeMode = mode;
            return c;
        });
        showWindow();
    };

    const renderLayoutThumb = (layoutId: WindowDesignSkin, accentHex: string, vars?: Record<string, string>) => (
        <span
            className="relative flex h-20 flex-col overflow-hidden rounded-lg border"
            style={{
                background: vars?.['--bg-secondary'] ?? 'var(--bg-secondary)',
                borderColor: vars?.['--border-color'] ?? 'var(--border-color)',
                color: vars?.['--text-primary'] ?? 'var(--text-primary)',
            }}
        >
            {layoutId === 'bottom-bar' && (
                <>
                    <span className="h-4 w-full" style={{ background: accentHex }} />
                    <span className="flex flex-1 flex-col gap-1 p-1.5">
                        <span className="h-2 w-3/4 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                        <span className="h-2 w-1/2 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                    </span>
                    <span className="flex items-center justify-around border-t px-1 py-1" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }}>
                        <span className="h-1.5 w-3 rounded-full" style={{ background: accentHex }} />
                        <span className="h-1.5 w-1.5 rounded-full opacity-40" style={{ background: 'currentColor' }} />
                        <span className="h-1.5 w-1.5 rounded-full opacity-40" style={{ background: 'currentColor' }} />
                        <span className="h-1.5 w-1.5 rounded-full opacity-40" style={{ background: 'currentColor' }} />
                    </span>
                </>
            )}
            {layoutId === 'side-drawer' && (
                <>
                    <span className="flex h-4 items-center justify-end px-1.5" style={{ background: accentHex }}>
                        <span className="h-0.5 w-2.5 bg-white/90" />
                    </span>
                    <span className="relative flex flex-1">
                        <span className="flex-1 p-1.5" style={{ background: 'rgba(0,0,0,0.18)' }}>
                            <span className="block h-2 w-2/3 rounded opacity-40" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                        </span>
                        <span className="flex w-1/2 flex-col gap-1 border-l p-1.5" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }}>
                            <span className="h-1.5 rounded-full" style={{ background: accentHex }} />
                            <span className="h-1.5 rounded-full" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                            <span className="h-1.5 rounded-full" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                        </span>
                    </span>
                </>
            )}
            {layoutId === 'back-stack' && (
                <>
                    <span className="flex h-5 items-center gap-1 border-b px-1.5 text-[9px]" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }}>
                        <span>←</span>
                        <span className="h-1.5 w-8 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                    </span>
                    <span className="flex flex-1 flex-col gap-1.5 p-2">
                        <span className="h-4 rounded-md border" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }} />
                        <span className="h-3 w-2/3 rounded-md border" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }} />
                    </span>
                </>
            )}
            {layoutId === 'bottom-sheet' && (
                <>
                    <span className="h-5 w-full opacity-55" style={{ background: accentHex }} />
                    <span className="mt-auto flex flex-col gap-1 rounded-t-xl border-t p-1.5" style={{ background: vars?.['--bg-primary'] ?? 'var(--bg-primary)', borderColor: vars?.['--border-color'] ?? 'var(--border-color)' }}>
                        <span className="mx-auto h-0.5 w-5 rounded-full opacity-40" style={{ background: 'currentColor' }} />
                        <span className="grid grid-cols-2 gap-1">
                            <span className="h-4 rounded" style={{ background: accentHex }} />
                            <span className="h-4 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                            <span className="h-4 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                            <span className="h-4 rounded" style={{ background: vars?.['--bg-tertiary'] ?? 'var(--bg-tertiary)' }} />
                        </span>
                    </span>
                </>
            )}
        </span>
    );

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

    const accentHex = /^#[0-9a-f]{6}$/i.test(rich.brandColor) ? rich.brandColor : '#7c6ff7';
    const darkCustom = !DARK_BG_PRESETS.some(p => p.bg.toLowerCase() === rich.darkBgColor.toLowerCase());
    const lightCustom = !LIGHT_BG_PRESETS.some(p => p.bg.toLowerCase() === rich.lightBgColor.toLowerCase());
    const brandCustom = !BRAND_SWATCHES.some(c => c.toLowerCase() === accentHex.toLowerCase());

    return (
        <div className="flex flex-col gap-lg">
            {/* 1. Layout Card (clean, separate from Theme colors) */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <LayoutGrid style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Layout</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Choose how visitors move between pages inside the chat window.
                        </p>
                    </div>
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
                                {renderLayoutThumb(skin.id, accentHex)}
                                <span className="text-xs font-semibold text-[var(--text-primary)]">{skin.label}</span>
                                <span className="text-2xs leading-snug text-[var(--text-muted)]">{skin.desc}</span>
                            </button>
                        );
                    })}
                </div>
            </Card>

            {/* 2. Theme Card (exact App Settings > Theme pattern: Dark + Light previews with bg dots + wheel + Brand color) */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start justify-between gap-md">
                    <div className="flex min-w-0 items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Palette style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Theme & colors</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Visitors automatically get Dark or Light to match their screen. Pick each background shade and one brand color.
                            </p>
                        </div>
                    </div>
                    <span className="shrink-0"><Badge tone="accent" size="sm">Auto Dark/Light</Badge></span>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    {(['dark', 'light'] as const).map(mode => {
                        const active = rich.themeMode === mode;
                        const bgVal = mode === 'dark' ? rich.darkBgColor : rich.lightBgColor;
                        const presets = mode === 'dark' ? DARK_BG_PRESETS : LIGHT_BG_PRESETS;
                        const isCustomBg = mode === 'dark' ? darkCustom : lightCustom;
                        const vars = buildThemeSurfaceVars(mode, bgVal, accentHex, rich.bgGlowPct, rich.borderStrength);
                        const ring = '0 0 0 2px var(--bg-primary), 0 0 0 3.5px var(--text-primary)';
                        return (
                            <div
                                key={mode}
                                className={`flex flex-col gap-sm rounded-lg border bg-[var(--bg-primary)] p-sm ${
                                    active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)]'
                                }`}
                            >
                                <button type="button" disabled={!canEdit} onClick={() => pickMode(mode)} className="text-left">
                                    {renderLayoutThumb(rich.skin, accentHex, vars)}
                                </button>
                                <div className="flex items-center gap-1.5 px-0.5">
                                    {presets.map(p => {
                                        const sel = p.bg.toLowerCase() === bgVal.toLowerCase();
                                        return (
                                            <button
                                                key={p.bg}
                                                type="button"
                                                disabled={!canEdit}
                                                title={`${p.label} (${p.bg})`}
                                                aria-label={`${mode} background ${p.label}`}
                                                onClick={() => setModeBg(mode, p.bg)}
                                                className="h-4 w-4 shrink-0 rounded-full cursor-pointer"
                                                style={{
                                                    background: `linear-gradient(135deg, ${p.bg} 55%, ${accentHex} 55%)`,
                                                    boxShadow: sel ? ring : 'inset 0 0 0 1px var(--border-color)',
                                                }}
                                            />
                                        );
                                    })}
                                    <span className="h-3.5 w-px bg-[var(--border-color)]" aria-hidden="true" />
                                    <ColorField
                                        value={bgVal}
                                        disabled={!canEdit}
                                        swatches={presets.map(p => p.bg)}
                                        aria-label={`${mode} custom background color`}
                                        onChange={hex => setModeBg(mode, hex)}
                                        trigger={
                                            <span
                                                role="button"
                                                tabIndex={0}
                                                title={`Custom ${mode} background`}
                                                data-custom={isCustomBg || undefined}
                                                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
                                                className="ui-cp-wheel h-4 w-4 shrink-0 rounded-full cursor-pointer"
                                                style={{ ['--ui-cp-colour' as string]: bgVal, boxShadow: isCustomBg ? ring : undefined } as React.CSSProperties}
                                            />
                                        }
                                    />
                                </div>
                                <div className="flex items-center justify-between px-0.5">
                                    <button type="button" onClick={() => pickMode(mode)} className="flex items-baseline gap-sm text-left">
                                        <span className="text-sm font-semibold text-[var(--text-primary)]">{mode === 'dark' ? 'Dark' : 'Light'}</span>
                                        <span className="font-mono text-2xs text-[var(--text-muted)]">{bgVal.toUpperCase()}</span>
                                    </button>
                                    {active && <Check size={14} className="text-[var(--accent-color)]" aria-hidden="true" />}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-md border-t border-[var(--border-color)] pt-md">
                    <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">Brand color</div>
                        <div className="text-xs text-[var(--text-muted)]">Applied to buttons, cover gradient, and active states in both Dark and Light.</div>
                    </div>
                    <div className="flex items-center gap-sm">
                        <div className="flex items-center gap-1.5">
                            {BRAND_SWATCHES.map(hex => {
                                const sel = hex.toLowerCase() === accentHex.toLowerCase();
                                const ring = '0 0 0 2px var(--bg-primary), 0 0 0 3.5px var(--text-primary)';
                                return (
                                    <button
                                        key={hex}
                                        type="button"
                                        disabled={!canEdit}
                                        title={hex}
                                        aria-label={`Brand color ${hex}`}
                                        onClick={() => setBrandColor(hex)}
                                        className="h-4 w-4 shrink-0 rounded-full cursor-pointer"
                                        style={{ background: hex, boxShadow: sel ? ring : 'inset 0 0 0 1px var(--border-color)' }}
                                    />
                                );
                            })}
                            <span className="h-3.5 w-px bg-[var(--border-color)]" aria-hidden="true" />
                            <ColorField
                                value={accentHex}
                                disabled={!canEdit}
                                swatches={BRAND_SWATCHES}
                                aria-label="Custom brand color"
                                onChange={setBrandColor}
                                trigger={
                                    <span
                                        role="button"
                                        tabIndex={0}
                                        title="Custom brand color"
                                        data-custom={brandCustom || undefined}
                                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
                                        className="ui-cp-wheel h-4 w-4 shrink-0 rounded-full cursor-pointer"
                                        style={{ ['--ui-cp-colour' as string]: accentHex, boxShadow: brandCustom ? '0 0 0 2px var(--bg-primary), 0 0 0 3.5px var(--text-primary)' : undefined } as React.CSSProperties}
                                    />
                                }
                            />
                        </div>
                        <span className="rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] px-sm py-xs font-mono text-2xs text-[var(--text-secondary)]">
                            {accentHex.toUpperCase()}
                        </span>
                    </div>
                </div>
            </Card>

            {/* 2.5 Interactive WYSIWYG Cover banner & logo mockup card (zero URL clutter!) */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <ImagePlus style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Cover banner & logo</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Click directly on the banner or avatar below to upload images, then tune the curve and style right underneath.
                        </p>
                    </div>
                </div>

                <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (runtime?.saveAssetFile) {
                            void runtime.saveAssetFile('logo', file)
                                .then(relPath => onPatch(c => { c.window.rich.about.logoUrl = relPath; return c; }))
                                .catch(() => {});
                        } else {
                            const list = new DataTransfer();
                            list.items.add(file);
                            readImageFiles(list.files, 1, urls => onPatch(c => { c.window.rich.about.logoUrl = urls[0]; return c; }));
                        }
                    }}
                />
                <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={e => {
                        const files = Array.from(e.target.files ?? []).slice(0, 6);
                        e.target.value = '';
                        if (files.length === 0) return;
                        if (runtime?.saveAssetFile) {
                            void Promise.all(files.map(f => runtime.saveAssetFile('banner', f)))
                                .then(paths => onPatch(c => {
                                    const next = [...(c.window.rich.home.banners ?? []), ...paths].slice(0, 6);
                                    c.window.rich.home.banners = next;
                                    setMockBannerState(s => ({ prev: s.idx, idx: next.length - 1 }));
                                    return c;
                                }))
                                .catch(() => {});
                        } else {
                            const list = new DataTransfer();
                            files.forEach(f => list.items.add(f));
                            readImageFiles(list.files, 6, urls => {
                                onPatch(c => {
                                    const next = [...(c.window.rich.home.banners ?? []), ...urls].slice(0, 6);
                                    c.window.rich.home.banners = next;
                                    setMockBannerState(s => ({ prev: s.idx, idx: next.length - 1 }));
                                    return c;
                                });
                            });
                        }
                    }}
                />

                <div
                    className="relative overflow-hidden rounded-xl border border-[var(--border-color)] pb-md"
                    style={buildThemeSurfaceVars(rich.themeMode, rich.themeMode === 'dark' ? rich.darkBgColor : rich.lightBgColor, accentHex, rich.bgGlowPct, rich.borderStrength) as React.CSSProperties}
                >
                    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
                        <defs>
                            <clipPath id={mockClipId} clipPathUnits="objectBoundingBox">
                                <path d={mockCurvePath} />
                            </clipPath>
                        </defs>
                    </svg>

                    <div className="relative h-[9.5rem] w-full">
                        <div
                            role="button"
                            tabIndex={0}
                            aria-label="Upload cover banner"
                            onClick={() => canEdit && bannerInputRef.current?.click()}
                            onKeyDown={e => { if (canEdit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); bannerInputRef.current?.click(); } }}
                            className="group relative flex h-full w-full cursor-pointer items-start justify-center overflow-hidden pt-3.5"
                            style={{
                                clipPath: `url(#${mockClipId})`,
                                WebkitClipPath: `url(#${mockClipId})`,
                                background: banners.length > 0
                                    ? undefined
                                    : (rich.headerStyle || 'brand') === 'flat'
                                        ? 'var(--bg-secondary)'
                                        : rich.headerStyle === 'glass'
                                            ? 'linear-gradient(135deg, color-mix(in srgb, var(--accent-color) 42%, transparent), color-mix(in srgb, var(--bg-secondary) 55%, transparent))'
                                            : 'linear-gradient(135deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 62%, #6d28d9))',
                            }}
                        >
                            {banners.length > 0 && (
                                <BannerSlideLayers
                                    banners={banners}
                                    activeIdx={safeMockIdx}
                                    prevIdx={mockBannerState.prev}
                                    effect={rich.home.bannerEffect || 'fade'}
                                    transitionMs={rich.home.bannerTransitionMs || 1200}
                                />
                            )}
                            {banners.length === 0 && (
                                <span className="inline-flex items-center gap-xs rounded-full border border-white/25 bg-black/50 px-md py-1.5 text-xs font-semibold text-white backdrop-blur-md transition group-hover:bg-black/70">
                                    <ImagePlus size={14} aria-hidden="true" />
                                    <span>Click to upload banner · 760 × 280 px</span>
                                </span>
                            )}
                        </div>

                        <BannerIndicators
                            count={banners.length}
                            activeIdx={safeMockIdx}
                            indicatorPos={rich.home.bannerIndicatorPos || 'auto'}
                            indicatorStyle={rich.home.bannerIndicatorStyle || 'dots'}
                            coverCurvePct={curveVal}
                            logoAlign={logoAlign}
                            onSelect={next => setMockBannerState(s => ({ prev: s.idx, idx: next }))}
                        />

                        {banners.length >= 1 && banners.length < 6 && canEdit && (
                            <button
                                type="button"
                                title="Add banner image (760 × 280 px)"
                                aria-label="Add another banner"
                                onClick={e => { e.stopPropagation(); bannerInputRef.current?.click(); }}
                                className="absolute right-2.5 top-2.5 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:scale-105 hover:bg-black/80"
                            >
                                <ImagePlus size={15} aria-hidden="true" />
                            </button>
                        )}

                        <div
                            className="absolute z-10 flex justify-center transition-[top,left,right,transform] duration-150"
                            style={{
                                top: `${Math.round(mockApexRatio * 1000) / 10}%`,
                                ...mockAvPosStyle,
                            }}
                        >
                            <button
                                type="button"
                                disabled={!canEdit}
                                aria-label="Upload avatar logo"
                                onClick={() => logoInputRef.current?.click()}
                                className="group relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-full border-4 border-[var(--bg-primary)] bg-[var(--bg-secondary)] text-3xl font-extrabold text-[var(--accent-color)] shadow-lg"
                            >
                                {resolvedLogoUrl ? (
                                    <img src={resolvedLogoUrl} alt="Widget logo" className="h-full w-full rounded-full object-cover" />
                                ) : (
                                    <span>{(config.identity.name || 'S').slice(0, 1).toUpperCase()}</span>
                                )}
                                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                                    <Camera size={16} aria-hidden="true" />
                                </span>
                                <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-primary)] bg-emerald-500" />
                            </button>
                        </div>
                    </div>

                    {logoAlign !== 'center' && (
                        <div className={`flex min-h-[2.1rem] items-center px-6 pt-1.5 ${logoAlign === 'right' ? 'justify-start' : 'justify-end'}`}>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-color)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-contrast)]">
                                <span>{heroCta.trim() || 'Start chat'}</span>
                                <ArrowRight size={13} aria-hidden="true" />
                            </span>
                        </div>
                    )}

                    <div className={`flex flex-col gap-0.5 px-6 ${logoAlign === 'center' ? 'pt-11 text-center' : logoAlign === 'right' ? 'pt-2 text-right' : 'pt-2 text-left'}`}>
                        <strong className="text-base font-bold text-[var(--text-primary)]">{heroTitle || config.identity.name || 'Hi there'}</strong>
                        <p className="text-xs text-[var(--text-secondary)]">{heroSubtitle || config.identity.subtitle || 'Ask us anything or browse quick help below.'}</p>
                    </div>

                    <div className={`flex flex-wrap items-center gap-sm px-6 pt-2 text-2xs text-[var(--text-muted)] ${mockCaptionJustify}`}>
                        <span>Logo: 256 × 256 px (1:1) · Banner: 760 × 280 px (2.7:1)</span>
                        {rich.about.logoUrl && (
                            <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() => onPatch(c => { c.window.rich.about.logoUrl = ''; return c; })}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] px-2 py-0.5 text-2xs text-[var(--text-secondary)]"
                            >
                                <Trash2 size={11} aria-hidden="true" />
                                <span>Remove logo</span>
                            </button>
                        )}
                    </div>
                </div>

                {banners.length > 0 && (
                    <div className="grid grid-cols-2 gap-sm md:grid-cols-3">
                        {banners.map((url, idx) => (
                            <div
                                key={`${idx}-${url.slice(0, 24)}`}
                                onClick={() => setMockBannerState(s => ({ prev: s.idx, idx }))}
                                className={`relative cursor-pointer overflow-hidden rounded-md border bg-[var(--bg-primary)] ${idx === safeMockIdx ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)]'}`}
                                style={{ aspectRatio: '2.7 / 1' }}
                            >
                                <BannerThumb url={url} idx={idx} />
                                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/65 px-2 py-0.5 text-2xs font-bold text-white">#{idx + 1}</span>
                                <div className="absolute bottom-1 right-1 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                    <button type="button" aria-label="Move banner left" disabled={!canEdit || idx === 0} onClick={() => onPatch(c => { const l = [...(c.window.rich.home.banners ?? [])]; [l[idx - 1], l[idx]] = [l[idx], l[idx - 1]]; c.window.rich.home.banners = l; return c; })} className="flex h-6 w-6 items-center justify-center rounded bg-black/70 text-white disabled:opacity-35"><ArrowLeft size={12} aria-hidden="true" /></button>
                                    <button type="button" aria-label="Move banner right" disabled={!canEdit || idx === banners.length - 1} onClick={() => onPatch(c => { const l = [...(c.window.rich.home.banners ?? [])]; [l[idx], l[idx + 1]] = [l[idx + 1], l[idx]]; c.window.rich.home.banners = l; return c; })} className="flex h-6 w-6 items-center justify-center rounded bg-black/70 text-white disabled:opacity-35"><ArrowRight size={12} aria-hidden="true" /></button>
                                    <button type="button" aria-label={`Remove banner ${idx + 1}`} disabled={!canEdit} onClick={() => onPatch(c => { c.window.rich.home.banners = (c.window.rich.home.banners ?? []).filter((_, i) => i !== idx); return c; })} className="flex h-6 w-6 items-center justify-center rounded bg-black/70 text-white"><X size={12} aria-hidden="true" /></button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex flex-col gap-md border-t border-[var(--border-color)] pt-md">
                    <div className="grid gap-lg md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Cover corners (Y-axis)</span>
                            <ElasticSlider min={-100} max={100} step={5} value={rich.coverCurvePct ?? -40} formatValue={v => curveLabel(v)} disabled={!canEdit} ariaLabel="Cover curve" onChange={v => onPatch(c => { c.window.rich.coverCurvePct = v; return c; })} />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Logo position</span>
                            <Tabs variant="segment" size="md" fullWidth value={logoAlign} onChange={val => onPatch(c => { c.window.rich.logoAlign = val as WindowLogoAlign; return c; })} items={[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]} />
                        </div>
                    </div>

                    <div className="grid gap-lg md:grid-cols-2">
                        <Input label="Greeting title" labelPosition="stacked" placeholder="Hi there" value={heroTitle} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich = patchHomeHeroBlock(c.window.rich, { title: e.target.value }); return c; })} />
                        <Input label="Subtitle" labelPosition="stacked" placeholder="Ask us anything or browse quick help below." value={heroSubtitle} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich = patchHomeHeroBlock(c.window.rich, { subtitle: e.target.value }); return c; })} />
                    </div>

                    <div className="grid gap-lg md:grid-cols-2">
                        {logoAlign !== 'center' && (
                            <Input label="Action button (opposite logo)" labelPosition="stacked" placeholder="Start chat" value={heroCta} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich = patchHomeHeroBlock(c.window.rich, { ctaLabel: e.target.value }); return c; })} />
                        )}
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Time greeting</span>
                            <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                                <span className="text-xs font-medium text-[var(--text-primary)]">Show Good morning / evening</span>
                                <ToggleSwitch size="sm" active={heroBlock.showDynamicGreeting !== false} disabled={!canEdit} aria-label="Toggle time greeting" onToggle={() => onPatch(c => { c.window.rich = patchHomeHeroBlock(c.window.rich, { showDynamicGreeting: heroBlock.showDynamicGreeting === false }); return c; })} />
                            </div>
                        </div>
                    </div>

                    {banners.length > 1 && (
                        <div className="flex flex-col gap-md rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                            <div className="flex items-center justify-between gap-sm">
                                <div>
                                    <div className="text-xs font-semibold text-[var(--text-primary)]">Banner slideshow</div>
                                    <div className="text-2xs text-[var(--text-muted)]">
                                        {rich.home.bannerAutoSlide ? `Switches automatically every ${intervalSec}s` : 'Manual only — visitors click dots or lines'}
                                    </div>
                                </div>
                                <div className="flex items-center gap-sm">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Auto-play</span>
                                    <ToggleSwitch size="sm" active={rich.home.bannerAutoSlide} disabled={!canEdit} aria-label="Toggle banner auto play" onToggle={() => onPatch(c => { c.window.rich.home.bannerAutoSlide = !c.window.rich.home.bannerAutoSlide; return c; })} />
                                </div>
                            </div>

                            <div className="grid gap-lg md:grid-cols-2">
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Transition effect</span>
                                    <Tabs variant="segment" size="md" fullWidth value={rich.home.bannerEffect || 'fade'} onChange={val => onPatch(c => { c.window.rich.home.bannerEffect = val as BannerTransitionEffect; return c; })} items={[{ id: 'fade', label: 'Fade' }, { id: 'slide', label: 'Slide' }, { id: 'zoom', label: 'Zoom' }]} />
                                </div>
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Indicator style</span>
                                    <Tabs variant="segment" size="md" fullWidth value={rich.home.bannerIndicatorStyle || 'dots'} onChange={val => onPatch(c => { c.window.rich.home.bannerIndicatorStyle = val as BannerIndicatorStyle; return c; })} items={[{ id: 'dots', label: 'Dots' }, { id: 'line', label: 'Line' }]} />
                                </div>
                            </div>

                            <div className="flex flex-col gap-xs">
                                <div className="flex items-center justify-between gap-sm">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Indicator position</span>
                                    <Badge tone="neutral" size="sm">Now: {indPosLabel(resolvedIndPos)}</Badge>
                                </div>
                                <Tabs variant="segment" size="md" fullWidth value={rich.home.bannerIndicatorPos || 'auto'} onChange={val => onPatch(c => { c.window.rich.home.bannerIndicatorPos = val as BannerIndicatorPos; return c; })} items={[{ id: 'auto', label: 'Auto' }, { id: 'top-left', label: 'Top left' }, { id: 'bottom', label: 'Bottom' }]} />
                            </div>

                            <div className="grid gap-lg md:grid-cols-2">
                                {rich.home.bannerAutoSlide && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Change every</span>
                                        <ElasticSlider min={2} max={15} step={1} value={intervalSec} formatValue={v => `${v}s`} disabled={!canEdit} ariaLabel="Banner change interval" onChange={v => onPatch(c => { c.window.rich.home.bannerIntervalSec = v; return c; })} />
                                    </div>
                                )}
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Animation speed</span>
                                    <ElasticSlider min={500} max={2500} step={100} value={rich.home.bannerTransitionMs || 1200} formatValue={v => `${(v / 1000).toFixed(1)}s`} disabled={!canEdit} ariaLabel="Banner animation speed" onChange={v => onPatch(c => { c.window.rich.home.bannerTransitionMs = v; return c; })} />
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </Card>

            {/* 3. Surface, borders, glow, fonts & chrome */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start justify-between gap-md">
                    <div className="flex min-w-0 items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <SlidersHorizontal style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Surface & typography</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Every slider updates cards, inputs, chips, bento grid, and headers live.
                            </p>
                        </div>
                    </div>
                    <span className="shrink-0">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => onPatch(c => {
                                c.window.rich.borderStrength = 45;
                                c.window.rich.bgGlowPct = 12;
                                c.window.rich.radiusPx = 16;
                                c.window.rich.coverCurvePct = -40;
                                c.window.rich.logoAlign = 'center';
                                c.window.rich.density = 'balanced';
                                c.window.rich.headerStyle = 'brand';
                                c.window.rich.typography.fontFamily = 'Inter';
                                c.window.rich.typography.fontSizePx = 13;
                                c.window.elevation = 'elevated';
                                return c;
                            })}
                        >
                            Reset
                        </Button>
                    </span>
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
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Page header style (Chat, FAQ & Form)</span>
                        <Tabs variant="segment" size="md" fullWidth value={rich.headerStyle} onChange={val => onPatch(c => { c.window.rich.headerStyle = val as WindowHeaderStyle; return c; })} items={[{ id: 'brand', label: 'Brand' }, { id: 'flat', label: 'Clean' }, { id: 'glass', label: 'Frosted' }]} />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Shadow & depth</span>
                        <Tabs variant="segment" size="md" fullWidth value={w.elevation || 'elevated'} onChange={val => onPatch(c => { c.window.elevation = val as WindowElevation; return c; })} items={[{ id: 'flat', label: 'Flat' }, { id: 'subtle', label: 'Subtle' }, { id: 'elevated', label: 'Elevated' }]} />
                    </div>
                </div>

                <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-3">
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
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <div className="flex items-center gap-sm">
                            <ArrowUpDown style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">Hide scrollbar</span>
                        </div>
                        <ToggleSwitch size="sm" active={rich.hideScrollbar !== false} disabled={!canEdit} aria-label="Toggle hide scrollbar" onToggle={() => onPatch(c => { c.window.rich.hideScrollbar = c.window.rich.hideScrollbar === false; return c; })} />
                    </div>
                </div>
            </Card>

            {/* 3. Window placement & docking */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start justify-between gap-md">
                    <div className="flex min-w-0 items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <AppWindow style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Window layout & docking</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Drag the live window to either edge to dock full-height, or pull outward to float.
                            </p>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-xs">
                        <Badge tone="neutral" size="sm">{isSidePanel ? `Side · ${w.dockSide}` : `${widthPx}×${heightPx}`}</Badge>
                        <Button variant="outline" size="sm" onClick={() => (previewOpen ? onPreviewOpenChange(false) : showWindow())}>
                            {previewOpen ? 'Hide' : 'Open'}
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
