import React from 'react';
import { createRoot } from 'react-dom/client';
import { SHADOW_VALUES, THEMES, contrastColor } from '@cluaiz/ui/theme';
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
    // Dropdown panels and other popups are portals at document.body, outside `element`, so the theme the
    // showcase sets itself goes on <body> too (and comes off again on unmount); without it a panel has no
    // background or shadow. The shadows are set here too: tokens.css defines them on :root from
    // --text-primary, which the showcase does not set on :root, so there they resolve to nothing. A host with
    // its own theme variables keeps them.
    const targets = theme ? [element, document.body] : [];
    const dark = theme ? contrastColor(theme.properties['--bg-primary']) === '#ffffff' : false;
    const properties = theme ? { ...theme.properties, ...SHADOW_VALUES[dark ? 'dark' : 'light'] } : {};
    for (const target of targets) {
        target.classList.add(theme!.class);
        for (const [name, value] of Object.entries(properties)) target.style.setProperty(name, value);
    }
    element.classList.add('cluaiz-showcase');
    const root = createRoot(element);
    root.render(<React.StrictMode><Showcase initialId={options.initialId} /></React.StrictMode>);
    return () => {
        root.unmount();
        if (!theme) return;
        document.body.classList.remove(theme.class);
        for (const name of Object.keys(properties)) document.body.style.removeProperty(name);
    };
}

export { Showcase, buildSections, filterDocs } from './Showcase';
export { COMPONENT_DOCS, GROUP_ORDER } from './registry';
export type { ShowcaseProps } from './Showcase';
export type { ComponentDoc, ExampleDoc, PropDoc } from './types';
