import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ResizableDivider, type ResizableDividerProps } from '../panel/ResizableDivider';

/**
 * Two panes with the SDK `ResizableDivider` between them, drawn only from props. `size` is the share of
 * the primary pane in percent (0 to 100). Pass `size` with `onSizeChange` to keep the state yourself, or
 * `defaultSize` to let the component keep it. The look copies the App's chat and library split
 * (`src/features/chat/components/ChatWorkspace.tsx`, `ChatSplitSidePane.tsx`) and lives in the `ui-split`
 * rules of the SDK theme CSS.
 *
 * Mouse: drag the divider. Keyboard: the divider is a focusable `role="separator"`; Arrow keys move it by
 * `keyboardStep` percent (Left and Up shrink the primary pane, Right and Down grow it), Home and End go to
 * `minSize` and `maxSize`. `secondaryCollapsed` hides the secondary pane and the divider and gives the
 * primary pane the whole width.
 */
export interface SplitViewProps {
    primary: React.ReactNode;
    secondary: React.ReactNode;
    /** `horizontal`: panes side by side; `vertical`: panes stacked. Default: horizontal. */
    direction?: 'horizontal' | 'vertical';
    /** Controlled share of the primary pane in percent. */
    size?: number;
    /** Starting share of the primary pane in percent when `size` is not given. Default: 50. */
    defaultSize?: number;
    /** Called with the new share (already kept between `minSize` and `maxSize`) while dragging or on a key press. */
    onSizeChange?: (size: number) => void;
    /** Smallest share of the primary pane in percent. Default: 10. */
    minSize?: number;
    /** Largest share of the primary pane in percent. Default: 90. */
    maxSize?: number;
    /** Hide the secondary pane and the divider. Default: false. */
    secondaryCollapsed?: boolean;
    /** Put the secondary pane first (left or top). The App's "swap layout". Default: false. */
    reversed?: boolean;
    /** Percent moved by one Arrow key press. Default: 2. */
    keyboardStep?: number;
    /** Button shown on the divider on hover, such as the App's swap layout button. */
    dividerAction?: ResizableDividerProps['centerAction'];
    /** Accessible name of the divider. Default: "Resize panes". */
    dividerLabel?: string;
    className?: string;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function SplitView({
    primary,
    secondary,
    direction = 'horizontal',
    size,
    defaultSize = 50,
    onSizeChange,
    minSize = 10,
    maxSize = 90,
    secondaryCollapsed = false,
    reversed = false,
    keyboardStep = 2,
    dividerAction,
    dividerLabel = 'Resize panes',
    className = ''
}: SplitViewProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [ownSize, setOwnSize] = useState(defaultSize);
    const [dragging, setDragging] = useState(false);
    const horizontal = direction === 'horizontal';
    const current = clamp(size ?? ownSize, minSize, maxSize);

    const commit = useCallback((next: number) => {
        const value = clamp(next, minSize, maxSize);
        if (size === undefined) setOwnSize(value);
        onSizeChange?.(value);
    }, [size, minSize, maxSize, onSizeChange]);

    // Same drag as the App's split: the share follows the pointer inside the container while the button is down.
    useEffect(() => {
        if (!dragging) return;
        const onMove = (event: MouseEvent) => {
            const box = containerRef.current?.getBoundingClientRect();
            if (!box) return;
            const length = horizontal ? box.width : box.height;
            if (length <= 0) return;
            const offset = horizontal ? event.clientX - box.left : event.clientY - box.top;
            const percent = (offset / length) * 100;
            commit(reversed ? 100 - percent : percent);
        };
        const onUp = () => setDragging(false);
        const body = document.body.style;
        const previousCursor = body.cursor;
        body.cursor = horizontal ? 'col-resize' : 'row-resize';
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
        return () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            body.cursor = previousCursor;
        };
    }, [dragging, horizontal, reversed, commit]);

    const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        // Grow and shrink refer to the primary pane; with `reversed` it sits on the other side, so Arrow keys flip.
        const sign = reversed ? -1 : 1;
        let next: number | null = null;
        if (event.key === 'Home') next = minSize;
        else if (event.key === 'End') next = maxSize;
        else if (event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')) next = current - sign * keyboardStep;
        else if (event.key === (horizontal ? 'ArrowRight' : 'ArrowDown')) next = current + sign * keyboardStep;
        if (next === null) return;
        event.preventDefault();
        commit(next);
    };

    const primaryShare = secondaryCollapsed ? 100 : current;

    return (
        <div
            ref={containerRef}
            data-direction={direction}
            data-reversed={reversed ? 'true' : 'false'}
            data-dragging={dragging ? 'true' : undefined}
            className={`ui-split ${className}`}
        >
            <div className="ui-split-pane ui-split-primary" style={{ flexBasis: `${primaryShare}%` }}>
                {primary}
            </div>
            {!secondaryCollapsed && (
                <>
                    <ResizableDivider
                        orientation={horizontal ? 'vertical' : 'horizontal'}
                        role="separator"
                        tabIndex={0}
                        aria-label={dividerLabel}
                        aria-orientation={horizontal ? 'vertical' : 'horizontal'}
                        aria-valuenow={Math.round(current)}
                        aria-valuemin={minSize}
                        aria-valuemax={maxSize}
                        onKeyDown={onKeyDown}
                        onMouseDown={(event) => {
                            event.preventDefault();
                            setDragging(true);
                        }}
                        centerAction={dividerAction}
                        className="ui-split-divider"
                    />
                    <div className="ui-split-pane ui-split-secondary" style={{ flexBasis: `${100 - current}%` }}>
                        {secondary}
                    </div>
                </>
            )}
        </div>
    );
}
