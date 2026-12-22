import React from 'react';
import { createRoot } from 'react-dom/client';
import { THEMES, contrastColor, deriveThemeVars } from '@cluaiz/ui/theme';
import { Showcase } from './Showcase';
import { buildCategoryTree, docCategories, primaryCategory, SDK_DOC_CATEGORIES } from './categories';
import { COMPONENT_DOCS } from './registry';
import './showcase.css';

export interface MountShowcaseOptions {
    /** Theme name from the SDK's THEMES (dark, light, ...). Leave it out to use the host page's theme variables (dark when the host sets none). */
    theme?: string;
    /** Id of the page to open first. */
    initialId?: string;
    /** Controlled active component id (optional, when the host drives navigation). */
    activeId?: string;
    /** Hide the built-in sidebar so the host can render its own DocsNavigation tree. */
    hideSidebar?: boolean;
    /** Called when a user selects a page from the built-in sidebar. */
    onSelect?: (id: string) => void;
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
    // background or shadow. deriveThemeVars sets every derived token the App sets, including --accent-contrast
    // (without it active white track pills inherit white text and turn invisible) and the radius/shadow scales.
    const targets = theme ? [element, document.body] : [];
    const dark = theme ? contrastColor(theme.properties['--bg-primary']) === '#ffffff' : false;
    const properties = theme
        ? deriveThemeVars(theme, {
            dark,
            accent: theme.properties['--accent-color'],
            bgGlowOpacity: 0,
            borderStrength: 50,
            fontSize: 14,
            textScale: 1,
            fontFamily: theme.properties['--font-family'],
            compactMode: false,
        }).vars
        : {};
    for (const target of targets) {
        target.classList.add(theme!.class);
        for (const [name, value] of Object.entries(properties)) target.style.setProperty(name, value);
    }
    element.classList.add('cluaiz-showcase');
    const root = createRoot(element);
    root.render(
        <React.StrictMode>
            <Showcase
                initialId={options.initialId}
                activeId={options.activeId}
                hideSidebar={options.hideSidebar}
                onSelect={options.onSelect}
            />
        </React.StrictMode>
    );
    return () => {
        root.unmount();
        if (!theme) return;
        document.body.classList.remove(theme.class);
        for (const name of Object.keys(properties)) document.body.style.removeProperty(name);
    };
}

/** Category folder tree matching DocsNavigation's DocSection shape. */
export function buildSdkNavTree() {
    return buildCategoryTree(COMPONENT_DOCS);
}

export { Showcase, buildSections, filterDocs } from './Showcase';
export { COMPONENT_DOCS, GROUP_ORDER } from './registry';
export { buildCategoryTree, docCategories, primaryCategory, SDK_DOC_CATEGORIES };
export type { ShowcaseProps } from './Showcase';
export type { ComponentDoc, ExampleDoc, PropDoc } from './types';
export type { SdkCategoryId, SdkCategoryMeta, SdkNavGroup, SdkNavPage, SdkNavSection } from './categories';
