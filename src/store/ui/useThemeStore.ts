import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PanelStyle = 'flat' | 'floating' | 'islands' | 'bordered';
export type PanelShadow = 'none' | 'outside' | 'inside';

import { DEFAULT_BACKGROUND_GLOW, LIGHT_THEMES, RENAMED_THEMES, THEMES, THEME_ACCENTS, THEME_CHOICES, contrastRatio, themePalette, type AppTheme, type ThemePalette, type ThemeVariant } from '@cluaiz/ui/theme';
export type { AppTheme };
export type FontFamily = string;

/** The light families; every other one is dark (the list lives in the SDK). A family says which accent slot and which
 * side of the system setting a theme takes, not how its background looks: a chosen background can be the reverse, so
 * anything that must be readable asks `isAppDark`. */
export { LIGHT_THEMES };
export const isThemeDark = (theme: AppTheme): boolean => !LIGHT_THEMES.includes(theme);

interface ThemeState {
    theme: AppTheme;
    textScale: number; // Stabilized to 1.0
    fontFamily: string;
    darkAccent: string;
    lightAccent: string;
    /** Accent chosen on each theme's card; picking a theme brings its own accent back */
    themeAccents: Partial<Record<AppTheme, string>>;
    /** Background chosen with it. A theme without one has the background that belongs to its accent (themePalette) */
    themeBackgrounds: Partial<Record<AppTheme, string>>;
    /** Text size of the whole App in px of normal text, 11 to 18 (14 is the default) */
    localFontSize: number;
    compactMode: boolean;
    modernBubbles: boolean;
    bgGlowOpacity: number; // 0 to 100
    /** Warm tint over light themes, 0 (off) to 100, like the Windows night light, so white areas glare less */
    nightLight: number;
    /** Night light turns itself on from 19:00 to 07:00 (at the strength above) */
    nightLightAuto: boolean;
    /** Follow the operating system's light / dark setting, using the last light and last dark theme picked */
    followSystem: boolean;
    preferredDark: AppTheme;
    preferredLight: AppTheme;
    /** Stops transitions and icon animations */
    reduceMotion: boolean;
    /** Borders and contrast, 0 to 100: 0 no borders, 50 the theme's own (default), 100 high contrast */
    borderStrength: number;
    /** Colours of code blocks in chat: 'auto' follows the theme */
    codeTheme: string;
    /**
     * 'flat': edge to edge. 'floating': the main area is a rounded panel with a shadow. 'islands': the sidebar is a
     * rounded card too, on a slightly darker frame. 'bordered': the rounded panel with a thin line, no shadow.
     */
    panelStyle: PanelStyle;
    /** Shadow of the rounded panels (Floating, Islands): none, outside (raised, default) or inside (sunken) */
    panelShadow: PanelShadow;
    /** Body (main panel) and sidebar (frame) shade, in both panel styles, -30 darker to 30 lighter; 0 = the theme's own colour */
    panelBodyShade: number;
    panelSidebarShade: number;
    borderRadius: number; // Preserves semantic tokens.css

    setTheme: (theme: AppTheme) => void;
    /** Selects the theme and sets its background and its accent (also the dark or light accent the rest of the App reads) */
    setThemeColours: (theme: AppTheme, colours: ThemeVariant) => void;
    setTextScale: (scale: number) => void;
    setFontFamily: (font: string) => void;
    setDarkAccent: (color: string) => void;
    setLightAccent: (color: string) => void;
    setLocalFontSize: (size: number) => void;
    setCompactMode: (compactMode: boolean) => void;
    setModernBubbles: (modernBubbles: boolean) => void;
    setBgGlowOpacity: (bgGlowOpacity: number) => void;
    setNightLight: (nightLight: number) => void;
    setNightLightAuto: (on: boolean) => void;
    setFollowSystem: (on: boolean) => void;
    setReduceMotion: (on: boolean) => void;
    setBorderStrength: (value: number) => void;
    setCodeTheme: (codeTheme: string) => void;
    setPanelStyle: (panelStyle: PanelStyle) => void;
    setPanelShadow: (panelShadow: PanelShadow) => void;
    setPanelBodyShade: (value: number) => void;
    setPanelSidebarShade: (value: number) => void;
    setBorderRadius: (radius: number) => void;
}

