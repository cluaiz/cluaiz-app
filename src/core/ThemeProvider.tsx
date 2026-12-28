import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { useThemeStore, appPalette, isAppDark, isMidBackground, isThemeDark } from '../store/ui/useThemeStore';
import { THEMES } from '@cluaiz/ui/theme';
import { fontStack, loadFonts } from '../config/fonts';
import { resolveCodeTheme } from '../config/codeThemes';
import { deriveThemeVars } from '@cluaiz/ui/theme';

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
        themeBackgrounds,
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
    // background and text colour for the block body. With 'auto' the body has the App's colours, except on a background
    // far from black and white, where the words of the set could not be read: there it keeps the set's own.
    const dark = useThemeStore(isAppDark), midBackground = useThemeStore(isMidBackground);
    useEffect(() => {
        const { theme: set, custom: chosen } = resolveCodeTheme(codeTheme, dark), custom = chosen || midBackground;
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
    }, [codeTheme, dark, midBackground]);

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
        // The chosen background gives page, surfaces, borders and text; the accent only the brand colour
        const activeTheme = appPalette({ theme, darkAccent, lightAccent, themeAccents: {}, themeBackgrounds });

        // Remove previous theme classes
        Object.values(THEMES).forEach((t) => {
            root.classList.remove(t.class);
        });

        // Add active theme class
        root.classList.add(activeTheme.class);

        // Custom cursors were removed (owner, 2026-11-29); clear the class an older version may have set
        root.classList.remove('custom-cursor-active');

        // Every derived variable comes from one pure function in the SDK (the showcase sandbox uses it too)
        const { vars, rootFontSize } = deriveThemeVars(activeTheme, {
            dark: activeTheme.dark,
            accent: isThemeDark(theme) ? darkAccent : lightAccent,
            backgroundTint: activeTheme.tint,
            bgGlowOpacity,
            borderStrength,
            fontSize: localFontSize,
            textScale,
            fontFamily: fontStack(fontFamily),
            compactMode,
        });
        for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
        root.style.fontSize = rootFontSize;
    }, [theme, textScale, fontFamily, darkAccent, lightAccent, themeBackgrounds, localFontSize, bgGlowOpacity, borderRadius, borderStrength, compactMode]);

    return (
        <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
            <div className="h-full w-full bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-slow font-[family-name:var(--font-family)]">
                {children}
            </div>
        </MotionConfig>
    );
}
