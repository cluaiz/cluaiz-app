import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type EditorThemeChoice = 'auto' | 'dark' | 'cyberpunk' | 'matrix' | 'pixel' | 'light' | 'vs-dark' | 'vs' | 'hc-black';

export interface EditorSettings {
    // Editor Theme (Monaco only — never touches App UI theme)
    editorTheme: EditorThemeChoice;
    // Typography
    fontSize: number;
    fontFamily: string;
    fontLigatures: boolean;
    letterSpacing: number;
    lineHeight: number;
    // Display & Layout
    wordWrap: 'on' | 'off' | 'wordWrapColumn' | 'bounded';
    lineNumbers: 'on' | 'off' | 'relative';
    minimap: boolean;
    stickyScroll: boolean;
    renderWhitespace: 'none' | 'selection' | 'boundary' | 'all';
    bracketPairColorization: boolean;
    indentGuides: boolean;
    folding: boolean;
    showStatusBar: boolean;
    // Editing & Cursor
    tabSize: number;
    insertSpaces: boolean;
    cursorStyle: 'line' | 'block' | 'underline';
    cursorBlinking: 'smooth' | 'blink' | 'phase' | 'expand' | 'solid';
    autoClosingBrackets: 'always' | 'languageDefined' | 'beforeWhitespace' | 'never';
    formatOnPaste: boolean;
    formatOnType: boolean;
    smoothScrolling: boolean;
    mouseWheelZoom: boolean;
    linkedEditing: boolean;
    quickSuggestions: boolean;
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
    editorTheme: 'auto',
    fontSize: 13,
    fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, Menlo, monospace",
    fontLigatures: true,
    letterSpacing: 0.5,
    lineHeight: 0,
    wordWrap: 'on',
    lineNumbers: 'on',
    minimap: false,
    stickyScroll: false,
    renderWhitespace: 'selection',
    bracketPairColorization: true,
    indentGuides: true,
    folding: true,
    showStatusBar: true,
    tabSize: 2,
    insertSpaces: true,
    cursorStyle: 'line',
    cursorBlinking: 'smooth',
    autoClosingBrackets: 'always',
    formatOnPaste: true,
    formatOnType: true,
    smoothScrolling: false,
    mouseWheelZoom: false,
    linkedEditing: true,
    quickSuggestions: true,
};

interface EditorSettingsStore extends EditorSettings {
    update: <K extends keyof EditorSettings>(key: K, value: EditorSettings[K]) => void;
    resetDefaults: () => void;
}

export const useEditorSettingsStore = create<EditorSettingsStore>()(
    persist(
        (set) => ({
            ...DEFAULT_EDITOR_SETTINGS,
            update: (key, value) => set({ [key]: value } as Partial<EditorSettingsStore>),
            resetDefaults: () => set({ ...DEFAULT_EDITOR_SETTINGS }),
        }),
        { name: 'cluaiz_editor_settings_v1' },
    ),
);

/** Builds the Monaco IStandaloneEditorConstructionOptions patch from saved settings. */
export function buildMonacoOptions(s: EditorSettings): Record<string, unknown> {
    return {
        fontSize: s.fontSize,
        fontFamily: s.fontFamily,
        fontLigatures: s.fontLigatures,
        letterSpacing: s.letterSpacing,
        ...(s.lineHeight > 0 ? { lineHeight: s.lineHeight } : {}),
        wordWrap: s.wordWrap,
        lineNumbers: s.lineNumbers,
        minimap: { enabled: s.minimap, renderCharacters: false, maxColumn: 120, showSlider: 'always' },
        stickyScroll: { enabled: s.stickyScroll },
        renderWhitespace: s.renderWhitespace,
        bracketPairColorization: { enabled: s.bracketPairColorization },
        guides: {
            indentation: s.indentGuides,
            highlightActiveIndentation: s.indentGuides,
            bracketPairs: s.bracketPairColorization,
            bracketPairsHorizontal: s.bracketPairColorization,
        },
        folding: s.folding,
        tabSize: s.tabSize,
        insertSpaces: s.insertSpaces,
        cursorStyle: s.cursorStyle,
        cursorBlinking: s.cursorBlinking,
        autoClosingBrackets: s.autoClosingBrackets,
        formatOnPaste: s.formatOnPaste,
        formatOnType: s.formatOnType,
        smoothScrolling: s.smoothScrolling,
        mouseWheelZoom: s.mouseWheelZoom,
        linkedEditing: s.linkedEditing,
        quickSuggestions: s.quickSuggestions
            ? { other: true, comments: true, strings: true }
            : false,
    };
}
