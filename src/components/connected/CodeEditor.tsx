import React from 'react';
// Bundles Monaco and its workers with the App instead of loading them from a CDN.
import '../ui/CodeEditor/monacoLoader';
import {
    CodeEditor as SdkCodeEditor,
    DiffEditor as SdkDiffEditor,
    type CodeEditorProps,
    type DiffEditorProps,
} from '../../../packages/sdk/src/ui/code-editor';
import { useThemeStore, isThemeDark, LIGHT_THEMES } from '../../store/ui/useThemeStore';

/** Theme key and accent of the App theme store, for the SDK editors. */
function useEditorTheme() {
    const { theme, darkAccent, lightAccent } = useThemeStore();
    const accentColor = isThemeDark(theme) ? darkAccent : lightAccent;
    return { theme, accentColor, lightThemes: LIGHT_THEMES };
}

/** App wrapper: the SDK code editor in the App theme. */
export const CodeEditor: React.FC<CodeEditorProps> = (props) => (
    <SdkCodeEditor {...useEditorTheme()} {...props} />
);

/** App wrapper: the SDK diff editor in the App theme. */
export const DiffEditor: React.FC<DiffEditorProps> = (props) => (
    <SdkDiffEditor {...useEditorTheme()} {...props} />
);
