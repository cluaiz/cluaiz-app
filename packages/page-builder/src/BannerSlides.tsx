import type { CSSProperties } from 'react';
import { usePageAssets } from './assets';
import { coverApex, indicatorPlace } from './cover';
import type { BannerEffect, BannerIndicatorPos, BannerIndicatorStyle, CoverAlign } from './host';

export function BannerSlides({
    banners,
    activeIdx,
    prevIdx,
    effect,
    transitionMs,
}: {
    banners: readonly string[];
    activeIdx: number;
    prevIdx: number;
    effect: BannerEffect;
    transitionMs: number;
}) {
    const { url: address } = usePageAssets();
    if (banners.length === 0) return null;
    const dur = Math.max(500, Math.min(2500, transitionMs || 1200));
    const safeActive = activeIdx % banners.length;
    const safePrev = prevIdx >= 0 ? prevIdx % banners.length : -1;

    return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {banners.map((url, idx) => {
                const isActive = idx === safeActive;
                const isPrev = idx === safePrev && !isActive;
                let style: CSSProperties;

                if (effect === 'slide') {
                    const tx = isActive ? '0%' : isPrev ? '-100%' : '100%';
                    style = {
                        transform: `translateX(${tx})`,
                        opacity: isActive || isPrev ? 1 : 0,
                        zIndex: isActive ? 2 : isPrev ? 1 : 0,
                        transition: isActive || isPrev ? `transform ${dur}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none',
                    };
                } else if (effect === 'zoom') {
                    style = {
                        opacity: isActive ? 1 : 0,
                        transform: isActive ? 'scale(1.09)' : 'scale(1)',
                        zIndex: isActive ? 2 : 1,
                        transition: `opacity ${dur}ms cubic-bezier(0.4, 0, 0.2, 1), transform ${Math.max(dur * 2.4, 3400)}ms ease-out`,
                    };
                } else {
                    style = {
                        opacity: isActive ? 1 : 0,
                        transform: 'scale(1)',
                        zIndex: isActive ? 2 : 1,
                        transition: `opacity ${dur}ms cubic-bezier(0.4, 0, 0.2, 1)`,
                    };
                }

                return (
                    <img
                        key={`${idx}-${url.slice(0, 28)}`}
                        src={url ? address(url) : ''}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        style={style}
                    />
                );
            })}
            <div
                className="absolute inset-0 z-[3]"
                style={{ background: 'linear-gradient(rgba(0,0,0,0.16), rgba(0,0,0,0.34))' }}
            />
        </div>
    );
}

export function BannerDots({
    count,
    activeIdx,
    indicatorPos,
    indicatorStyle,
    coverCurvePct,
    logoAlign,
    onSelect,
}: {
    count: number;
    activeIdx: number;
    indicatorPos: BannerIndicatorPos;
    indicatorStyle: BannerIndicatorStyle;
    coverCurvePct: number;
    logoAlign: CoverAlign;
    onSelect: (idx: number) => void;
}) {
    if (count < 2) return null;
    const resolved = indicatorPlace(indicatorPos, coverCurvePct, logoAlign);
    const bottomLiftPct = coverCurvePct < 0 ? (1 - coverApex(coverCurvePct)) * 100 : 0;
    const safeActive = activeIdx % count;

    const posStyle: CSSProperties =
        resolved === 'top-left'
            ? { top: '0.72rem', left: '0.75rem', bottom: 'auto', right: 'auto' }
            : resolved === 'bottom-right'
                ? { bottom: `calc(${bottomLiftPct.toFixed(1)}% + 0.55rem)`, right: '0.75rem', top: 'auto', left: 'auto' }
                : { bottom: `calc(${bottomLiftPct.toFixed(1)}% + 0.55rem)`, left: '0.75rem', top: 'auto', right: 'auto' };

    return (
        <div
            className="absolute z-20 flex items-center gap-1.5 transition-[top,bottom,left,right] duration-150"
            data-indicator-pos={resolved}
            style={posStyle}
            aria-label="Banner slides"
            onClick={e => e.stopPropagation()}
        >
            {Array.from({ length: count }).map((_, idx) => {
                const active = idx === safeActive;
                if (indicatorStyle === 'line') {
                    return (
                        <button
                            key={idx}
                            type="button"
                            aria-label={`Banner ${idx + 1}`}
                            onClick={() => onSelect(idx)}
                            className={`h-[3px] cursor-pointer overflow-hidden rounded-full border-0 p-0 transition-all ${active ? 'w-7 bg-white' : 'w-4 bg-white/40'}`}
                        />
                    );
                }
                return (
                    <button
                        key={idx}
                        type="button"
                        aria-label={`Banner ${idx + 1}`}
                        onClick={() => onSelect(idx)}
                        className={`h-1.5 cursor-pointer rounded-full border-0 p-0 transition-all ${active ? 'w-4 bg-white' : 'w-1.5 bg-white/55'}`}
                    />
                );
            })}
        </div>
    );
}
