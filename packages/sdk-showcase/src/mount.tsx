import React from 'react';
import { createRoot } from 'react-dom/client';
import { THEMES } from '../../sdk/src/theme/themes';
import { Showcase } from './Showcase';
import './showcase.css';

export interface MountShowcaseOptions {
    /** Theme name from the SDK's THEMES (dark, light, ...). Leave it out to use the host page's theme variables (dark when the host sets none). */
    theme?: string;
    /** Id of the page to open first. */
    initialId?: string;
}

/**
 * Draws the SDK showcase inside `element` and returns a function that removes it.
 * The same bundle is used by the App and by cluaiz.com.
 */
export function mountShowcase(element: HTMLElement, options: MountShowcaseOptions = {}): () => void {
    // With no theme given, use the host's variables; if the host sets none, fall back to the dark theme.
    const hostHasTheme = getComputedStyle(element).getPropertyValue('--bg-primary').trim() !== '';
    const theme = options.theme ? THEMES[options.theme] : hostHasTheme ? undefined : THEMES.dark;
    if (theme) {
        element.classList.add(theme.class);
        for (const [name, value] of Object.entries(theme.properties)) element.style.setProperty(name, value);
    }
    element.classList.add('cluaiz-showcase');
    const root = createRoot(element);
    root.render(<React.StrictMode><Showcase initialId={options.initialId} /></React.StrictMode>);
    return () => root.unmount();
}

export { Showcase, buildSections, filterDocs } from './Showcase';
export { COMPONENT_DOCS, GROUP_ORDER } from './registry';
export type { ShowcaseProps } from './Showcase';
export type { ComponentDoc, ExampleDoc, PropDoc } from './types';
