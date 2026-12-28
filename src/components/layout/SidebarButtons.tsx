import React from 'react';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { Tooltip } from '@cluaiz/ui/feedback';
import { useIconHover } from '@cluaiz/ui/icon';
import { SidebarToggleIcon } from './SidebarToggleIcon';

interface DockIconButtonProps {
    tooltip: string;
    icon: React.ComponentType<any>;
    isActive?: boolean;
    opensDialog?: boolean;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onMouseDown?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onMouseEnter?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onMouseLeave?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    className?: string;
}

/** Fixed 36x36 icon rail button with active edge indicator and tooltip. */
export const DockIconButton: React.FC<DockIconButtonProps> = ({
    tooltip,
    icon: IconComponent,
    isActive = false,
    opensDialog,
    onClick,
    onMouseDown,
    onMouseEnter,
    onMouseLeave,
    className = '',
}) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    const sidebarPosition = useLayoutStore(state => state.sidebarPosition);
    return (
        <Tooltip title={tooltip} position="right" disabled={!tooltip || !tooltip.trim()}>
            <button
                type="button"
                aria-label={tooltip || undefined}
                aria-haspopup={opensDialog ? 'dialog' : undefined}
                onClick={onClick}
                onMouseDown={onMouseDown}
                onMouseEnter={(e) => {
                    triggerProps.onMouseEnter?.(e);
                    onMouseEnter?.(e);
                }}
                onMouseLeave={(e) => {
                    triggerProps.onMouseLeave?.(e);
                    onMouseLeave?.(e);
                }}
                className={`relative w-9 h-9 shrink-0 flex items-center justify-center rounded-[var(--radius-md)] transition-colors cursor-pointer text-[var(--text-primary)] ${
                    isActive
                        ? 'bg-[var(--bg-tertiary)]'
                        : 'hover:bg-[var(--state-hover)]'
                } ${className}`}
            >
                {isActive && (
                    <span
                        aria-hidden
                        className={`absolute top-2 bottom-2 w-[3px] rounded-full bg-[var(--text-primary)] ${
                            sidebarPosition === 'right' ? '-right-2' : '-left-2'
                        }`}
                    />
                )}
                <IconComponent ref={iconRef} className="w-5 h-5" size={20} />
            </button>
        </Tooltip>
    );
};

/** Button shown over the collapsed rail logo to expand the sidebar. */
export const ExpandSidebarButton: React.FC<{
    sidebarPosition: 'left' | 'right';
    onClick: () => void;
}> = ({ sidebarPosition, onClick }) => {
    return (
        <button
            type="button"
            aria-label="Open Sidebar"
            onClick={onClick}
            className="w-9 h-9 rounded-[var(--radius-md)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] transition-all duration-normal cursor-pointer flex items-center justify-center animate-scale-in"
        >
            <SidebarToggleIcon side={sidebarPosition} open={false} size={20} />
        </button>
    );
};

/** Header button to collapse the expanded sidebar or close its flyout. It is the last item of its row: `-mr-1.5`
 * puts the drawn icon (not its 28px hover box) at the row's padding, the same gap the title has on the left. */
export const CloseSidebarButton: React.FC<{
    sidebarPosition: 'left' | 'right';
    onClick: () => void;
}> = ({ sidebarPosition, onClick }) => {
    return (
        <Tooltip title="Close Sidebar" position="bottom">
            <button
                type="button"
                aria-label="Close Sidebar"
                onClick={onClick}
                className="-mr-1.5 w-7 h-7 flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
            >
                <SidebarToggleIcon side={sidebarPosition} open size={16} />
            </button>
        </Tooltip>
    );
};