export const applyRadiusToDom = (_radius: number) => {
    // Intentionally no-op to strictly preserve unified tokens.css design contract
};

export const useThemeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'dark', // Black, OLED variant
            textScale: 1.0,
            fontFamily: 'system', // the operating system's own interface font
            darkAccent: THEME_ACCENTS.dark[0], // the first dot of Black: OLED black with white
            lightAccent: THEME_ACCENTS.light[0], // the first dot of White
            themeAccents: {},
            themeBackgrounds: {},
            localFontSize: 14,
            compactMode: false,
            modernBubbles: true,
            bgGlowOpacity: DEFAULT_BACKGROUND_GLOW,
            nightLight: 0,
            nightLightAuto: false,
            followSystem: false,
            preferredDark: 'dark',
            preferredLight: 'light',
            reduceMotion: false,
            borderStrength: 50,
            codeTheme: 'auto',
            panelStyle: 'floating', // owner, 2026-11-29: the rounded panel is the default
            panelShadow: 'outside',
            panelBodyShade: 0,
            panelSidebarShade: 0,
            borderRadius: 12,

            setTheme: (theme) => set(state => {
                // A theme never borrows another family's accent: without a saved dot it starts on its first dot
                const accent = state.themeAccents[theme] ?? THEME_ACCENTS[theme]?.[0];
                const remembered = isThemeDark(theme) ? { preferredDark: theme } : { preferredLight: theme };
                if (!accent) return { theme, ...remembered };
                return isThemeDark(theme) ? { theme, darkAccent: accent, ...remembered } : { theme, lightAccent: accent, ...remembered };
            }),
            setThemeColours: (theme, { bg, accent }) => set(state => ({
                theme,
                ...(isThemeDark(theme) ? { preferredDark: theme } : { preferredLight: theme }),
                themeAccents: { ...state.themeAccents, [theme]: accent },
                themeBackgrounds: { ...state.themeBackgrounds, [theme]: bg },
                ...(isThemeDark(theme) ? { darkAccent: accent } : { lightAccent: accent }),
            })),
            setTextScale: (textScale) => set({ textScale: Math.max(0.8, Math.min(1.2, textScale)) }),
            setFontFamily: (fontFamily) => set({ fontFamily }),
            setDarkAccent: (darkAccent) => set({ darkAccent }),
            setLightAccent: (lightAccent) => set({ lightAccent }),
            setLocalFontSize: (value) => set({ localFontSize: Math.max(11, Math.min(18, Math.round(value))) }),
            setCompactMode: (compactMode) => set({ compactMode }),
            setModernBubbles: (modernBubbles) => set({ modernBubbles }),
            setBgGlowOpacity: (bgGlowOpacity) => set({ bgGlowOpacity: Math.max(0, Math.min(100, bgGlowOpacity)) }),
            setNightLightAuto: (nightLightAuto) => set({ nightLightAuto }),
            setFollowSystem: (followSystem) => set({ followSystem }),
            setReduceMotion: (reduceMotion) => set({ reduceMotion }),
            setBorderStrength: (value) => set({ borderStrength: Math.max(0, Math.min(100, Math.round(value))) }),
            setCodeTheme: (codeTheme) => set({ codeTheme }),
            setPanelStyle: (panelStyle) => set({ panelStyle }),
            setPanelShadow: (panelShadow) => set({ panelShadow }),
            setPanelBodyShade: (value) => set({ panelBodyShade: Math.max(-30, Math.min(30, Math.round(value))) }),
            setPanelSidebarShade: (value) => set({ panelSidebarShade: Math.max(-30, Math.min(30, Math.round(value))) }),
            setNightLight: (nightLight) => set({ nightLight: Math.max(0, Math.min(100, Math.round(nightLight))) }),
            setBorderRadius: (borderRadius) => {
                const clamped = Math.max(0, Math.min(32, borderRadius));
                applyRadiusToDom(clamped);
                set({ borderRadius: clamped });
            },
        }),
        {
            name: 'cluaiz-theme-storage',
            // Version 1 (2026-11-29): Floating became the default panel style, so a 'flat' saved before it
            // existed as a choice is moved to the new default once.
            // Version 2: the High contrast switch became the Borders slider (on = 100, off = 50).
            // Version 3: the chat-only text size (default 14.5) became the App text size, 11 to 18 (default 14).
            // Version 4: Body / Sidebar shade range cut from -100..100 to -30..30 (owner, 2026-11-29).
            // Version 5 (2026-12-14): eight themes became four dark and four light colour families; an old theme
            // moves to the family that replaced it, on that family's first dot.
            version: 5,
            migrate: (persisted, version) => {
                const state = (persisted ?? {}) as Partial<ThemeState> & { highContrast?: boolean };
                if (version < 1) state.panelStyle = 'floating';
                if (version < 2) {
                    state.borderStrength = state.highContrast ? 100 : 50;
                    delete state.highContrast;
                }
                if (version < 4) {
                    state.panelBodyShade = Math.max(-30, Math.min(30, state.panelBodyShade ?? 0));
                    state.panelSidebarShade = Math.max(-30, Math.min(30, state.panelSidebarShade ?? 0));
                }
                if (version < 3) {
                    const old = state.localFontSize ?? 14;
                    state.localFontSize = old === 14.5 ? 14 : Math.max(11, Math.min(18, Math.round(old)));
                }
                if (version < 5) {
                    const move = (id: AppTheme | undefined): AppTheme | undefined => id && (RENAMED_THEMES[id] ?? id);
                    state.theme = move(state.theme) ?? 'dark';
                    state.preferredDark = move(state.preferredDark) ?? 'dark';
                    state.preferredLight = move(state.preferredLight) ?? 'light';
                    state.themeAccents = {};
                    state.darkAccent = THEME_ACCENTS[state.preferredDark]?.[0] ?? THEME_ACCENTS.dark[0];
                    state.lightAccent = THEME_ACCENTS[state.preferredLight]?.[0] ?? THEME_ACCENTS.light[0];
                }
                return state as ThemeState;
            },
            onRehydrateStorage: () => (state) => {
                if (state?.borderRadius !== undefined) {
                    applyRadiusToDom(state.borderRadius);
                }
            }
        }
    )
);

