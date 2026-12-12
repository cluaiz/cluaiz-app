import type React from 'react';
import * as AnimateLucide from '@animateicons/react/lucide';
import { createAnimateIconsIcon } from './animated';

/** Every animated Lucide icon the SDK ships, by name ("Folder", "GitBranch"), sorted. */
export const ICON_NAMES: string[] = Object.keys(AnimateLucide)
    .filter(key => key.endsWith('Icon') && key !== 'Icon')
    .map(key => key.slice(0, -4))
    .sort();

const cache = new Map<string, React.ComponentType<any>>();

/** The animated icon component for a name from ICON_NAMES, or undefined for an unknown name. */
export function iconByName(name: string | undefined): React.ComponentType<any> | undefined {
    if (!name) return undefined;
    const cached = cache.get(name);
    if (cached) return cached;
    const raw = (AnimateLucide as Record<string, unknown>)[`${name}Icon`];
    if (!raw) return undefined;
    const icon = createAnimateIconsIcon(raw as React.ComponentType<any>);
    cache.set(name, icon);
    return icon;
}
