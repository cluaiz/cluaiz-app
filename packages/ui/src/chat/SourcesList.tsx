import { useState } from 'react';
import { Globe, ChevronDown } from '../icon';
import { Button } from '../button';

/** One web page a tool call returned (web search, deep research, page fetch). */
export interface ToolSource {
    url: string;
    title: string;
    snippet?: string;
    domain: string;
    /** Page banner (og:image) when the tool gives one */
    image?: string;
    /** Site logo when the tool gives one; otherwise the card loads the site's own /favicon.ico */
    favicon?: string;
}

/** First sources shown before "Show all" */
const VISIBLE = 4;

/**
 * The site's logo: the tool's `favicon` when it gives one, else the site's own /favicon.ico (asked from that
 * site only, no third-party icon service), else the site's first letter.
 */
function SiteLogo({ source, size }: { source: ToolSource; size: number }) {
    const candidates = [source.favicon, `https://${source.domain}/favicon.ico`].filter(Boolean) as string[];
    const [failed, setFailed] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const trying = failed < candidates.length;
    // The first letter shows until a logo has really loaded (slow, missing or broken logos never leave a blank)
    return (
        <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
            {!loaded && (
                <span
                    className="flex h-full w-full items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] font-bold text-[var(--text-secondary)]"
                    style={{ fontSize: size * 0.5 }}
                    aria-hidden
                >
                    {source.domain.charAt(0).toUpperCase()}
                </span>
            )}
            {trying && (
                <img
                    key={candidates[failed]}
                    src={candidates[failed]}
                    alt=""
                    width={size}
                    height={size}
                    referrerPolicy="no-referrer"
                    // A logo already in the browser cache can finish before onLoad is attached
                    ref={image => { if (image?.complete && image.naturalWidth > 1 && !loaded) setLoaded(true); }}
                    onLoad={event => (event.currentTarget.naturalWidth > 1 ? setLoaded(true) : setFailed(count => count + 1))}
                    onError={() => setFailed(count => count + 1)}
                    className={`absolute inset-0 rounded-[var(--radius-md)] object-contain ${loaded ? '' : 'opacity-0'}`}
                    style={{ width: size, height: size }}
                />
            )}
        </span>
    );
}

/** Left part of a card: the page banner when the tool gives one, else the site logo on a tile */
function SourceVisual({ source }: { source: ToolSource }) {
    const [bannerFailed, setBannerFailed] = useState(false);
    if (source.image && !bannerFailed) {
        return (
            <img
                src={source.image}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-14 w-20 shrink-0 rounded-[var(--radius-lg)] object-cover bg-[var(--bg-tertiary)]"
            />
        );
    }
    return (
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]">
            <SiteLogo source={source} size={26} />
        </span>
    );
}

/**
 * "Sources" under an answer that used web search or research, like search result cards: banner or logo on
 * the left, then the page title, the site (logo and domain) and the snippet, in the theme's colours.
 * Links open in the browser, as links in the answer do.
 */
export function SourcesList({ sources }: { sources: ToolSource[] }) {
    const [showAll, setShowAll] = useState(false);
    if (sources.length === 0) return null;
    const shown = showAll ? sources : sources.slice(0, VISIBLE);

    return (
        <section aria-label="Sources" className="mt-md select-none">
            <div className="mb-sm flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Globe size={13} />
                <span>Sources</span>
                <span className="tabular-nums">· {sources.length}</span>
            </div>
            <div className="grid gap-sm @lg/chat:grid-cols-2">
                {shown.map(source => (
                    <a
                        key={source.url}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={source.url}
                        // One fixed height (owner, 2026-11-29): title one line, snippet two lines, never taller
                        className="group flex h-[84px] min-w-0 items-center gap-md overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 transition-colors hover:bg-[var(--bg-tertiary)] cursor-pointer no-underline"
                    >
                        <SourceVisual source={source} />
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 min-w-0">
                                <SiteLogo source={source} size={14} />
                                <span className="truncate text-xs text-[var(--text-muted)]">{source.domain}</span>
                            </span>
                            <span className="mt-0.5 block truncate text-sm font-semibold leading-snug text-[var(--text-primary)] group-hover:underline underline-offset-2">
                                {source.title}
                            </span>
                            {source.snippet && (
                                <span className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)] line-clamp-2 break-words">{source.snippet}</span>
                            )}
                        </span>
                    </a>
                ))}
            </div>
            {sources.length > VISIBLE && (
                <Button variant="bare"
                    type="button"
                    onClick={() => setShowAll(open => !open)}
                    className="mt-sm flex items-center gap-xs text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                    <ChevronDown size={13} className={showAll ? 'rotate-180 transition-transform' : 'transition-transform'} />
                    {showAll ? 'Show fewer' : `Show all ${sources.length}`}
                </Button>
            )}
        </section>
    );
}
