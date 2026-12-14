import React, { useEffect, useState } from 'react';
import { cn } from '../utils/cn';

/** True when an SVG has no colour of its own (every fill is none or currentColor): it is drawn in the theme's text colour. */
export function isOneColourSvg(svg: string): boolean {
    return [...svg.matchAll(/fill\s*[=:]\s*["']?\s*([^"';\s>]+)/gi)].every(([, value]) => /^(none|currentColor)$/i.test(value));
}

/** Colour kind per logo URL, read once per page */
const kinds = new Map<string, Promise<boolean>>();

function readOneColour(url: string): Promise<boolean> {
    if (url.startsWith('data:image/svg+xml')) return Promise.resolve(isOneColourSvg(decodeURIComponent(url.slice(url.indexOf(',') + 1))));
    let kind = kinds.get(url);
    if (!kind) {
        kind = fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
            .then(response => response.ok ? response.text() : '')
            .then(isOneColourSvg)
            .catch(() => true);
        kinds.set(url, kind);
    }
    return kind;
}

/** Whether the logo at `url` is one colour; undefined while it is read */
export function useOneColourLogo(url: string): boolean | undefined {
    const [oneColour, setOneColour] = useState<boolean>();
    useEffect(() => {
        let live = true;
        setOneColour(undefined);
        if (url) void readOneColour(url).then(value => { if (live) setOneColour(value); });
        return () => { live = false; };
    }, [url]);
    return oneColour;
}

export interface LogoMarkProps {
    url: string;
    className?: string;
    /** Known colour kind; leave it out and it is read from the logo */
    oneColour?: boolean;
}

/**
 * A logo image. A one-colour logo is drawn in the theme's text colour (as a mask), so it shows in light and dark;
 * a logo with its own colours is a plain image. Nothing is drawn while the colour kind is read.
 */
export function LogoMark({ url, className, oneColour }: LogoMarkProps) {
    const read = useOneColourLogo(oneColour === undefined ? url : '');
    const kind = oneColour ?? read;
    if (kind === undefined) return null;
    if (!kind) return <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className={cn('object-contain', className)} />;
    const mask = `url("${url}") center / contain no-repeat`;
    return <span aria-hidden="true" className={cn('inline-block bg-[var(--text-primary)]', className)} style={{ mask, WebkitMask: mask }} />;
}

export interface ToolIconProps {
    /** The tool's name: its first letter is the icon when the tool has no logo */
    name: string;
    /** The tool's own SVG text (the Engine's icon_svg) */
    svg?: string | null;
    /** A logo URL (for example the published package's logo), used when there is no SVG */
    url?: string | null;
    /** Size, and the letter's text size (default `w-3.5 h-3.5 text-2xs`) */
    className?: string;
}

/**
 * The icon of a skill, plugin or connector, always from the tool itself: its own SVG, else its logo URL, else the
 * first letter of its name. The SVG is drawn as an image, never inserted as markup, so a tool's file cannot run script.
 */
export function ToolIcon({ name, svg, url, className = 'w-3.5 h-3.5 text-2xs' }: ToolIconProps) {
    const src = svg ? `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` : url || '';
    if (src) return <LogoMark url={src} oneColour={svg ? isOneColourSvg(svg) : undefined} className={cn('shrink-0', className)} />;
    const letter = (name.trim().match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase();
    return <span aria-hidden="true" className={cn('shrink-0 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] font-semibold leading-none', className)}>
        {letter}
    </span>;
}
