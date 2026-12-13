import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from '../../../packages/sdk/src/icons/animated/named';
import { MAX_ZOOM, MIN_ZOOM, resetZoom, useAppZoom, zoomIn, zoomOut } from '../../core/appZoom';

/** "80%  -  +  Reset": shared by the zoom popup and Settings > Theme. */
export const ZoomControl: React.FC<{ className?: string }> = ({ className = '' }) => {
    const { zoom } = useAppZoom();
    const button = 'w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] disabled:opacity-disabled disabled:pointer-events-none transition-colors cursor-pointer';
    return (
        <div className={`flex items-center gap-xs select-none ${className}`}>
            {/* pl-sm gives the number the same space from the edge as Reset has (its px-sm) */}
            <span className="w-12 pl-sm text-sm font-bold tabular-nums text-[var(--text-primary)]">{Math.round(zoom * 100)}%</span>
            <button type="button" className={button} onClick={zoomOut} disabled={zoom <= MIN_ZOOM} title="Zoom out (Ctrl -)">
                <Minus className="w-3.5 h-3.5" size={14} />
            </button>
            <button type="button" className={button} onClick={zoomIn} disabled={zoom >= MAX_ZOOM} title="Zoom in (Ctrl +)">
                <Plus className="w-3.5 h-3.5" size={14} />
            </button>
            <span className="w-px h-4 bg-[var(--border-color)] mx-xs" />
            <button
                type="button"
                onClick={resetZoom}
                disabled={zoom === 1}
                title="Reset to 100% (Ctrl 0)"
                className="px-sm h-7 rounded-[var(--radius-md)] text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] disabled:opacity-disabled disabled:pointer-events-none transition-colors cursor-pointer"
            >
                Reset
            </button>
        </div>
    );
};

/** Shows the zoom level at the top right for 2 seconds after each change (stays while hovered). */
export const ZoomPopup: React.FC = () => {
    const { zoom, changeCount } = useAppZoom();
    const [visible, setVisible] = useState(false);
    const hovered = useRef(false);
    const timer = useRef<number | undefined>(undefined);

    const hideLater = () => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => { if (!hovered.current) setVisible(false); }, 2000);
    };

    useEffect(() => {
        if (changeCount === 0) return;
        setVisible(true);
        hideLater();
        return () => window.clearTimeout(timer.current);
    }, [changeCount]);

    if (!visible) return null;
    return (
        <div
            // Top centre, and the inverse zoom keeps its size and position fixed on screen while the
            // App zooms, so the - / + buttons stay under the pointer between clicks.
            style={{ zoom: 1 / zoom, left: '50%', transform: 'translateX(-50%)' }}
            className="fixed top-12 z-[300] px-md py-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-[var(--shadow-overlay)] select-none"
            onMouseEnter={() => { hovered.current = true; window.clearTimeout(timer.current); }}
            onMouseLeave={() => { hovered.current = false; hideLater(); }}
        >
            <ZoomControl />
        </div>
    );
};
