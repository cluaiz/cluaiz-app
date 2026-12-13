import React from 'react';

/**
 * A framed surface that groups related content. The look is the `ui-card` rules in
 * packages/ui/src/theme/tokens.css (FOUNDATION.md section 13): `--radius-lg`, `--bg-secondary`, no glow, no blur.
 *
 * - `variant`: outlined (default: a 1px `--border-color` edge), plain (fill only, for a card on `--bg-primary`
 *   that needs no line), elevated (fill plus `--shadow-sm`, for a card that sits over other content).
 * - `interactive`: the whole card is one click target: hover moves to `--bg-tertiary` with `--border-strong`,
 *   it is focusable and Enter / Space call onClick.
 * - `selected`: an `--accent-color` edge (with `interactive`, a one-of-many choice such as a plan or a model).
 * - `padding`: none, sm (`--space-md`), md (`--space-lg`, default), lg (`--space-xl`). Parts read it, so a
 *   CardMedia bleeds to the edge and its corner is `--radius-lg` minus nothing.
 *
 * Parts: CardHeader (title block plus optional `actions` on the right), CardTitle, CardDescription,
 * CardContent, CardFooter, CardMedia (an image or preview at the top), CardStat (a figure with a label).
 */
export type CardVariant = 'outlined' | 'plain' | 'elevated';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: CardVariant;
    interactive?: boolean;
    selected?: boolean;
    padding?: CardPadding;
    children?: React.ReactNode;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
    ({ children, className = '', variant = 'outlined', interactive = false, selected = false, padding = 'md', onClick, onKeyDown, ...props }, ref) => {
        const clickable = interactive && onClick;
        return (
            <div
                ref={ref}
                className={`ui-card ui-card-${variant} ui-card-p-${padding} ${className}`}
                data-interactive={interactive || undefined}
                data-selected={selected || undefined}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                aria-pressed={clickable && selected ? true : undefined}
                onClick={onClick}
                onKeyDown={clickable ? (e) => {
                    onKeyDown?.(e);
                    if (!e.defaultPrevented && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        (e.currentTarget as HTMLDivElement).click();
                    }
                } : onKeyDown}
                {...props}
            >
                {children}
            </div>
        );
    }
);
Card.displayName = 'Card';

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
    /** Buttons or a menu on the right of the title block. */
    actions?: React.ReactNode;
}

export const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
    ({ className = '', actions, children, ...props }, ref) => actions ? (
        <div ref={ref} className={`ui-card-header ui-card-header-row ${className}`} {...props}>
            <div className="ui-card-heading">{children}</div>
            <div className="ui-card-actions">{actions}</div>
        </div>
    ) : (
        <div ref={ref} className={`ui-card-header ${className}`} {...props}>{children}</div>
    )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
    ({ className = '', ...props }, ref) => <h3 ref={ref} className={`ui-card-title ${className}`} {...props} />
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
    ({ className = '', ...props }, ref) => <p ref={ref} className={`ui-card-description ${className}`} {...props} />
);
CardDescription.displayName = 'CardDescription';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ className = '', ...props }, ref) => <div ref={ref} className={`ui-card-content ${className}`} {...props} />
);
CardContent.displayName = 'CardContent';

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
    /** Draws a line above the footer. Default: false. */
    divided?: boolean;
}

export const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
    ({ className = '', divided = false, ...props }, ref) => (
        <div ref={ref} className={`ui-card-footer ${divided ? 'ui-card-footer-divided' : ''} ${className}`} {...props} />
    )
);
CardFooter.displayName = 'CardFooter';

export interface CardMediaProps extends React.HTMLAttributes<HTMLDivElement> {
    /** Image URL; leave it out and pass children for any other preview. */
    src?: string;
    alt?: string;
    /** CSS aspect ratio of the media box. Default: 16 / 9. */
    ratio?: string;
}

export const CardMedia = React.forwardRef<HTMLDivElement, CardMediaProps>(
    ({ className = '', src, alt = '', ratio = '16 / 9', style, children, ...props }, ref) => (
        <div ref={ref} className={`ui-card-media ${className}`} style={{ aspectRatio: ratio, ...style }} {...props}>
            {src ? <img src={src} alt={alt} /> : children}
        </div>
    )
);
CardMedia.displayName = 'CardMedia';

export interface CardStatProps extends React.HTMLAttributes<HTMLDivElement> {
    label: React.ReactNode;
    value: React.ReactNode;
    /** A change or note under the value, for example "+12% this week". */
    delta?: React.ReactNode;
    /** Colour of the delta. Default: neutral. */
    trend?: 'up' | 'down' | 'neutral';
    icon?: React.ReactNode;
}

export const CardStat = React.forwardRef<HTMLDivElement, CardStatProps>(
    ({ className = '', label, value, delta, trend = 'neutral', icon, ...props }, ref) => (
        <div ref={ref} className={`ui-card-stat ${className}`} {...props}>
            <div className="ui-card-stat-label">{icon && <span className="ui-card-stat-icon" aria-hidden="true">{icon}</span>}{label}</div>
            <div className="ui-card-stat-value">{value}</div>
            {delta && <div className="ui-card-stat-delta" data-trend={trend}>{delta}</div>}
        </div>
    )
);
CardStat.displayName = 'CardStat';
