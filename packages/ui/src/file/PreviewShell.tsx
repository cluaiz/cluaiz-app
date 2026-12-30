import React, { useCallback, useEffect, useState } from 'react';
import * as Lucide from '../icon/lucide';
import { Dialog } from '../overlay';
import { Button, IconButton } from '../button';
import { PreviewHeader } from './PreviewHeader';
import { triggerPreviewDownload, type PreviewHeaderOptions } from './types';

export interface PreviewShellProps extends PreviewHeaderOptions {
    fileName: string;
    headerIcon?: React.ReactNode;
    viewActions?: React.ReactNode;
    footer?: React.ReactNode;
    downloadUrl?: string;
    downloadText?: string;
    downloadMimeType?: string;
    containerRef?: React.Ref<HTMLDivElement>;
    className?: string;
    children: React.ReactNode;
}

/**
 * Shared frame for every @cluaiz/preview viewer:
 * - strict 40px header with optional custom slots
 * - optional fullscreen mode anchored below --overlay-top (App title bar safe)
 * - optional popup modal Dialog (renders children once to avoid duplicate media playback)
 * - optional static download button
 */
export const PreviewShell: React.FC<PreviewShellProps> = ({
    fileName,
    headerIcon,
    headerTitle,
    headerMeta,
    headerLeft,
    headerActions,
    viewActions,
    footer,
    showHeader,
    hideHeader = false,
    showFullscreen = true,
    showPopup = false,
    onPopupClose,
    showDownload = false,
    onDownload,
    onOpenPopup,
    downloadUrl,
    downloadText,
    downloadMimeType,
    containerRef,
    className = '',
    children,
}) => {
    const headerVisible = showHeader !== undefined ? showHeader : !hideHeader;
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isPopupOpen, setIsPopupOpen] = useState(Boolean(onPopupClose));

    useEffect(() => {
        if (!isFullscreen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsFullscreen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isFullscreen]);

    const title = headerTitle || fileName;
    const canDownload = Boolean(onDownload || downloadUrl || (downloadText !== undefined && downloadText.length > 0));
    const downloadVisible = showDownload || Boolean(onDownload);

    const handleDownload = useCallback(() => {
        if (onDownload) {
            onDownload();
            return;
        }
        triggerPreviewDownload(fileName, downloadUrl, downloadText, downloadMimeType);
    }, [onDownload, fileName, downloadUrl, downloadText, downloadMimeType]);

    const handleOpenPopup = useCallback(() => {
        if (onOpenPopup) {
            onOpenPopup();
            return;
        }
        setIsFullscreen(false);
        setIsPopupOpen(true);
    }, [onOpenPopup]);

    const toggleFullscreen = useCallback(() => {
        setIsFullscreen((prev) => !prev);
    }, []);

    const rootClass = isFullscreen
        ? `fixed inset-x-0 bottom-0 z-[var(--z-overlay)] flex flex-col overflow-hidden border-t border-[var(--border-color)] bg-[var(--bg-primary)] ${className}`
        : `relative flex h-full w-full flex-col overflow-hidden bg-[var(--bg-primary)] ${className}`;

    return (
        <>
            {!onPopupClose && <div
                ref={containerRef}
                style={isFullscreen ? { top: 'var(--overlay-top, 0px)' } : undefined}
                className={rootClass}
            >
                {headerVisible && (
                    <PreviewHeader
                        icon={headerIcon}
                        title={title}
                        meta={headerMeta}
                        leftSlot={headerLeft}
                        viewActions={viewActions}
                        customActions={headerActions}
                        showDownload={downloadVisible}
                        canDownload={canDownload}
                        onDownload={handleDownload}
                        showPopup={showPopup || Boolean(onOpenPopup)}
                        onOpenPopup={handleOpenPopup}
                        showFullscreen={showFullscreen}
                        isFullscreen={isFullscreen}
                        onToggleFullscreen={toggleFullscreen}
                    />
                )}

                {isPopupOpen ? (
                    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-sm bg-[var(--bg-primary)] p-lg text-center">
                        <span className="text-sm text-[var(--text-muted)]">Open in popup window</span>
                        <Button variant="secondary" size="sm" type="button" onClick={() => setIsPopupOpen(false)}>
                            Return inline
                        </Button>
                    </div>
                ) : (
                    <>
                        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                            {children}
                        </div>
                        {footer}
                    </>
                )}
            </div>}

            {isPopupOpen && (
                <Dialog
                    open={isPopupOpen}
                    onClose={onPopupClose ?? (() => setIsPopupOpen(false))}
                    size="xl"
                    title={title}
                    icon={headerIcon}
                    headerExtra={(
                        <div className="flex items-center gap-xs">
                            {headerMeta && <span className="mr-xs text-xs tabular-nums text-[var(--text-muted)]">{headerMeta}</span>}
                            {viewActions}
                            {headerActions}
                            {downloadVisible && canDownload && (
                                <IconButton size="xs" iconSize={14} onClick={handleDownload} aria-label="Download file" title="Download">
                                    <Lucide.Download aria-hidden="true" />
                                </IconButton>
                            )}
                        </div>
                    )}
                    bodyClassName="p-0 flex min-h-0 flex-1 flex-col overflow-hidden"
                    className="h-[min(82vh,calc(100%-2rem))] flex flex-col"
                    scrollBody={false}
                >
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)]">
                        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                            {children}
                        </div>
                        {footer}
                    </div>
                </Dialog>
            )}
        </>
    );
};
