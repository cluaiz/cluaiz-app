import React from 'react';
import { Icon } from '../../../sdk/src/icons/Icon';
import { Copy, Minus, Square, X } from '../../../sdk/src/icons/lucide';

/**
 * The window title bar drawn only from props: an optional icon and title, three slots (`left`, `center`,
 * `right`) and the window buttons. It reads no store and does not ask the platform anything; the caller
 * decides whether to show it, which side the window buttons go on and what each button does.
 *
 * The window buttons show only for the callbacks that are given: pass `onMinimize`, `onMaximize` and
 * `onClose` for a desktop window, leave them out in a browser. The look copies the App's title bar
 * (`src/components/layout/TitleBar.tsx`) and lives in the `ui-titlebar` rules of the SDK theme CSS.
 *
 * Window drag: the title group and the empty center area carry `data-tauri-drag-region`, the attribute the
 * App uses, so pressing there moves a Tauri window. The attribute applies only to the element that has it,
 * so buttons inside the slots stay clickable. Set `dragRegion={false}` to leave it out.
 */
export interface TitleBarProps {
    /** Text next to the icon, such as the product name. */
    title?: React.ReactNode;
    /** Mark before the title, such as a logo. The caller sizes it (the App's logo is 16px). */
    icon?: React.ReactNode;
    /** Content after the title, split from it by a short line (the App puts its menu and open-sidebar buttons here). */
    left?: React.ReactNode;
    /** Content in the middle. The free space around it is part of the drag region. */
    center?: React.ReactNode;
    /** Content before the window buttons. */
    right?: React.ReactNode;
    onMinimize?: () => void;
    onMaximize?: () => void;
    onClose?: () => void;
    /** True when the window is maximized: the maximize button then shows the restore icon and label. */
    maximized?: boolean;
    /** Side of the window buttons. macOS puts them on the left with Close first. Default: right. */
    controlsSide?: 'left' | 'right';
    /** Line under the bar. The App drops it in the floating panel style. Default: true. */
    bordered?: boolean;
    /** Add `data-tauri-drag-region` to the title group and the center area. Default: true. */
    dragRegion?: boolean;
    /** Button labels (tooltip and accessible name). Defaults: Minimize, Maximize, Restore Down, Close. */
    labels?: { minimize?: string; maximize?: string; restore?: string; close?: string };
    className?: string;
}

export function TitleBar({
    title,
    icon,
    left,
    center,
    right,
    onMinimize,
    onMaximize,
    onClose,
    maximized = false,
    controlsSide = 'right',
    bordered = true,
    dragRegion = true,
    labels = {},
    className = ''
}: TitleBarProps) {
    const drag = dragRegion ? { 'data-tauri-drag-region': '' } : {};
    const minimizeLabel = labels.minimize ?? 'Minimize';
    const maximizeLabel = maximized ? labels.restore ?? 'Restore Down' : labels.maximize ?? 'Maximize';
    const closeLabel = labels.close ?? 'Close';

    const closeButton = onClose && (
        <button key="close" type="button" title={closeLabel} aria-label={closeLabel} onClick={onClose} className="ui-titlebar-control ui-titlebar-close">
            <Icon icon={X} size="sm" />
        </button>
    );
    const minimizeButton = onMinimize && (
        <button key="minimize" type="button" title={minimizeLabel} aria-label={minimizeLabel} onClick={onMinimize} className="ui-titlebar-control">
            <Icon icon={Minus} size="sm" />
        </button>
    );
    const maximizeButton = onMaximize && (
        <button key="maximize" type="button" title={maximizeLabel} aria-label={maximizeLabel} onClick={onMaximize} className="ui-titlebar-control ui-titlebar-maximize">
            {maximized
                ? <Icon icon={Copy} size="xs" className="ui-titlebar-restore-icon" />
                : <span className="ui-titlebar-maximize-icon"><Icon icon={Square} size="xs" /></span>}
        </button>
    );

    // Same order as the App: Close first on the left (macOS), last on the right.
    const buttons = controlsSide === 'left'
        ? [closeButton, minimizeButton, maximizeButton]
        : [minimizeButton, maximizeButton, closeButton];
    const controls = buttons.some(Boolean) && <div className="ui-titlebar-controls">{buttons}</div>;
    const hasBrand = icon != null || title != null;

    return (
        <div
            data-controls={controlsSide}
            className={`ui-titlebar ${bordered ? 'ui-titlebar-bordered' : ''} ${className}`}
        >
            {controlsSide === 'left' && controls}

            {(hasBrand || left) && (
                <div className="ui-titlebar-start">
                    {hasBrand && (
                        <div {...drag} className="ui-titlebar-brand">
                            {icon != null && <span className="ui-titlebar-icon">{icon}</span>}
                            {title != null && <span className="ui-titlebar-title">{title}</span>}
                        </div>
                    )}
                    {left && <div className="ui-titlebar-left">{left}</div>}
                </div>
            )}

            <div {...drag} className="ui-titlebar-center">{center}</div>

            {right && <div className="ui-titlebar-right">{right}</div>}

            {controlsSide === 'right' && controls}
        </div>
    );
}
