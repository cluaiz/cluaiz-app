import React from 'react';
import * as AnimateLucide from '@animateicons/react/lucide';
import { createAnimateIconsIcon } from '../icon';

const menuIcon = (Icon: React.ComponentType<any>) => {
    const Wrapped = createAnimateIconsIcon(Icon);
    const MenuRowIcon = () => <Wrapped size={16} className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />;
    return MenuRowIcon;
};

/** The animated row icons of the composer's + menu (they move on row hover). */
export const MenuIcon = {
    Upload: menuIcon(AnimateLucide.CloudUploadIcon),
    Skills: menuIcon(AnimateLucide.LayersIcon),
    Plugins: menuIcon(AnimateLucide.BoxIcon),
    Connectors: menuIcon(AnimateLucide.PlugIcon),
    Thinking: menuIcon(AnimateLucide.BrainIcon),
    Settings: menuIcon(AnimateLucide.SlidersHorizontalIcon),
};

/** Formats attachment byte size for display in composer chips. */
export function formatBytes(bytes?: number | null) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
