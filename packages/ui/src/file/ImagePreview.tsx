import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import * as Lucide from '../icon/lucide';
import { IconButton } from '../button';
import { PreviewShell } from './PreviewShell';
import {
    defaultResolveMedia,
    defaultResolveMediaSync,
    type MediaResolver,
    type PreviewHeaderOptions,
} from './types';

export interface ImagePreviewProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    content: string;
    rootPath?: string;
    onChangeContent?: (newContent: string) => void;
    resolver?: MediaResolver;
}

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 20;

export const ImagePreview: React.FC<ImagePreviewProps> = ({
    filePath,
    fileName,
    content,
    rootPath,
    onChangeContent,
    resolver,
    showHeader,
    hideHeader = false,
    headerTitle,
    headerMeta,
    headerLeft,
    headerActions,
    showFullscreen,
    showPopup,
    onPopupClose,
    showDownload,
    onDownload,
    onOpenPopup,
}) => {
    const resolveSync = resolver?.resolveSync ?? defaultResolveMediaSync;
    const resolveAsync = resolver?.resolve ?? defaultResolveMedia;

    const [zoom, setZoom] = useState(1);
    const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
    const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
    const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

    const isSvg = fileName.toLowerCase().endsWith('.svg');

    const syncUri = useMemo(() => {
        if (isSvg && (content?.trim().startsWith('<svg') || content?.trim().startsWith('<?xml'))) {
            return `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
        }
        return resolveSync(rootPath, filePath, content);
    }, [rootPath, filePath, content, isSvg, resolveSync]);

    const [loadedUri, setLoadedUri] = useState<string>(syncUri);
    const [isLoading, setIsLoading] = useState<boolean>(!syncUri);
    const [hasError, setHasError] = useState<boolean>(false);

    useEffect(() => {
        if (!viewportEl) return;
        const updateSize = () => {
            if (viewportEl.clientWidth > 0 && viewportEl.clientHeight > 0) {
                setContainerSize({ width: viewportEl.clientWidth, height: viewportEl.clientHeight });
            }
        };
        updateSize();
        const ro = new ResizeObserver(updateSize);
        ro.observe(viewportEl);
        return () => ro.disconnect();
    }, [viewportEl]);

    useEffect(() => {
        let isMounted = true;
        if (syncUri) {
            setLoadedUri(syncUri);
            setIsLoading(false);
            setHasError(false);
            return;
        }
        setIsLoading(true);
        setHasError(false);
        resolveAsync(rootPath, filePath, content)
            .then((url) => {
                if (!isMounted) return;
                if (url) {
                    setLoadedUri(url);
                    if (url.startsWith('data:')) onChangeContent?.(url);
                } else {
                    setHasError(true);
                }
            })
            .catch(() => { if (isMounted) setHasError(true); })
            .finally(() => { if (isMounted) setIsLoading(false); });
        return () => { isMounted = false; };
    }, [rootPath, filePath, content, syncUri, onChangeContent, resolveAsync]);

    // The picture is drawn at its fitted size, centred, then moved by `offset` and scaled by `zoom` around its centre.
    // The wheel zooms (with or without Ctrl) at the pointer: the point under the pointer stays under it. A drag moves
    // the picture at any zoom. The viewer carries `data-own-zoom`, so the App's own zoom (Ctrl + wheel, Ctrl + "+" / "-"
    // / "0", src/core/appZoom.ts) leaves the window alone while the pointer is on the picture; those keys zoom the
    // picture instead.
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const view = useRef({ zoom: 1, offset: { x: 0, y: 0 } });
    view.current = { zoom, offset };
    const zoomAt = useCallback((next: number, clientX?: number, clientY?: number) => {
        const { zoom: was, offset: at } = view.current;
        const to = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(next.toFixed(3))));
        if (to === was) return;
        let point = { x: 0, y: 0 };
        if (viewportEl && clientX !== undefined && clientY !== undefined) {
            const box = viewportEl.getBoundingClientRect();
            point = { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 };
        }
        // The picture's point under the pointer: (point - offset) / was. Keep it there after the zoom.
        const moved = { x: point.x - (point.x - at.x) * (to / was), y: point.y - (point.y - at.y) * (to / was) };
        setZoom(to);
        setOffset(to === 1 && clientX === undefined ? { x: 0, y: 0 } : moved);
    }, [viewportEl]);
    const handleZoomIn = useCallback(() => zoomAt(view.current.zoom * 1.2), [zoomAt]);
    const handleZoomOut = useCallback(() => zoomAt(view.current.zoom / 1.2), [zoomAt]);
    const handleResetZoom = useCallback(() => { setZoom(1); setOffset({ x: 0, y: 0 }); }, []);

    useEffect(() => { setZoom(1); setOffset({ x: 0, y: 0 }); }, [filePath, fileName]);

    useEffect(() => {
        if (!viewportEl) return;
        const onWheel = (event: WheelEvent) => {
            event.preventDefault();
            event.stopPropagation();
            // A mouse wheel notch is about 100; a trackpad sends small steps, so the step follows the distance
            const factor = Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.0015);
            zoomAt(view.current.zoom * factor, event.clientX, event.clientY);
        };
        viewportEl.addEventListener('wheel', onWheel, { passive: false });
        return () => viewportEl.removeEventListener('wheel', onWheel);
    }, [viewportEl, zoomAt]);

    // Ctrl + "+" / "-" / "0" while the pointer is on the picture zoom the picture (appZoom skips them here)
    useEffect(() => {
        if (!viewportEl) return;
        let over = false;
        const enter = () => { over = true; };
        const leave = () => { over = false; };
        const onKey = (event: KeyboardEvent) => {
            if (!over || !(event.ctrlKey || event.metaKey) || event.altKey) return;
            if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') { event.preventDefault(); zoomAt(view.current.zoom * 1.2); }
            else if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') { event.preventDefault(); zoomAt(view.current.zoom / 1.2); }
            else if (event.key === '0' || event.code === 'Numpad0') { event.preventDefault(); setZoom(1); setOffset({ x: 0, y: 0 }); }
        };
        viewportEl.addEventListener('pointerenter', enter);
        viewportEl.addEventListener('pointerleave', leave);
        window.addEventListener('keydown', onKey);
        return () => {
            viewportEl.removeEventListener('pointerenter', enter);
            viewportEl.removeEventListener('pointerleave', leave);
            window.removeEventListener('keydown', onKey);
        };
    }, [viewportEl, zoomAt]);

    const dragRef = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
    const [dragging, setDragging] = useState(false);
    const touches = useRef(new Map<number, { x: number; y: number }>());
    const onPointerDownPan = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (e.pointerType === 'touch') touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dragRef.current = { x: e.clientX, y: e.clientY, from: view.current.offset };
        setDragging(true);
    };
    const onPointerMovePan = (e: React.PointerEvent<HTMLDivElement>) => {
        const old = touches.current.get(e.pointerId);
        if (old) {
            const other = [...touches.current.values()].find(point => point !== old);
            touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (other) {
                const distance = Math.hypot(old.x - other.x, old.y - other.y);
                const ratio = Math.hypot(e.clientX - other.x, e.clientY - other.y) / distance;
                if (distance) zoomAt(view.current.zoom * ratio, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
                return;
            }
        }
        const drag = dragRef.current;
        if (!drag) return;
        setOffset({ x: drag.from.x + e.clientX - drag.x, y: drag.from.y + e.clientY - drag.y });
    };
    const stopPan = (e: React.PointerEvent<HTMLDivElement>) => { touches.current.delete(e.pointerId); dragRef.current = null; setDragging(false); };

    const fitScale = useMemo(() => {
        if (!imageDimensions || containerSize.width <= 0 || containerSize.height <= 0) return 1;
        const availW = Math.max(containerSize.width - 32, 100);
        // Keep the bottom zoom buttons clear of the fitted image on narrow chat popups.
        const inset = onPopupClose && containerSize.width < 480 ? 96 : 32;
        const availH = Math.max(containerSize.height - inset, 100);
        return Math.min(availW / imageDimensions.width, availH / imageDimensions.height, 1);
    }, [imageDimensions, containerSize, onPopupClose]);

    const displayWidth = imageDimensions ? Math.round(imageDimensions.width * fitScale) : undefined;
    const displayHeight = imageDimensions ? Math.round(imageDimensions.height * fitScale) : undefined;
    const meta = headerMeta ?? (imageDimensions ? `${imageDimensions.width} × ${imageDimensions.height}` : undefined);

    return (
        <PreviewShell
            fileName={fileName}
            headerIcon={<Lucide.FileImage className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
            headerTitle={headerTitle}
            headerMeta={meta}
            headerLeft={headerLeft}
            headerActions={headerActions}
            showHeader={showHeader}
            hideHeader={hideHeader}
            showFullscreen={showFullscreen}
            showPopup={showPopup}
            onPopupClose={onPopupClose}
            showDownload={showDownload}
            onDownload={onDownload}
            onOpenPopup={onOpenPopup}
            downloadUrl={loadedUri || undefined}
            downloadText={isSvg ? content : undefined}
            downloadMimeType={isSvg ? 'image/svg+xml;charset=utf-8' : undefined}
            className="select-none font-sans"
        >
            <div
                ref={setViewportEl}
                data-own-zoom
                aria-label="Picture: the wheel zooms, a drag moves it"
                onPointerDown={onPointerDownPan}
                onPointerMove={onPointerMovePan}
                onPointerUp={stopPan}
                onPointerCancel={stopPan}
                onDoubleClick={handleResetZoom}
                className={`relative min-h-0 w-full flex-1 touch-none overflow-hidden select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
                {isLoading && !loadedUri ? (
                    <div className="flex min-h-full min-w-full flex-col items-center justify-center gap-sm text-[var(--text-muted)]">
                        <Lucide.Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="text-xs">Loading image...</span>
                    </div>
                ) : (
                    <div className="flex h-full w-full">
                        {loadedUri && !hasError ? (
                            <img
                                src={loadedUri}
                                alt={fileName}
                                draggable={false}
                                onLoad={(e) => setImageDimensions({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
                                onError={() => setHasError(true)}
                                style={{
                                    margin: 'auto',
                                    width: displayWidth ? `${displayWidth}px` : undefined,
                                    height: displayHeight ? `${displayHeight}px` : undefined,
                                    maxWidth: displayWidth ? 'none' : '100%',
                                    maxHeight: displayHeight ? 'none' : '100%',
                                    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                                    transformOrigin: 'center',
                                    willChange: 'transform',
                                }}
                                className="block shrink-0 select-none"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-sm p-lg text-sm text-[var(--text-muted)]">
                                <Lucide.FileImage className="h-7 w-7 opacity-40" aria-hidden="true" />
                                <span>{hasError ? 'Failed to decode image' : 'Unable to render image'}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {loadedUri && !hasError && (
                <div className="absolute bottom-sm right-sm z-10 flex h-8 items-center gap-xs rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-xs shadow-[var(--shadow-sm)]">
                    <IconButton size="xs" iconSize={14} onClick={handleZoomOut} aria-label="Zoom out" title="Zoom out">
                        <Lucide.ZoomOut aria-hidden="true" />
                    </IconButton>
                    <button
                        type="button"
                        onClick={handleResetZoom}
                        title="Reset zoom"
                        className="min-w-[40px] cursor-pointer rounded-[var(--radius-sm)] px-1 text-center font-mono text-xs tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
                    >
                        {Math.round(zoom * 100)}%
                    </button>
                    <IconButton size="xs" iconSize={14} onClick={handleZoomIn} aria-label="Zoom in" title="Zoom in">
                        <Lucide.ZoomIn aria-hidden="true" />
                    </IconButton>
                    {zoom !== 1 && (
                        <IconButton size="xs" iconSize={14} onClick={handleResetZoom} aria-label="Reset zoom" title="Reset zoom">
                            <Lucide.RotateCcw aria-hidden="true" />
                        </IconButton>
                    )}
                </div>
            )}
        </PreviewShell>
    );
};
