import React from 'react';

/** Icon token size: xs = --icon-xs, sm = --icon-sm, md = --icon-md, lg = --icon-lg. */
export type IconSize = 'xs' | 'sm' | 'md' | 'lg';

/** Props the SDK passes to the drawn icon. Lucide icons and plain SVG components accept all of them. */
export interface IconGlyphProps extends React.RefAttributes<SVGSVGElement> {
    className?: string;
    style?: React.CSSProperties;
    role?: React.AriaRole;
    'aria-hidden'?: boolean | 'true' | 'false';
    'aria-label'?: string;
}

/** Any component that draws one SVG: a lucide icon (`Lucide.Sun`) or a local SVG component. */
export type IconGlyph = React.ComponentType<IconGlyphProps>;

/**
 * One icon. Size comes from the icon tokens, colour from the parent text colour (currentColor).
 * Without `label` the icon is decorative (aria-hidden); with `label` it is an image with that name.
 */
export interface IconProps {
    /** The icon to draw, passed as a component: `icon={Lucide.Sun}`. */
    icon: IconGlyph;
    /** Icon token size. Default: md. */
    size?: IconSize;
    /** What the icon means, for screen readers. Leave it out when text next to the icon already says it. */
    label?: string;
    className?: string;
}

const sizeTokens: Record<IconSize, string> = {
    xs: 'var(--icon-xs)',
    sm: 'var(--icon-sm)',
    md: 'var(--icon-md)',
    lg: 'var(--icon-lg)'
};

export const Icon = React.forwardRef<SVGSVGElement, IconProps>(
    ({ icon: Glyph, size = 'md', label, className }, ref) => {
        const iconSize = sizeTokens[size];
        // Width and height in style win over the width/height attributes that lucide sets from its own size prop.
        const style: React.CSSProperties = { width: iconSize, height: iconSize, color: 'currentColor', flexShrink: 0 };
        return label
            ? <Glyph ref={ref} role="img" aria-label={label} className={className} style={style} />
            : <Glyph ref={ref} aria-hidden="true" className={className} style={style} />;
    }
);

Icon.displayName = "Icon";
