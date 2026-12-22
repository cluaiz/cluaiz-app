import React from 'react';
import { CloudUpload, Layers, Box, Plug, Brain, SlidersHorizontal } from '../icon/lucide';

const menuIcon = (Icon: React.ComponentType<any>) => {
    const MenuRowIcon = () => <Icon size={16} className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />;
    return MenuRowIcon;
};

/** Static row icons for the composer's + menu (no hover wobble animation). */
export const MenuIcon = {
    Upload: menuIcon(CloudUpload),
    Skills: menuIcon(Layers),
    Plugins: menuIcon(Box),
    Connectors: menuIcon(Plug),
    Thinking: menuIcon(Brain),
    Settings: menuIcon(SlidersHorizontal),
};

/** Formats attachment byte size for display in composer chips. */
export function formatBytes(bytes?: number | null) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
