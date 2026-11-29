import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useThemeStore, applyRadiusToDom, isThemeDark } from '../store/ui/useThemeStore';
import { THEMES } from '../config/themes';
import { fontStack, loadFonts } from '../config/fonts';
import { resolveCodeTheme } from '../config/codeThemes';

const getContrastColor = (hexColor: string) => {
    if (!hexColor || hexColor === 'none') return 'var(--text-primary)';
    const hex = hexColor.replace('#', '');
    if (hex.length < 6) return '#ffffff';
    const rVal = parseInt(hex.substr(0, 2), 16) || 0;
    const gVal = parseInt(hex.substr(2, 2), 16) || 0;
    const bVal = parseInt(hex.substr(4, 2), 16) || 0;
    const yiq = ((rVal * 299) + (gVal * 587) + (bVal * 114)) / 1000;
    return yiq >= 128 ? '#000000' : '#ffffff';
};

interface ThemeProviderProps {
    children: React.ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
    const { 
        theme, 
        textScale, 
        fontFamily, 
        darkAccent, 
        lightAccent,
        localFontSize,
        bgGlowOpacity,
        borderRadius,
        followSystem,
        reduceMotion,
        borderStrength,
        compactMode,
        codeTheme,
        setTheme
    } = useThemeStore();

    // Follow the operating system's light / dark setting
    useEffect(() => {
        if (!followSystem || typeof window.matchMedia !== 'function') return;
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => {
            const state = useThemeStore.getState();
            const target = query.matches ? state.preferredDark : state.preferredLight;
            if (state.theme !== target) setTheme(target);
        };
        apply();
        query.addEventListener('change', apply);
        return () => query.removeEventListener('change', apply);
    }, [followSystem, setTheme]);

    // Code block colours: one <style> element holding the chosen highlight.js style, and the set's own
    // background and text colour for the block body (the App's colours when the choice is 'auto')
    useEffect(() => {
        const { theme: set, custom } = resolveCodeTheme(codeTheme, isThemeDark(theme));
        const css = set.css ?? '';
        document.documentElement.style.setProperty('--code-bg', custom ? set.bg! : 'var(--bg-primary)');
        document.documentElement.style.setProperty('--code-fg', custom ? set.fg! : 'var(--text-primary)');
        let tag = document.getElementById('cluaiz-code-theme') as HTMLStyleElement | null;
        if (!tag) {
            tag = document.createElement('style');
            tag.id = 'cluaiz-code-theme';
            document.head.appendChild(tag);
        }
        tag.textContent = css;
    }, [codeTheme, theme]);

    // Reduce motion: CSS stops transitions (base.css .reduce-motion); MotionConfig below stops framer-motion
    useEffect(() => {
        document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    }, [reduceMotion]);

    // Download only the chosen font (Settings > Theme downloads the others for its picker)
    useEffect(() => {
        loadFonts([fontFamily]);
    }, [fontFamily]);

