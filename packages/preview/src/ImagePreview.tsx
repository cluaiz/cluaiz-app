import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { IconButton } from '@cluaiz/ui/button';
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

    const handleZoomIn = useCallback(() => setZoom((prev) => Math.min(Number((prev * 1.2).toFixed(2)), 6)), []);
    const handleZoomOut = useCallback(() => setZoom((prev) => Math.max(Number((prev / 1.2).toFixed(2)), 0.2)), []);
    const handleResetZoom = useCallback(() => setZoom(1), []);

    useEffect(() => { setZoom(1); }, [filePath, fileName]);

    // Plain wheel scrolls the page normally; Ctrl+Wheel (or trackpad pinch) zooms the image.
    useEffect(() => {
        if (!viewportEl) return;
        const onWheel = (event: WheelEvent) => {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            event.stopPropagation();
            const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
            setZoom((prev) => Math.min(6, Math.max(0.2, Number((prev * factor).toFixed(3)))));
        };
        viewportEl.addEventListener('wheel', onWheel, { passive: false });
        return () => viewportEl.removeEventListener('wheel', onWheel);
    }, [viewportEl]);

    const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
    const [dragging, setDragging] = useState(false);
    const onMouseDownPan = (e: React.MouseEvent<HTMLDivElement>) => {
        if (zoom <= 1 || e.button !== 0 || !viewportEl) return;
        dragRef.current = { x: e.clientX, y: e.clientY, left: viewportEl.scrollLeft, top: viewportEl.scrollTop };
        setDragging(true);
    };
    const onMouseMovePan = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!dragRef.current || !viewportEl) return;
        viewportEl.scrollLeft = dragRef.current.left - (e.clientX - dragRef.current.x);
        viewportEl.scrollTop = dragRef.current.top - (e.clientY - dragRef.current.y);
    };
    const stopPan = () => { dragRef.current = null; setDragging(false); };

    const fitScale = useMemo(() => {
        if (!imageDimensions || containerSize.width <= 0 || containerSize.height <= 0) return 1;
        const availW = Math.max(containerSize.width - 32, 100);
        const availH = Math.max(containerSize.height - 32, 100);
        return Math.min(availW / imageDimensions.width, availH / imageDimensions.height, 1);
    }, [imageDimensions, containerSize]);

    const displayWidth = imageDimensions ? Math.round(imageDimensions.width * fitScale * zoom) : undefined;
    const displayHeight = imageDimensions ? Math.round(imageDimensions.height * fitScale * zoom) : undefined;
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
                onMouseDown={onMouseDownPan}
                onMouseMove={onMouseMovePan}
                onMouseUp={stopPan}
                onMouseLeave={stopPan}
                className={`custom-scrollbar relative min-h-0 w-full flex-1 overflow-auto p-md select-none ${zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
            >
                {isLoading && !loadedUri ? (
                    <div className="flex min-h-full min-w-full flex-col items-center justify-center gap-sm text-[var(--text-muted)]">
                        <Lucide.Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="text-xs">Loading image...</span>
                    </div>
                ) : (
                    <div className="flex min-h-full min-w-full">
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
