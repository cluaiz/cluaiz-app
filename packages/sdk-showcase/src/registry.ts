/// <reference types="vite/client" />
import type { ComponentDoc } from './types';

// Every docs/<Name>.docs.ts file is picked up here, so adding a file adds a page.
const modules = import.meta.glob<{ default: ComponentDoc }>('./docs/*.docs.ts', { eager: true });

/** Sidebar group order; groups not listed here come after, in name order. */
export const GROUP_ORDER = ['Foundations', 'Theme', 'Icons', 'Emoji', 'Motion', 'Inputs', 'Overlays', 'Display', 'Layout', 'Preview', 'Chat patterns', 'UI', 'Patterns'];

export const COMPONENT_DOCS: ComponentDoc[] = Object.values(modules)
    .map(module => module.default)
    .sort((a, b) => a.title.localeCompare(b.title));