    useEffect(() => {
        const root = document.documentElement;
        const activeTheme = THEMES[theme] || THEMES.dark;

        // Remove previous theme classes
        Object.values(THEMES).forEach((t) => {
            root.classList.remove(t.class);
        });

        // Add active theme class
        root.classList.add(activeTheme.class);

        // Custom cursors were removed (owner, 2026-11-29); clear the class an older version may have set
        root.classList.remove('custom-cursor-active');

        // Apply theme properties as CSS Custom Properties (Variables)
        const isDarkTheme = isThemeDark(theme);
        const customAccent = isDarkTheme ? darkAccent : lightAccent;

        const r = parseInt(customAccent.slice(1, 3), 16) || 0;
        const g = parseInt(customAccent.slice(3, 5), 16) || 0;
        const b = parseInt(customAccent.slice(5, 7), 16) || 0;
        root.style.setProperty('--accent-color-rgb', `${r}, ${g}, ${b}`);

        // Set accent contrast dynamically
        const accentContrast = getContrastColor(customAccent);
        root.style.setProperty('--accent-contrast', accentContrast);

        Object.entries(activeTheme.properties).forEach(([propName, propValue]) => {
            if (propName === '--accent-color') {
                root.style.setProperty(propName, customAccent);
            } else if (propName === '--accent-glow') {
                root.style.setProperty(propName, `rgba(${r}, ${g}, ${b}, 0.25)`);
            } else if (propName === '--bg-primary' || propName === '--bg-secondary' || propName === '--bg-tertiary') {
                root.style.setProperty(propName, `color-mix(in srgb, ${customAccent} calc(var(--bg-glow-opacity) * 10%), ${propValue})`);
                // Same colour under a second name, so the Floating panel shades (core/panelStyle.ts) can mix
                // from it inside an element that overrides --bg-primary / --bg-secondary
                root.style.setProperty(propName.replace('--bg-', '--theme-bg-'), `var(${propName})`);
            } else if (propName === '--border-color') {
                root.style.setProperty(propName, `color-mix(in srgb, ${customAccent} calc(var(--bg-glow-opacity) * 15%), ${propValue})`);
            } else {
                root.style.setProperty(propName, propValue);
            }
        });

        // Borders and contrast (Settings > Theme): below 50 the borders fade out (0 = none); above 50 they move
        // toward the text colour and secondary text gets darker (100 = high contrast). 50 leaves the theme as it is.
        {
            const p = activeTheme.properties;
            const base = root.style.getPropertyValue('--border-color') || p['--border-color'];
            if (borderStrength < 50) {
                root.style.setProperty('--border-color', `color-mix(in srgb, ${base} ${borderStrength * 2}%, transparent)`);
            } else if (borderStrength > 50) {
                const extra = (borderStrength - 50) / 50;
                root.style.setProperty('--border-color', `color-mix(in srgb, ${p['--text-primary']} ${Math.round(extra * 35)}%, ${base})`);
                root.style.setProperty('--text-muted', `color-mix(in srgb, ${p['--text-secondary']} ${Math.round(extra * 100)}%, ${p['--text-muted']})`);
                root.style.setProperty('--text-secondary', `color-mix(in srgb, ${p['--text-primary']} ${Math.round(extra * 100)}%, ${p['--text-secondary']})`);
            }
        }

        // Text size (Settings > Theme): every text size in src/styles/tokens.css is multiplied by this
        const textSizeScale = localFontSize / 14;
        root.style.setProperty('--text-scale', String(textSizeScale));
        // Compact density: every rem-based size (spacing, text) is 6% smaller
        root.style.fontSize = compactMode ? '93.75%' : '100%';

        // Apply font family override
        const fontVal = fontStack(fontFamily);
        root.style.setProperty('--font-family', fontVal);

        // Apply chat bubble background overrides for user messages (always matches active theme accent)
        root.style.setProperty('--chat-bubble-bg-my', 'var(--accent-color)');
        root.style.setProperty('--chat-bubble-fg-my', accentContrast);
        root.style.setProperty('--chat-bubble-font-size', `${14.5 * textSizeScale * textScale}px`);
        
        root.style.setProperty('--bg-glow-opacity', (bgGlowOpacity / 100).toString());
        // One shadow for menus and popups: strong on dark themes, soft on light ones (a 50% black shadow made
        // light-theme menus look like they belonged to another theme)
        root.style.setProperty('--popup-shadow', isThemeDark(theme) ? '0 12px 40px rgba(0,0,0,0.5)' : '0 8px 28px rgba(0,0,0,0.12)');
        
        // Dynamic scrollbar styles based on theme colors
        root.style.setProperty('--scrollbar-bg', activeTheme.properties['--bg-secondary']);
        root.style.setProperty('--scrollbar-thumb', activeTheme.properties['--border-color']);

        // Dynamically compute and inject theme-bound border radii
        const baseRadiusStr = activeTheme.properties['--radius-base'] || '8px';
        const baseRadiusPx = parseInt(baseRadiusStr, 10);
        const isSharpTheme = isNaN(baseRadiusPx) || baseRadiusPx === 0;

        if (isSharpTheme) {
            root.style.setProperty('--radius-btn', '0px');
            root.style.setProperty('--radius-badge', '0px');
            root.style.setProperty('--radius-card', '0px');
            root.style.setProperty('--radius-modal', '0px');
            root.style.setProperty('--radius-pill', '0px');
        } else {
            root.style.setProperty('--radius-btn', `${baseRadiusPx}px`);
            root.style.setProperty('--radius-badge', `${Math.max(4, Math.round(baseRadiusPx * 0.75))}px`);
            root.style.setProperty('--radius-card', `${Math.round(baseRadiusPx * 1.5)}px`);
            root.style.setProperty('--radius-modal', `${baseRadiusPx * 2}px`);
            root.style.setProperty('--radius-pill', '9999px');
        }

    }, [theme, textScale, fontFamily, darkAccent, lightAccent, localFontSize, bgGlowOpacity, borderRadius, borderStrength, compactMode]);

    return (
        <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
            <div className="h-full w-full bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300 font-[family-name:var(--font-family)]">
                {children}
            </div>
        </MotionConfig>
    );
}
