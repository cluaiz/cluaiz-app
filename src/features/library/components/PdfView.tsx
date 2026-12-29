import React, { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Lucide } from '@cluaiz/ui/icon';
import { openPdf, type PDFDocumentProxy } from '../pdfFile';
import { ContentSkeleton } from './ContentSkeleton';

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
/** Of a page at 100%, in px; a narrower place makes it smaller */
const PAGE_WIDTH = 900;
/** More dots than this in one picture are refused by some browsers */
const MOST_DOTS = 16_000_000;

/** The pages of a PDF, one under the other. Only those near the screen are drawn. */
export default function PdfView({ read, name, onError }: { read: () => Promise<Uint8Array>; name: string; onError: (error: unknown) => void }) {
    const [pdf, setPdf] = useState<PDFDocumentProxy>(), [shape, setShape] = useState(1.414);
    const [zoom, setZoom] = useState(1), [width, setWidth] = useState(0), [now, setNow] = useState(1);
    const place = useRef<HTMLDivElement>(null), given = useRef({ read, onError });
    given.current = { read, onError };
    useEffect(() => {
        let here = true, task: ReturnType<typeof openPdf> | undefined;
        void (async () => {
            const bytes = await given.current.read();
            if (!here) return;
            task = openPdf(bytes);
            const found = await task.promise, { width, height } = (await found.getPage(1)).getViewport({ scale: 1 });
            if (here) { setShape(height / width); setPdf(found); }
        })().catch(error => { if (here) given.current.onError(error); });
        return () => { here = false; void task?.destroy(); };
    }, []);
    useEffect(() => {
        if (!place.current) return;
        const sized = new ResizeObserver(([{ contentRect }]) => setWidth(contentRect.width));
        sized.observe(place.current);
        return () => sized.disconnect();
    }, []);
    const seen = () => {
        const box = place.current!.getBoundingClientRect();
        const page = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest<HTMLElement>('[data-page]');
        if (page) setNow(Number(page.dataset.page));
    };
    const step = (by: number) => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + by]);
    const sheet = Math.round(Math.min(width, PAGE_WIDTH) * zoom);
    return <div className="relative flex min-h-0 flex-1 flex-col">
        {!pdf && <div className="absolute inset-0 z-10 flex"><ContentSkeleton shape="pdf" label="Loading the pages" /></div>}
        <div ref={place} role="document" aria-label={name} tabIndex={0} onScroll={seen} className="min-h-0 flex-1 overflow-auto bg-[var(--bg-secondary)] p-md outline-none custom-scrollbar" data-pdf-pages={pdf?.numPages}>
            {pdf && width > 0 && <div className="mx-auto flex w-max flex-col gap-md">
                {Array.from({ length: pdf.numPages }, (_, at) => <Page key={at} pdf={pdf} number={at + 1} width={sheet} shape={shape} />)}
            </div>}
        </div>
        {pdf && <div className="absolute bottom-sm right-sm z-10 flex h-8 items-center gap-xs rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-xs shadow-[var(--shadow-sm)]">
            <span role="status" className="px-xs text-xs tabular-nums text-[var(--text-secondary)]">{now} / {pdf.numPages}</span>
            <IconButton size="xs" aria-label="Zoom out" title="Zoom out" disabled={zoom === ZOOMS[0]} onClick={() => step(-1)}><Lucide.ZoomOut aria-hidden="true" /></IconButton>
            <Button type="button" size="sm" variant="ghost" title="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button>
            <IconButton size="xs" aria-label="Zoom in" title="Zoom in" disabled={zoom === ZOOMS.at(-1)} onClick={() => step(1)}><Lucide.ZoomIn aria-hidden="true" /></IconButton>
        </div>}
    </div>;
}

function Page({ pdf, number, width, shape }: { pdf: PDFDocumentProxy; number: number; width: number; shape: number }) {
    const place = useRef<HTMLDivElement>(null), [near, setNear] = useState(false), [own, setOwn] = useState(shape), [failed, setFailed] = useState(false);
    useEffect(() => {
        const seen = new IntersectionObserver(entries => setNear(entries.at(-1)!.isIntersecting), { root: place.current!.closest('[data-pdf-pages]'), rootMargin: '100% 0px' });
        seen.observe(place.current!);
        return () => seen.disconnect();
    }, []);
    useEffect(() => { if (!near) place.current!.replaceChildren(); }, [near]);
    useEffect(() => {
        if (!near) return;
        let here = true, stop: (() => void) | undefined;
        // While the window is made wider the last picture is stretched, and drawn anew at the end
        const soon = setTimeout(() => void (async () => {
            const page = await pdf.getPage(number), size = page.getViewport({ scale: 1 });
            if (!here) return;
            setOwn(size.height / size.width);
            const wanted = width * Math.max(devicePixelRatio, 1) / size.width, scale = Math.min(wanted, Math.sqrt(MOST_DOTS / (size.width * size.height)));
            const viewport = page.getViewport({ scale }), canvas = document.createElement('canvas');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            canvas.className = 'block h-full w-full';
            const drawing = page.render({ canvas, viewport });
            stop = () => drawing.cancel();
            await drawing.promise;
            if (here) { place.current?.replaceChildren(canvas); setFailed(false); }
        })().catch(() => { if (here) setFailed(true); }), place.current!.firstChild ? 150 : 0);
        return () => { here = false; clearTimeout(soon); stop?.(); };
    }, [near, pdf, number, width]);
    return <div data-page={number} role="img" aria-label={`Page ${number}`} className="relative overflow-hidden border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-[var(--shadow-sm)]" style={{ width, height: Math.round(width * own) }}>
        <div ref={place} className="h-full w-full" />
        {failed && <p className="absolute inset-0 flex items-center justify-center text-sm text-[var(--text-muted)]">This page could not be drawn</p>}
    </div>;
}
