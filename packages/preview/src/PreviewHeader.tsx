import React from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { IconButton } from '@cluaiz/ui/button';

export interface PreviewHeaderProps {
    icon?: React.ReactNode;
    title: string;
    meta?: React.ReactNode;
    leftSlot?: React.ReactNode;
    /** Viewer-specific compact controls (28px / --control-h-xs). */
    viewActions?: React.ReactNode;
    /** Host-supplied custom buttons/controls. */
    customActions?: React.ReactNode;
    canDownload?: boolean;
    onDownload?: () => void;
    showDownload?: boolean;
    showPopup?: boolean;
    onOpenPopup?: () => void;
    showFullscreen?: boolean;
    isFullscreen?: boolean;
    onToggleFullscreen?: () => void;
}

/**
 * Unified 40px (h-10) toolbar shared across every @cluaiz/preview viewer.
 * All icons are static Lucide glyphs and all controls stay at --control-h-xs (28px).
 */
export const PreviewHeader: React.FC<PreviewHeaderProps> = ({
    icon,
    title,
    meta,
    leftSlot,
    viewActions,
    customActions,
    canDownload = false,
    onDownload,
    showDownload = false,
    showPopup = false,
    onOpenPopup,
    showFullscreen = true,
    isFullscreen = false,
    onToggleFullscreen,
}) => {
    const hasDownload = showDownload && canDownload && Boolean(onDownload);
    const hasPopup = showPopup && Boolean(onOpenPopup);
    const hasFullscreen = showFullscreen && Boolean(onToggleFullscreen);
    const hasWindowControls = hasDownload || hasPopup || hasFullscreen;
    const hasLeftActions = Boolean(viewActions) || Boolean(customActions);

    return (
        <div className="flex h-10 max-h-10 w-full shrink-0 select-none items-center justify-between gap-sm overflow-hidden border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <div className="flex min-w-0 items-center gap-sm">
                {icon && <span className="flex shrink-0 items-center text-[var(--text-muted)]">{icon}</span>}
                <span className="truncate text-sm font-medium text-[var(--text-primary)]" title={title}>
                    {title}
                </span>
                {meta && (
                    <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]">
                        {meta}
                    </span>
                )}
                {leftSlot}
            </div>

            <div className="flex shrink-0 items-center gap-xs">
                {viewActions}
                {customActions}
                {hasLeftActions && hasWindowControls && (
                    <span aria-hidden="true" className="mx-xs h-4 w-px shrink-0 bg-[var(--border-color)]" />
                )}
                {hasDownload && (
                    <IconButton size="xs" iconSize={14} onClick={onDownload} aria-label="Download file" title="Download">
                        <Lucide.Download aria-hidden="true" />
                    </IconButton>
                )}
                {hasPopup && (
                    <IconButton size="xs" iconSize={14} onClick={onOpenPopup} aria-label="Open in popup" title="Open in popup">
                        <Lucide.ExternalLink aria-hidden="true" />
                    </IconButton>
                )}
                {hasFullscreen && (
                    <IconButton
                        size="xs"
                        iconSize={14}
                        active={isFullscreen}
                        onClick={onToggleFullscreen}
                        aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
                        title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
                    >
                        {isFullscreen ? <Lucide.Minimize2 aria-hidden="true" /> : <Lucide.Maximize2 aria-hidden="true" />}
                    </IconButton>
                )}
            </div>
        </div>
    );
};
