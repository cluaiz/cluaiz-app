import { useEffect, useId, useState } from 'react';
import { ArrowRight, EyeOff, MessageCircle, Minus } from 'lucide-react';
import type { WidgetStudioConfig } from '../../types';
import { useResolvedAssetUrl } from '../../widgetAssets';
import { BannerIndicators, BannerSlideLayers } from '../BannerSlides';
import {
    computeCoverClipPath,
    getCoverApexRatio,
    getHomeHeroBlock,
    type WindowPageItem,
} from '../windowTypes';

function dynamicGreetingText(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
}

export function FixedCoverHeader({
    config,
    page,
    onHide,
}: {
    config: WidgetStudioConfig;
    page: WindowPageItem;
    onHide?: () => void;
}) {
    const rich = config.window.rich;
    const { home, about } = rich;
    const heroBlock = getHomeHeroBlock(rich);
    const [bannerState, setBannerState] = useState({ idx: 0, prev: -1 });
    const [paused, setPaused] = useState(false);
    const clipId = `cw-fc-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const banners = home.banners ?? [];
    const intervalMs = Math.max(2, Math.min(15, home.bannerIntervalSec || 6)) * 1000;

    useEffect(() => {
        if (bannerState.idx >= banners.length && banners.length > 0) setBannerState({ idx: 0, prev: -1 });
    }, [banners.length, bannerState.idx]);

    useEffect(() => {
        if (!home.bannerAutoSlide || banners.length < 2 || paused) return;
        const t = window.setInterval(
            () => setBannerState(s => ({ prev: s.idx % banners.length, idx: (s.idx + 1) % banners.length })),
            intervalMs,
        );
        return () => window.clearInterval(t);
    }, [home.bannerAutoSlide, banners.length, intervalMs, paused]);

    const botName = config.identity.name || 'Cluaiz';
    const curveVal = rich.coverCurvePct ?? -40;
    const curvePath = computeCoverClipPath(curveVal);
    const apexRatio = getCoverApexRatio(curveVal);
    const logoAlign = rich.logoAlign || 'center';
    const hdrStyle = rich.headerStyle || 'brand';
    const resolvedLogo = useResolvedAssetUrl(about.logoUrl);
    const logoSrc = resolvedLogo || '/logo/logo.svg';

    const avPosStyle =
        logoAlign === 'left'
            ? { left: 'var(--cw-sec-x, 1.15rem)', right: 'auto', transform: 'translate(0, -50%)' }
            : logoAlign === 'right'
                ? { left: 'auto', right: 'var(--cw-sec-x, 1.15rem)', transform: 'translate(0, -50%)' }
                : { left: '50%', right: 'auto', transform: 'translate(-50%, -50%)' };
    const brandTextAlign = logoAlign === 'left' ? 'text-left' : logoAlign === 'right' ? 'text-right' : 'text-center';

    const coverBg =
        banners.length > 0
            ? {}
            : hdrStyle === 'flat'
                ? { background: 'var(--bg-secondary)', borderBottom: 'var(--cw-bw, 1px) solid var(--border-color)' }
                : hdrStyle === 'glass'
                    ? { background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent-color) 42%, transparent), color-mix(in srgb, var(--bg-secondary) 55%, transparent))', backdropFilter: 'blur(20px)', borderBottom: 'var(--cw-bw, 1px) solid var(--border-color)' }
                    : { background: 'linear-gradient(135deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 62%, #6d28d9))' };

    const headingText = page.kind === 'home' ? (heroBlock.title || botName) : page.label;
    const subtitleText = page.kind === 'home' ? (heroBlock.subtitle || config.identity.subtitle) : (heroBlock.subtitle || '');

    return (
        <div
            className="group/cov relative shrink-0"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
                <defs>
                    <clipPath id={clipId} clipPathUnits="objectBoundingBox">
                        <path d={curvePath} />
                    </clipPath>
                </defs>
            </svg>

            {onHide && (
                <button
                    type="button"
                    onClick={e => { e.stopPropagation(); onHide(); }}
                    className="absolute left-2.5 top-2.5 z-sticky inline-flex cursor-pointer items-center gap-xs rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-sm py-xs text-2xs font-semibold text-[var(--text-primary)] opacity-0 transition-opacity group-hover/cov:opacity-100"
                    style={{ boxShadow: 'var(--shadow-sm)' }}
                    title="Hide cover header on this page"
                >
                    <EyeOff size={12} aria-hidden="true" />
                    <span>Hide cover</span>
                </button>
            )}

            {/* Popup minimize button cue */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-2.5 z-sticky flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                style={{ boxShadow: 'var(--shadow-sm)' }}
            >
                <Minus size={12} />
            </div>

            <div className="relative" style={{ height: 'var(--cw-cover-h, 7.25rem)' }}>
                <div
                    className="relative h-full w-full overflow-hidden"
                    style={{
                        ...coverBg,
                        clipPath: `url(#${clipId})`,
                        WebkitClipPath: `url(#${clipId})`,
                        boxShadow: 'var(--cw-shadow-hero, none)',
                    }}
                >
                    {banners.length > 0 ? (
                        <BannerSlideLayers
                            banners={banners}
                            activeIdx={bannerState.idx}
                            prevIdx={bannerState.prev}
                            effect={home.bannerEffect || 'fade'}
                            transitionMs={home.bannerTransitionMs || 1200}
                        />
                    ) : hdrStyle !== 'flat' && (
                        <>
                            {/* Lightweight pure-CSS/SVG geometric mesh banner (0 KB raster download) */}
                            <div
                                className="absolute inset-0 opacity-20"
                                style={{
                                    backgroundImage:
                                        'linear-gradient(var(--accent-contrast) 1px, transparent 1px), linear-gradient(90deg, var(--accent-contrast) 1px, transparent 1px)',
                                    backgroundSize: '20px 20px',
                                    maskImage: 'radial-gradient(ellipse at 70% 25%, black 15%, transparent 80%)',
                                    WebkitMaskImage: 'radial-gradient(ellipse at 70% 25%, black 15%, transparent 80%)',
                                }}
                            />
                            <div
                                className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full opacity-20 blur-2xl"
                                style={{ background: 'var(--accent-contrast)' }}
                            />
                            <div
                                className="absolute right-4 top-2 h-24 w-24 rounded-full opacity-15 blur-xl"
                                style={{ background: 'var(--accent-contrast)' }}
                            />
                            <div
                                className="absolute bottom-2 right-12 h-10 w-10 rounded-full border opacity-20"
                                style={{ borderColor: 'var(--accent-contrast)' }}
                            />
                        </>
                    )}
                </div>

                <BannerIndicators
                    count={banners.length}
                    activeIdx={bannerState.idx}
                    indicatorPos={home.bannerIndicatorPos || 'auto'}
                    indicatorStyle={home.bannerIndicatorStyle || 'dots'}
                    coverCurvePct={curveVal}
                    logoAlign={logoAlign}
                    onSelect={next => setBannerState(s => ({ prev: s.idx, idx: next }))}
                />

                <div
                    className="absolute z-10 transition-[top,left,right,transform] duration-150"
                    style={{ top: `${Math.round(apexRatio * 1000) / 10}%`, ...avPosStyle }}
                >
                    <div className="relative rounded-full bg-[var(--bg-primary)] p-1" style={{ boxShadow: 'var(--cw-shadow-card, none)' }}>
                        <div
                            className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[var(--bg-secondary)]"
                            style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)' }}
                        >
                            <img
                                src={logoSrc}
                                alt={botName}
                                className={resolvedLogo ? 'h-full w-full object-cover' : 'h-10 w-10 object-contain'}
                            />
                        </div>
                        <span
                            className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-primary)]"
                            style={{ background: 'var(--status-success)' }}
                        />
                    </div>
                </div>
            </div>

            {logoAlign !== 'center' && (
                <div
                    className={`flex min-h-9 items-center gap-sm pt-sm ${logoAlign === 'right' ? 'justify-start' : 'justify-end'}`}
                    style={{ paddingLeft: 'var(--cw-sec-x, 1.15rem)', paddingRight: 'var(--cw-sec-x, 1.15rem)' }}
                >
                    <span
                        className="inline-flex items-center gap-xs rounded-full bg-[var(--accent-color)] px-sm py-xs text-xs font-semibold text-[var(--accent-contrast)]"
                    >
                        <MessageCircle size={12} aria-hidden="true" />
                        <span>{heroBlock.ctaLabel?.trim() || 'Start chat'}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                    </span>
                </div>
            )}

            <div
                className={brandTextAlign}
                style={{ padding: `${logoAlign === 'center' ? '2.25rem' : '0.35rem'} var(--cw-sec-x, 1.15rem) 0.6rem` }}
            >
                <h2 className="font-bold leading-tight text-[var(--text-primary)]" style={{ fontSize: '1.25em' }}>
                    {headingText}
                </h2>
                {subtitleText && (
                    <p className="mt-0.5 font-medium text-[var(--text-secondary)]" style={{ fontSize: '0.82em' }}>
                        {subtitleText}
                    </p>
                )}
                {page.kind === 'home' && heroBlock.showDynamicGreeting !== false && (
                    <p className="mt-1 font-bold uppercase tracking-wider text-[var(--accent-color)]" style={{ fontSize: '0.72em' }}>
                        {dynamicGreetingText()} 👋
                    </p>
                )}
            </div>
        </div>
    );
}
