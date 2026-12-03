import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { WorkItemIcon } from '../components/WorkItemIcon';
import { WorkPdfThumbnail } from '../components/WorkPdfThumbnail';
import { type DiskEntry, extOf, isPreviewable, readBlob } from './diskApi';

const PREVIEW_MAX = 8 * 1048576;

function canPreviewMedia(name: string) {
    return isPreviewable(name) && (extOf(name) !== 'pdf' || navigator.pdfViewerEnabled === true);
}

/** Images and the first PDF page use thumbnails. Other types use IDE icons. */
export function DiskFilePreview({ entry, compact = false, iconSize = 48 }: { entry: DiskEntry; compact?: boolean; iconSize?: number }) {
    const container = useRef<HTMLDivElement>(null);
    const inView = useInView(container, { once: true });
    const [url, setUrl] = useState<string | null>(null);
    const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
    const [unavailable, setUnavailable] = useState<string | null>(null);
    useEffect(() => {
        if (!inView) return;
        const stop = new AbortController();
        let made: string | null = null;
        setUrl(null);
        setUnavailable(null);
        const onError = () => { if (!stop.signal.aborted) setUnavailable('Preview unavailable'); };
        if (canPreviewMedia(entry.name) && entry.length <= PREVIEW_MAX) {
            readBlob(entry.path, stop.signal).then((blob) => {
                if (stop.signal.aborted) return;
                made = URL.createObjectURL(blob);
                setUrl(made);
            }).catch(onError);
        } else {
            setUnavailable(canPreviewMedia(entry.name) ? 'Open to view large file' : 'Open file');
        }
        return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
    }, [entry.path, entry.name, entry.length, entry.modified, inView]);
    const box = `${compact ? 'h-full bg-[var(--bg-primary)]' : 'h-full min-h-20'} w-full overflow-hidden`;
    const ready = url !== null && renderedUrl === url;
    return <div ref={container} className={`${box} relative`}>
        {!ready && <div className="absolute inset-0 grid place-items-center" data-preview-fallback
            title={unavailable ?? (canPreviewMedia(entry.name) ? 'Loading preview…' : 'Open file')}>
            <WorkItemIcon name={entry.name} size={compact ? 24 : iconSize} />
        </div>}
        {url && extOf(entry.name) !== 'pdf' && <img src={url} alt=""
            className={`absolute inset-0 h-full w-full ${ready ? '' : 'opacity-0'} ${compact ? 'object-cover' : 'object-contain'}`}
            onLoad={() => setRenderedUrl(url)} onError={() => { setUrl(null); setUnavailable('Preview unavailable'); }} />}
        {url && extOf(entry.name) === 'pdf' && <WorkPdfThumbnail name={entry.name} url={url} ready={ready}
            onLoad={() => setRenderedUrl(url)} onError={() => { setUrl(null); setUnavailable('Preview unavailable'); }} />}
    </div>;
}
