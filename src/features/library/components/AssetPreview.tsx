import React, { useEffect, useRef, useState, type RefObject } from 'react';
import { FileIcon } from 'react-material-icon-theme';
import { Skeleton } from '@cluaiz/ui/feedback';
import { CepError } from '../../../api/client/cep';
import { inTurn, type Glance } from '../cardPreview';
import { kindWord } from '../libraryList';
import type { LibraryAsset } from '../types';
import { useArtifactItems } from '../../../store/library/useArtifactItems';
import { keptPreview, keepPreview, type Preview } from '../previewCache';

/** The width a page is drawn at before it is made small, and how many are drawn at once: each is a frame of its own */
const PAGE_WIDTH = 1024, FRAMES = 16;
/** A card that could not ask the Engine asks again after these pauses */
const AGAIN_MS = [1500, 6000, 20_000];
let frames = 0;

/** Whether an element is on the screen or close to it. */
export function useNear(place: RefObject<HTMLElement | null>): boolean {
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
const KindArt: React.FC<{ asset: LibraryAsset; note?: string; small?: boolean }> = ({ asset, note, small }) => <span className="flex h-full w-full flex-col items-center justify-center gap-sm text-sm font-medium text-[var(--text-secondary)]">
    <FileIcon fileName={asset.name} fileExtension={asset.extension || 'file'} size={small ? 96 : 56} />{!small && kindWord(asset)}
    {note && !small && <span className="text-xs font-normal text-[var(--text-muted)]">{note}</span>}
</span>;

/** The content of a card: the picture, the page as it stands, the first lines of a text, or the kind of the file. It is read when the card
 *  comes near the screen, and a page is taken off again when it is far away. `small`: beside a name that says the kind already, so the picture of the kind has no words. */
export const AssetPreview: React.FC<{ asset: LibraryAsset; small?: boolean }> = ({ asset, small }) => {
    const place = useRef<HTMLDivElement>(null), near = useNear(place);
    // The list is made again now and then with new functions for the same content, which must not be read again
    const content = `${asset.id}\n${asset.item?.version ?? ''}`, reader = useRef(asset);
    reader.current = asset;
    const [read, setRead] = useState<Preview & { of: string }>();
    const now = read?.of === content ? read : keptPreview(content), wanted = near && !now;
    const [tries, setTries] = useState(0);
    useEffect(() => {
        if (!wanted) return;
        const { thumb, glance } = reader.current, { epoch } = useArtifactItems.getState();
        let here = true;
        const { size } = reader.current;
        // Kept also when the card is gone already: the next one has it at once
        const keep = (found: Preview) => { if (!found.failed) keepPreview(content, found, size, epoch); if (here) setRead({ of: content, ...found }); };
        let again: ReturnType<typeof setTimeout> | undefined;
        const fail = (reason: unknown) => {
            // An answer of the Engine is an answer; a connection that was busy or cut is asked again
            if (reason instanceof CepError || tries === AGAIN_MS.length) keep({ failed: true, unread: true });
            else if (here) again = setTimeout(() => setTries(tries + 1), AGAIN_MS[tries]);
        };
        if (thumb) inTurn(thumb, () => here).then(picture => { if (picture) keep({ picture }); }, fail);
        else if (glance) inTurn(glance, () => here).then(found => { if (found) keep({ glance: found }); }, fail);
        return () => { here = false; clearTimeout(again); };
    }, [wanted, content, tries]);

    const source = asset.category === 'media' && asset.previewUrl || now?.picture, drawing = asset.item?.type === 'drawing' || asset.extension === 'svg';
    const look = now?.glance;
    return <div ref={place} className="h-full w-full">
        {source && !now?.failed ? <img src={source} alt={asset.name} onError={() => setRead({ of: content, failed: true })}
            className={`h-full w-full ${drawing ? 'bg-white object-contain p-sm' : 'object-cover'}`} />
            : look && 'page' in look ? <PageLookView look={look.page} near={near} asset={asset} small={small} />
                : look && 'rows' in look ? look.rows.length ? <Rows rows={look.rows} /> : <KindArt asset={asset} small={small} />
                : look?.lines.length ? <Words lines={look.lines} />
                : !now && (asset.thumb || asset.glance) ? <div data-card-reading className="h-full w-full"><Skeleton className="h-full w-full rounded-none" /></div>
                : <KindArt asset={asset} small={small} note={now?.unread ? 'The preview could not be read' : undefined} />}
    </div>;
};

/** The first lines of a text, small, as on a sheet. */
const Words: React.FC<{ lines: { text: string; heading?: boolean }[] }> = ({ lines }) => <div data-card-words className="flex h-full flex-col gap-xs overflow-hidden p-lg text-xs leading-relaxed text-[var(--text-secondary)] [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
    {lines.map(({ text, heading }, at) => <p key={at} className={`shrink-0 truncate ${heading ? 'text-sm font-semibold text-[var(--text-primary)]' : ''}`}>{text}</p>)}
</div>;

/** The first rows of a table; the first one has the names of the columns. */
const Rows: React.FC<{ rows: string[][] }> = ({ rows }) => {
    const columns = Math.max(...rows.map(row => row.length));
    return <div data-card-rows className="h-full overflow-hidden p-md [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
        <table className="w-full table-fixed border-collapse text-left text-xs text-[var(--text-secondary)]"><tbody>
            {rows.map((row, at) => <tr key={at} className={at ? '' : 'font-semibold text-[var(--text-primary)]'}>
                {Array.from({ length: columns }, (_, cell) => <td key={cell} className="truncate border-b border-[var(--border-color)] px-xs py-1">{row[cell]}</td>)}
            </tr>)}
        </tbody></table>
    </div>;
};

function PageLookView({ look: { still, title, lines }, near, asset, small }: { look: Extract<Glance, { page: unknown }>['page']; near: boolean; asset: LibraryAsset; small?: boolean }) {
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
        {!(framed && loaded) && (words.length > 1 ? <Words lines={words.map((text, at) => ({ text, heading: at === 0 }))} /> : <KindArt asset={asset} small={small} />)}
        {framed && <iframe title={`How ${asset.name} looks`} sandbox="" srcDoc={still} scrolling="no" tabIndex={-1} aria-hidden="true" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} data-drawn={loaded || undefined}
            className={`pointer-events-none absolute left-0 top-0 block origin-top-left border-0 bg-white ${loaded ? '' : 'invisible'}`} style={{ width: PAGE_WIDTH, height: PAGE_WIDTH * 0.625, transform: `scale(${width / PAGE_WIDTH})` }} />}
    </div>;
}
