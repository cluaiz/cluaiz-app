import { toCssPx } from '../utils/toCssPx';

export type DropdownAlign = 'start' | 'center' | 'end';
export type DropdownSide = 'bottom' | 'top' | 'right' | 'left';

/** Space between the anchor and the panel, and the panel and the window edge, in CSS pixels. */
const GAP = 6;
const EDGE = 8;

/**
 * Where a fixed panel goes next to its anchor. Measured in screen pixels and returned in CSS pixels
 * (toCssPx), so it stays on the anchor under the App's CSS zoom. The panel flips to the other side when
 * the chosen side has less room than the panel needs and the other side has more, and it is clamped inside
 * the window. `right` and `left` are for submenus (beside a row, top edges level).
 */
export function placePanel(anchor: DOMRect, panel: { width: number; height: number }, side: DropdownSide, align: DropdownAlign) {
    const a = { left: toCssPx(anchor.left), right: toCssPx(anchor.right), top: toCssPx(anchor.top), bottom: toCssPx(anchor.bottom) };
    const vw = toCssPx(window.innerWidth);
    const vh = toCssPx(window.innerHeight);
    let left: number;
    let top: number;

    if (side === 'right' || side === 'left') {
        const roomRight = vw - a.right - GAP;
        const roomLeft = a.left - GAP;
        const goRight = side === 'right' ? (roomRight >= panel.width || roomRight >= roomLeft) : !(roomLeft >= panel.width || roomLeft >= roomRight);
        left = goRight ? a.right + GAP : a.left - GAP - panel.width;
        top = a.top;
    } else {
        const roomBelow = vh - a.bottom - GAP;
        const roomAbove = a.top - GAP;
        const goDown = side === 'bottom' ? (roomBelow >= panel.height || roomBelow >= roomAbove) : !(roomAbove >= panel.height || roomAbove >= roomBelow);
        top = goDown ? a.bottom + GAP : a.top - GAP - panel.height;
        left = align === 'start' ? a.left
            : align === 'end' ? a.right - panel.width
            : a.left + (a.right - a.left) / 2 - panel.width / 2;
    }

    left = Math.min(Math.max(EDGE, left), Math.max(EDGE, vw - panel.width - EDGE));
    top = Math.min(Math.max(EDGE, top), Math.max(EDGE, vh - panel.height - EDGE));
    return { left, top, maxHeight: vh - 2 * EDGE };
}
