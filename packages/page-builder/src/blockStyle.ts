import type { CSSProperties } from 'react';
import type { PageBlock } from './types';

/** The style that a person gave the block, as CSS. */
export function blockStyle(blk: PageBlock): CSSProperties {
    const s = blk.style;
    if (!s) return {};
    const css: CSSProperties = {};
    if (s.align) css.textAlign = s.align;
    if (s.bgColor) css.backgroundColor = s.bgColor;
    if (s.textColor) css.color = s.textColor;
    if (s.borderColor) css.borderColor = s.borderColor;
    if (typeof s.borderWidthPx === 'number') {
        css.borderStyle = s.borderWidthPx > 0 ? 'solid' : 'none';
        css.borderWidth = `${s.borderWidthPx}px`;
    }
    if (typeof s.radiusPx === 'number') css.borderRadius = `${s.radiusPx}px`;
    if (typeof s.paddingPx === 'number') css.padding = `${s.paddingPx}px`;
    if (typeof s.marginTopPx === 'number') css.marginTop = `${s.marginTopPx}px`;
    if (typeof s.marginBottomPx === 'number') css.marginBottom = `${s.marginBottomPx}px`;
    if (typeof s.fontSizePx === 'number') css.fontSize = `${s.fontSizePx}px`;
    if (s.shadow === 'sm') css.boxShadow = '0 2px 8px rgba(0,0,0,0.12)';
    if (s.shadow === 'md') css.boxShadow = '0 8px 20px rgba(0,0,0,0.18)';
    if (s.shadow === 'lg') css.boxShadow = '0 14px 32px rgba(0,0,0,0.28)';
    if (s.shadow === 'none') css.boxShadow = 'none';
    return css;
}
