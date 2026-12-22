import React from 'react';
import { Tooltip } from '../feedback/Tooltip';

/**
 * The drag handle between two panes. `orientation` follows ARIA: `vertical` (default) is a vertical line
 * between panes side by side, `horizontal` is a horizontal line between stacked panes. Other div attributes
 * (role, tabIndex, aria-value*, onKeyDown) pass to the handle, so a caller such as SplitView can make it a
 * keyboard separator.
 */
export interface ResizableDividerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onMouseDown' | 'title'> {
    onMouseDown: (e: React.MouseEvent) => void;
    className?: string;
    /** Optional center action button (e.g. swap layout, toggle collapse) */
    centerAction?: {
        icon: React.ReactNode;
        tooltip: string;
        onClick: (e: React.MouseEvent) => void;
    };
    title?: string;
    /** Direction of the line. Default: vertical. */
    orientation?: 'vertical' | 'horizontal';
}

export const ResizableDivider: React.FC<ResizableDividerProps> = ({
    onMouseDown,
    className = '',
    centerAction,
    title = 'Drag to resize',
    orientation = 'vertical',
    ...rest
}) => {
    const vertical = orientation === 'vertical';
    return (
        <div
            {...rest}
            className={`${vertical ? 'w-[var(--divider-line-w)] h-full cursor-col-resize' : 'h-[var(--divider-line-w)] w-full cursor-row-resize'} relative select-none flex-shrink-0 group z-20 focus-visible:outline-none ${className}`}
            onMouseDown={onMouseDown}
            title={centerAction ? undefined : title}
        >
            {/* Invisible hit area so dragging is easy without adding an empty gap between adjacent panes */}
            <div aria-hidden="true" className={`absolute ${vertical ? 'inset-y-0 -left-1 -right-1' : 'inset-x-0 -top-1 -bottom-1'}`} />
            {/* Visual subtle divider line without harsh glow */}
            <div className={`absolute inset-0 bg-[var(--border-color)] group-hover:bg-[var(--accent-color)]/70 group-focus-visible:bg-[var(--accent-color)] transition-all duration-fast pointer-events-none`} />

            {/* Optional center action button (e.g. swap layout), visible strictly on hover */}
            {centerAction && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-fast pointer-events-auto">
                    <Tooltip title={centerAction.tooltip} position="top">
                        <button
                            type="button"
                            aria-label={centerAction.tooltip}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                                e.stopPropagation();
                                centerAction.onClick(e);
                            }}
                            className="p-xs rounded-[var(--radius-full)] bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:border-[var(--accent-color)] shadow-[var(--shadow-md)] transition-all cursor-pointer flex items-center justify-center"
                        >
                            {centerAction.icon}
                        </button>
                    </Tooltip>
                </div>
            )}
        </div>
    );
};

ResizableDivider.displayName = 'ResizableDivider';
