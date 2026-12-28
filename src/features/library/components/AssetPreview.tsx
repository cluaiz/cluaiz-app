import React, { useEffect, useRef, useState, type RefObject } from 'react';
import { FileIcon } from 'react-material-icon-theme';
import { inTurn, type Glance } from '../cardPreview';
import { kindWord } from '../libraryList';
import type { LibraryAsset } from '../types';

/** The width a page is drawn at before it is made small, and how many are drawn at once: each is a frame of its own */
const PAGE_WIDTH = 1024, FRAMES = 16;
let frames = 0;

/** Whether an element is on the screen or close to it. */
function useNear(place: RefObject<HTMLElement | null>): boolean {
    const [near, setNear] = useState(false);
    useEffect(() => {
        if (!place.current) return;
        const seen = new IntersectionObserver(entries => setNear(entries.at(-1)!.isIntersecting), { rootMargin: '200px' });
        seen.observe(place.current);
        return () => seen.disconnect();
    }, [place]);
    return near;
}

/** The kind of a file as a drawing of its type and a word. */
const KindArt: React.FC<{ asset: LibraryAsset }> = ({ asset }) => <span className="flex h-full w-full flex-col items-center justify-center gap-sm text-sm font-medium text-[var(--text-secondary)]">
    <FileIcon fileName={asset.name} fileExtension={asset.extension || 'file'} size={56} />{kindWord(asset)}
</span>;

/** The content of a card: the picture, the page as it stands, the first lines of a text, or the kind of the file. It is read when the card
 *  comes near the screen, and a page is taken off again when it is far away. */
export const AssetPreview: React.FC<{ asset: LibraryAsset }> = ({ asset }) => {
    const place = useRef<HTMLDivElement>(null), near = useNear(place);
    // The list is made again now and then with new functions for the same content, which must not be read again
    const content = `${asset.id}\n${asset.item?.version ?? ''}`, reader = useRef(asset);
    reader.current = asset;
    const [read, setRead] = useState<{ of: string; picture?: string; glance?: Glance; failed?: boolean }>();
    const now = read?.of === content ? read : undefined, wanted = near && !now;
    useEffect(() => {
        if (!wanted) return;
        const { thumb, glance } = reader.current;
        let here = true;
        const keep = (found: Omit<NonNullable<typeof read>, 'of'>) => { if (here) setRead({ of: content, ...found }); else if (found.picture) URL.revokeObjectURL(found.picture); };
        if (thumb) inTurn(thumb, () => here).then(picture => { if (picture) keep({ picture }); }, () => keep({ failed: true }));
        else if (glance) inTurn(glance, () => here).then(found => { if (found) keep({ glance: found }); }, () => keep({ failed: true }));
        return () => { here = false; };
    }, [wanted, content]);
    const { picture } = read ?? {};
    useEffect(() => () => { if (picture) URL.revokeObjectURL(picture); }, [picture]);

    const source = asset.category === 'media' && asset.previewUrl || now?.picture, drawing = asset.item?.type === 'drawing' || asset.extension === 'svg';
    const look = now?.glance;
    return <div ref={place} className="h-full w-full">
        {source && !now?.failed ? <img src={source} alt={asset.name} onError={() => setRead({ of: content, failed: true })}
            className={`h-full w-full ${drawing ? 'bg-white object-contain p-sm' : 'object-cover'}`} />
            : look && 'page' in look ? <PageLookView look={look.page} near={near} asset={asset} />
                : look?.lines.length ? <Words lines={look.lines} /> : <KindArt asset={asset} />}
    </div>;
};

/** The first lines of a text, small, as on a sheet. */
const Words: React.FC<{ lines: { text: string; heading?: boolean }[] }> = ({ lines }) => <div data-card-words className="flex h-full flex-col gap-xs overflow-hidden p-lg text-xs leading-relaxed text-[var(--text-secondary)] [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
    {lines.map(({ text, heading }, at) => <p key={at} className={`shrink-0 truncate ${heading ? 'text-sm font-semibold text-[var(--text-primary)]' : ''}`}>{text}</p>)}
</div>;

function PageLookView({ look: { still, title, lines }, near, asset }: { look: Extract<Glance, { page: unknown }>['page']; near: boolean; asset: LibraryAsset }) {
    const place = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0), [drawn, setDrawn] = useState(false), [loaded, setLoaded] = useState(false);
    useEffect(() => {
        if (!near || !still || frames >= FRAMES) return;
        frames++; setDrawn(true);
        const sized = new ResizeObserver(([{ contentRect }]) => setWidth(contentRect.width));
        sized.observe(place.current!);
        return () => { frames--; setDrawn(false); setLoaded(false); sized.disconnect(); };
    }, [near, still]);
    // One line alone would say what the name says already
    const words = title && title !== lines[0] ? [title, ...lines] : lines, framed = drawn && width > 0;
    return <div ref={place} className="relative h-full w-full">
        {!(framed && loaded) && (words.length > 1 ? <Words lines={words.map((text, at) => ({ text, heading: at === 0 }))} /> : <KindArt asset={asset} />)}
        {framed && <iframe title={`How ${asset.name} looks`} sandbox="" srcDoc={still} scrolling="no" tabIndex={-1} aria-hidden="true" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} data-drawn={loaded || undefined}
            className={`pointer-events-none absolute left-0 top-0 block origin-top-left border-0 bg-white ${loaded ? '' : 'invisible'}`} style={{ width: PAGE_WIDTH, height: PAGE_WIDTH * 0.625, transform: `scale(${width / PAGE_WIDTH})` }} />}
    </div>;
}
