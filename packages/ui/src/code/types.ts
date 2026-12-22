import type { ReactNode } from 'react';
import type { SupportedLanguage } from './languages';

export type CodeEditorLanguage = SupportedLanguage;

export interface CodeEditorProps {
    value: string;
    onChange?: (value: string) => void;
    language?: CodeEditorLanguage;
    placeholder?: string;
    readOnly?: boolean;
    /** Show the "Ask AI" button over a selection. Only the project editor (IDE) turns it on; API bodies, previews and settings do not */
    askAi?: boolean;
    height?: string | number;
    minHeight?: string | number;
    maxHeight?: string | number;
    className?: string;
    showLineNumbers?: boolean;
    showMinimap?: boolean;
    showToolbar?: boolean;
    /** The line, column and settings strip under the editor (default shown) */
    showStatusBar?: boolean;
    allowLanguageChange?: boolean;
    onLanguageChange?: (language: CodeEditorLanguage) => void;
    onMount?: (editor: any, monaco: any) => void;
    extraToolbarActions?: ReactNode;
    disableNativeContextMenu?: boolean;
    onContextMenu?: (e: { x: number; y: number; editor: any; monaco: any }) => void;
    filePath?: string;
    fileName?: string;
    /** Theme key from the SDK THEMES map (default: cyberpunk). */
    theme?: string;
    /** Accent used for cursor, selection and line highlight. */
    accentColor?: string;
    /** Theme keys that have a light background. */
    lightThemes?: readonly string[];
    /** Diff mode: `original` on the left, `value` (the edited text) on the right, with the diff toolbar. */
    diff?: boolean;
    /** Diff mode: the old text. */
    original?: string;
    /** Diff mode: called when the original side is edited. */
    onOriginalChange?: (value: string) => void;
    /** Diff mode: the original side can be edited (default false). */
    originalEditable?: boolean;
    /** Diff mode: language of the original side when it differs from `language`. */
    originalLanguage?: CodeEditorLanguage;
    /** Diff mode: start side by side (default true) or inline. */
    initialRenderSideBySide?: boolean;
    /** Extra Monaco editor options merged on top of the defaults. */
    editorOptions?: Record<string, any>;
}

export interface DiffStats {
    additions: number;
    deletions: number;
    changes: number;
}

/** Props of the diff view inside CodeEditor (`diff` set): `original` against `value`. */
export interface DiffEditorProps {
    original: string;
    modified: string;
    onOriginalChange?: (value: string) => void;
    onModifiedChange?: (value: string) => void;
    language?: CodeEditorLanguage;
    originalLanguage?: CodeEditorLanguage;
    modifiedLanguage?: CodeEditorLanguage;
    readOnly?: boolean;
    originalEditable?: boolean;
    height?: string | number;
    minHeight?: string | number;
    className?: string;
    showToolbar?: boolean;
    initialRenderSideBySide?: boolean;
    allowLanguageChange?: boolean;
    onLanguageChange?: (language: CodeEditorLanguage) => void;
    onMount?: (diffEditor: any, monaco: any) => void;
    extraToolbarActions?: ReactNode;
    theme?: string;
    accentColor?: string;
    lightThemes?: readonly string[];
}