type ThemeColours = Pick<ThemeState, 'theme' | 'darkAccent' | 'lightAccent' | 'themeAccents' | 'themeBackgrounds'>;

/** The accent and the saved background of a theme, the open one or any other card. */
export function themeColours(state: ThemeColours, theme: AppTheme = state.theme): { accent: string; background?: string } {
    const accent = theme === state.theme ? (isThemeDark(theme) ? state.darkAccent : state.lightAccent) : state.themeAccents[theme] ?? THEME_ACCENTS[theme]?.[0];
    return { accent, background: state.themeBackgrounds[theme] };
}

/** The palette the App shows now. The themes that are not offered in Settings have fixed colours. */
export function appPalette(state: ThemeColours): ThemePalette {
    const { accent, background } = themeColours(state);
    return THEME_CHOICES.includes(state.theme) ? themePalette(state.theme, accent, background) : { ...(THEMES[state.theme] ?? THEMES.dark), dark: true, tint: accent };
}

/** The background now on screen is dark. Selector: `useThemeStore(isAppDark)`. */
export const isAppDark = (state: ThemeColours): boolean => appPalette(state).dark;

/** Changes with every colour of the theme, for pictures drawn from the colours (charts, diagrams, the terminal). */
export const themeKey = (state: ThemeColours): string => {
    const { accent, background } = themeColours(state);
    return `${state.theme} ${accent} ${background ?? ''}`;
};

/** The background is so far from black and white that the words of a code set are hard to read on it. */
export const isMidBackground = (state: ThemeColours): boolean => {
    const { dark, properties } = appPalette(state);
    return contrastRatio(properties['--bg-primary'], dark ? '#ffffff' : '#000000') < 15;
};
