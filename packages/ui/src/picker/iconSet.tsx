import React from 'react';
import * as AnimateLucide from '@animateicons/react/lucide';
import { createAnimateIconsIcon } from '../icon/animated';

/** Every animated Lucide icon the pickers offer, by name ("Folder", "GitBranch"), sorted. */
export const ICON_NAMES: string[] = Object.keys(AnimateLucide)
    .filter(key => key.endsWith('Icon') && key !== 'Icon')
    .map(key => key.slice(0, -4))
    .sort();

const cache = new Map<string, React.ComponentType<any>>();

/** Picker values are saved icon names, so the picker draws them from the set. Not exported from the package. */
function glyphFor(name: string | undefined): React.ComponentType<any> | undefined {
    if (!name) return undefined;
    const cached = cache.get(name);
    if (cached) return cached;
    const raw = (AnimateLucide as Record<string, unknown>)[`${name}Icon`];
    if (!raw) return undefined;
    const glyph = createAnimateIconsIcon(raw as React.ComponentType<any>);
    cache.set(name, glyph);
    return glyph;
}

export type PickedIconProps = {
    /** A name from ICON_NAMES, as an icon picker saved it. */
    name?: string;
    /** Drawn when the name is missing or unknown. Default "Folder"; null draws nothing. */
    fallback?: string | null;
    className?: string;
    size?: number | string;
    /** Other props go to the drawn icon (duration, trigger, color...). */
    [prop: string]: any;
};

/** Draws an icon a picker saved by name. Code that knows its icon imports it directly from `@cluaiz/ui/icon`. */
export const PickedIcon = React.forwardRef<unknown, PickedIconProps>(({ name, fallback = 'Folder', ...rest }, ref) => {
    const Glyph = glyphFor(name) ?? (fallback ? glyphFor(fallback) : undefined);
    return Glyph ? <Glyph ref={ref} {...rest} /> : null;
});
PickedIcon.displayName = 'PickedIcon';
