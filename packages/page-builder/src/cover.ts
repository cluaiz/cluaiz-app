import type { BannerIndicatorPos, CoverAlign } from './host';

export type ResolvedIndicatorPos = 'top-left' | 'bottom-left' | 'bottom-right';

/** How far down the logo stands, as a part of the cover's height. */
export function coverApex(curvePct: number): number {
    const c = Math.max(-100, Math.min(100, curvePct || 0));
    if (c >= 0) return 1;
    return 1 - (Math.abs(c) / 100) * 0.24;
}

export function indicatorPlace(
    setting: BannerIndicatorPos,
    coverCurvePct: number,
    logoAlign: CoverAlign,
): ResolvedIndicatorPos {
    if (setting === 'top-left') return 'top-left';
    if (setting === 'auto' && Math.abs(coverCurvePct || 0) >= 50) return 'top-left';
    return logoAlign === 'left' ? 'bottom-right' : 'bottom-left';
}

/** The cover's lower edge as a clip path in a box of 1 by 1. */
export function coverPath(curvePct: number): string {
    const c = Math.max(-100, Math.min(100, curvePct || 0));
    if (Math.abs(c) < 1) return 'M0,0 L1,0 L1,1 L0,1 Z';
    const t = Math.abs(c) / 100;
    const dy = t * 0.24;
    const dx = t * 0.08;
    if (c > 0) {
        const sideY = (1 - dy).toFixed(4);
        const leftX = dx.toFixed(4);
        const rightX = (1 - dx).toFixed(4);
        return `M0,0 L1,0 L1,${sideY} Q1,1 ${rightX},1 L${leftX},1 Q0,1 0,${sideY} Z`;
    }
    const midY = (1 - dy).toFixed(4);
    const leftX = dx.toFixed(4);
    const rightX = (1 - dx).toFixed(4);
    return `M0,0 L1,0 L1,1 Q1,${midY} ${rightX},${midY} L${leftX},${midY} Q0,${midY} 0,1 Z`;
}
