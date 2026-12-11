import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';

/** "rgb(1, 2, 3)", "rgba(...)" or "color(srgb r g b / a)" as #rrggbb or rgba(r, g, b, a). */
export function toHexColor(css: string): string {
    const srgb = css.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)$/);
    const rgb = css.match(/^rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? \/? ?([\d.]+))?\)$/);
    let channels: number[]; let alpha = 1;
    if (srgb) { channels = srgb.slice(1, 4).map(v => Math.round(Number(v) * 255)); alpha = srgb[4] === undefined ? 1 : Number(srgb[4]); }
    else if (rgb) { channels = rgb.slice(1, 4).map(v => Math.round(Number(v))); alpha = rgb[4] === undefined ? 1 : Number(rgb[4]); }
    else return css || '?';
    if (alpha < 1) return `rgba(${channels.join(', ')}, ${Math.round(alpha * 100) / 100})`;
    return '#' + channels.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

/**
 * Reads tokens as the browser resolves them under `ref`: each one is applied to a hidden probe element
 * (`property: var(--token)`) and read back with getComputedStyle. Read again when a theme changes.
 */
export function useResolved(names: string[], property: 'color' | 'fontSize' | 'width' | 'borderTopLeftRadius' | 'boxShadow' | 'transitionDuration') {
    const ref = useRef<HTMLDivElement>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    useEffect(() => {
        const read = () => {
            const host = ref.current;
            if (!host) return;
            const probe = document.createElement('span');
            probe.style.position = 'absolute';
            probe.style.visibility = 'hidden';
            probe.style.display = 'block';
            probe.setAttribute('data-sc-probe', '');
            host.appendChild(probe);
            const next: Record<string, string> = {};
            for (const name of names) {
                const css = property.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
                if (property === 'transitionDuration') probe.style.transitionProperty = 'opacity';
                // Two different fallbacks: when they give different results, the token is not set on this page.
                probe.style.setProperty(css, `var(${name}, transparent)`);
                const value = getComputedStyle(probe)[property];
                if (property === 'color') {
                    probe.style.setProperty(css, `var(${name}, canvastext)`);
                    next[name] = getComputedStyle(probe)[property] === value ? toHexColor(value) : '';
                } else next[name] = value;
            }
            probe.remove();
            setValues(next);
        };
        read();
        // Skip the probe's own style changes, which would read again forever.
        const observer = new MutationObserver(records => {
            if (records.some(record => !(record.target as Element).hasAttribute?.('data-sc-probe'))) read();
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'], subtree: true });
        return () => observer.disconnect();
    }, [names.join(' '), property]);
    return { ref, values };
}

export function Section({ title, text, children }: { title: string; text?: React.ReactNode; children: React.ReactNode }) {
    return (
        <section className="sc-stack">
            <h2 className="sc-h2">{title}</h2>
            {text && <p className="sc-muted">{text}</p>}
            {children}
        </section>
    );
}

/** A token name in monospace; click copies var(--name). */
export function TokenName({ name }: { name: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <Button variant="bare" className="sc-token-name" title={`Copy var(${name})`}
            onClick={() => void navigator.clipboard?.writeText(`var(${name})`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); })}>
            {copied ? 'Copied' : name}
        </Button>
    );
}

/** One labelled row: token name, a demo, then the resolved value and notes. */
export function TokenRow({ name, demo, value, note }: { name: string; demo: React.ReactNode; value?: string; note?: React.ReactNode }) {
    return (
        <div className="sc-trow">
            <div className="sc-trow-demo">{demo}</div>
            <div className="flex min-w-0 flex-col gap-[var(--sc-s1)]">
                <TokenName name={name} />
                {value !== undefined && <span className="sc-token-value">{value || 'not set on this page'}</span>}
                {note && <span className="sc-muted text-[length:var(--text-xs)]">{note}</span>}
            </div>
        </div>
    );
}
