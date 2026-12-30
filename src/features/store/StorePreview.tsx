import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ChevronLeft, ChevronRight, ExternalLink, Play } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import type { PackagePreview, PreviewImage } from '../../api/catalogue/tools';
import { openSite } from '../sources/openSite';
import { lessMotion } from './StoreSlides';

/** A smaller one is no picture of a package but a mark that counts visits */
const SMALLEST_PX = 64;
const VIDEO = 'video';
const watchOnline = (changed: () => void) => {
    window.addEventListener('online', changed); window.addEventListener('offline', changed);
    return () => { window.removeEventListener('online', changed); window.removeEventListener('offline', changed); };
};
const useOnline = () => useSyncExternalStore(watchOnline, () => navigator.onLine);

/** A picture from its author's host: that host is not told which page asked. `onFail`: it cannot be loaded, or is no picture. */
export function PreviewPicture({ url, alt = '', onFail }: { url: string; alt?: string; onFail: () => void }) {
    const [ready, setReady] = useState(false);
    return <img src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} data-waiting={!ready || undefined} onError={onFail}
        onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => { if (Math.min(naturalWidth, naturalHeight) < SMALLEST_PX) onFail(); else setReady(true); }} />;
}

/**
 * A package's video and pictures in one row; a click opens them large. A picture that cannot be loaded leaves the row and is
 * tried again when the computer is online again. YouTube is asked for nothing before a person presses play.
 */
export function StorePreview({ name, preview }: { name: string; preview?: PackagePreview }) {
    const [failed, setFailed] = useState<string[]>([]), [open, setOpen] = useState<string | null>(null), online = useOnline();
    useEffect(() => { if (online) setFailed([]); }, [online]);
    const images = preview?.images.filter(image => !failed.includes(image.url)) ?? [], video = preview?.video;
    const fail = (url: string) => setFailed(now => now.includes(url) ? now : [...now, url]);
    if (!images.length && !video) return null;
    return <section className="store-preview" aria-label="Preview">
        <ul>
            {video && <li><Button variant="bare" className="store-preview-tile store-preview-video" aria-label={`Play the video of ${name}, from YouTube`} onClick={() => setOpen(VIDEO)}><PlayMark /></Button></li>}
            {images.map(image => <li key={image.url}><Button variant="bare" className="store-preview-tile" aria-label={`Show large: ${image.text}`} onClick={() => setOpen(image.url)}>
                <PreviewPicture url={image.url} onFail={() => fail(image.url)} /></Button></li>)}
        </ul>
        {open && <Viewer name={name} images={images} video={video} first={open} online={online} onFail={fail} onClose={() => setOpen(null)} />}
    </section>;
}
const PlayMark = () => <><span className="store-preview-play"><Play size={24} aria-hidden="true" /></span><span>Play video</span><span className="store-quiet">From YouTube</span></>;

/** The large view: a row with snap points, so a finger moves it; arrow keys, Home and End move it too */
function Viewer({ name, images, video, first, online, onFail, onClose }: { name: string; images: PreviewImage[]; video?: string; first: string; online: boolean; onFail: (url: string) => void; onClose: () => void }) {
    const keys = [...(video ? [VIDEO] : []), ...images.map(image => image.url)], count = keys.length;
    const row = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), settled = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [at, setAt] = useState(Math.max(0, keys.indexOf(first))), aim = useRef(at), [playing, setPlaying] = useState(first === VIDEO);
    const shown = Math.min(at, count - 1), image = images.find(entry => entry.url === keys[shown]);
    const show = useCallback((to: number) => {
        const element = row.current, target = (to + count) % count;
        element?.scrollTo({ left: target * element.clientWidth, behavior: lessMotion() || Math.abs(target - aim.current) > 1 ? 'auto' : 'smooth' });
        aim.current = target;
    }, [count]);
    // It opens at what was pressed, and another width of the window keeps what is shown. Another height is no reason to move: a text of
    // another length under the picture changes it in the middle of a swipe, and the picture jumped back
    useLayoutEffect(() => {
        const element = row.current;
        if (!element) return;
        let width = 0;
        const place = () => { if (element.clientWidth === width) return; width = element.clientWidth; element.scrollLeft = aim.current * width; }, watch = new ResizeObserver(place);
        place();
        watch.observe(element);
        return () => { watch.disconnect(); clearTimeout(settled.current); };
    }, []);
    // A dead picture can be found only now and leave the row: what is shown stays, also when the dead one stood before it
    const held = useRef(keys[shown]), order = keys.join('\n');
    useLayoutEffect(() => {
        const place = keys.indexOf(held.current), to = place < 0 ? Math.min(aim.current, count - 1) : place;
        held.current = keys[to];
        if (to === aim.current) return;
        aim.current = to;
        setAt(to);
        if (row.current) row.current.scrollLeft = to * row.current.clientWidth;
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `order` is the keys as one text
    }, [order]);
    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            const to = { ArrowLeft: aim.current - 1, ArrowRight: aim.current + 1, Home: 0, End: count - 1 }[event.key];
            if (to === undefined) return;
            event.preventDefault();
            show(to);
        };
        document.addEventListener('keydown', press);
        return () => document.removeEventListener('keydown', press);
    }, [show, count]);
    const scrolled = ({ scrollLeft, clientWidth }: HTMLElement) => {
        if (!clientWidth) return;
        const now = Math.min(count - 1, Math.round(scrollLeft / clientWidth));
        if (now !== at) { setAt(now); setPlaying(false); held.current = keys[now]; }
        clearTimeout(settled.current);
        settled.current = setTimeout(() => { aim.current = now; }, 150);
    };
    return <Dialog open size="full" title={name} onClose={onClose} initialFocus={next}>
        <div className="store-viewer">
            <div ref={row} className="store-viewer-row" tabIndex={-1} onScroll={event => scrolled(event.currentTarget)}>
                {keys.map((key, index) => <div key={key} className="store-viewer-slide" inert={index !== shown}>
                    {key !== VIDEO ? Math.abs(index - shown) < 2 && <PreviewPicture url={key} alt={images.find(entry => entry.url === key)?.text} onFail={() => onFail(key)} />
                        : !online ? <p role="status">You are offline. The video plays when the internet is back.</p>
                        : playing && index === shown ? <iframe src={`https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0&playsinline=1`} title={`Video of ${name}`}
                            allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" />
                        : <Button variant="bare" className="store-preview-tile store-preview-video" aria-label={`Play the video of ${name}, from YouTube`} onClick={() => setPlaying(true)}><PlayMark /></Button>}
                </div>)}
            </div>
            <div className="store-viewer-bar">
                {count > 1 && <IconButton aria-label="Previous" onClick={() => show(aim.current - 1)}><ChevronLeft aria-hidden="true" /></IconButton>}
                <div className="store-viewer-text" aria-live="polite">
                    {image ? <p>{image.text}</p> : <Button size="sm" variant="secondary" onClick={() => { onClose(); openSite(`https://www.youtube.com/watch?v=${video}`); }}><ExternalLink size={14} aria-hidden="true" /> Open on YouTube</Button>}
                    {count > 1 && <p className="store-quiet">{shown + 1} of {count}</p>}
                </div>
                {count > 1 && <IconButton ref={next} aria-label="Next" onClick={() => show(aim.current + 1)}><ChevronRight aria-hidden="true" /></IconButton>}
            </div>
        </div>
    </Dialog>;
}
