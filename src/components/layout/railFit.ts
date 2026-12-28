/** An icon of the rail with the gap below it, and the padding above the first one (`SidebarIconRail`), in px */
const STEP = 44, TOP = 8, GAP = 8;

/** How many app icons a box of this height holds. When not all fit, the last place is for the button of the others. */
export function iconsThatFit(height: number, apps: number): number {
    const places = Math.max(1, Math.floor((height - TOP + GAP) / STEP));
    return apps <= places ? apps : places - 1;
}
