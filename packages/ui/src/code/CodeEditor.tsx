import { CodeBreadcrumbs } from './CodeBreadcrumbs';
import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import Editor, { OnMount, BeforeMount, DiffEditor as MonacoDiffEditorReact, DiffOnMount, DiffBeforeMount } from '@monaco-editor/react';
import { CodeEditorProps, CodeEditorLanguage, DiffEditorProps, DiffStats } from './types';
import { normalizeLanguage, getMonacoLanguagesWithCategories, DEFAULT_MONACO_LANGUAGES } from './languages';
import { setupMonacoEnvironment, getMonacoThemeName, defineCluaizThemes, registerCelLanguage } from './monacoSetup';
import { DiffToolbar } from './DiffToolbar';
// Bundles Monaco and its workers with the page instead of loading them from a CDN.
import './monacoLoader';
import { ErrorDiagnosticsPopover, type ErrorMarker } from '../feedback';
import { Input } from '../input';
import { StatusBar } from '../layout';
import { Icons as AnimatedIcons } from '../icon/animated';
import { useEditorTheme } from './useEditorTheme';
const { Check, Copy, AlignLeft, WrapText, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Search, Maximize2, Minimize2, Trash2, ZoomIn, ZoomOut, Terminal, Eye, FolderMinus, FolderPlus, Sparkles } = AnimatedIcons;

const NO_LIGHT_THEMES: readonly string[] = [];

const SingleEditor: React.FC<CodeEditorProps> = ({
    value,
    onChange,
    language = 'json',
    readOnly = false,
    askAi = false,
    height = '100%',
    minHeight = 240,
    className = '',
    showLineNumbers = true,
    showMinimap = false,
    showToolbar,
    showStatusBar = true,
    allowLanguageChange = true,
    onLanguageChange,
    onMount: userOnMount,
    extraToolbarActions,
    disableNativeContextMenu = false,
    onContextMenu,
    filePath,
    fileName,
    theme,
    accentColor,
    lightThemes = NO_LIGHT_THEMES,
    diff: _diff,
    original: _original,
    onOriginalChange: _onOriginalChange,
    originalEditable: _originalEditable,
    originalLanguage: _originalLanguage,
    initialRenderSideBySide: _initialRenderSideBySide,
    editorOptions
}) => {

    const editorRef = useRef<any>(null);
    const monacoRef = useRef<any>(null);

    // Visual & State Toggles
    const [isWordWrap, setIsWordWrap] = useState<boolean>(true);
    const [isMinimapEnabled, setIsMinimapEnabled] = useState<boolean>(showMinimap);
    const [isLineNumbersEnabled, setIsLineNumbersEnabled] = useState<boolean>(showLineNumbers);
    const [isWhitespaceEnabled, setIsWhitespaceEnabled] = useState<boolean>(false);
    const [tabSize, setTabSize] = useState<number>(2);
    const [fontSize, setFontSize] = useState<number>(13);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);

    // Diagnostics & Cursor Position States
    const [markers, setMarkers] = useState<ErrorMarker[]>([]);
    const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
    const [cursorPosition, setCursorPosition] = useState<{ line: number; column: number }>({ line: 1, column: 1 });
    const [selectedLength, setSelectedLength] = useState<number>(0);
    // Read inside the Monaco listener, which is set up once on mount
    const askAiRef = useRef(askAi);
    askAiRef.current = askAi;
    const [floatingAiAction, setFloatingAiAction] = useState<{ x: number; y: number; text: string; lineRange: string } | null>(null);

    // Language States
    const [currentLanguage, setCurrentLanguage] = useState<CodeEditorLanguage>(language);
    const [langDropdownOpen, setLangDropdownOpen] = useState<boolean>(false);
    const [langSearch, setLangSearch] = useState<string>('');
    const [monacoLanguagesList, setMonacoLanguagesList] = useState(DEFAULT_MONACO_LANGUAGES);

    useEffect(() => {
        setCurrentLanguage(language);
    }, [language]);

    // Keyboard shortcuts listener
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) {
                setIsFullscreen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isFullscreen]);

    // Handle Before Mount (Themes, CEL Tokenizer, & Dynamic Language Sync)
    const handleBeforeMount: BeforeMount = (monaco) => {
        monacoRef.current = monaco;
        setupMonacoEnvironment(monaco, accentColor, lightThemes);
        setMonacoLanguagesList(getMonacoLanguagesWithCategories(monaco));
    };

    // Editor onMount Hook
    const handleOnMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;
        monacoRef.current = monaco;
        defineCluaizThemes(monaco, accentColor, lightThemes);
        monaco.editor.setTheme(activeMonacoTheme);

        // Sync markers / syntax errors
        const updateMarkers = () => {
            const model = editor.getModel();
            if (model) {
                const currentMarkers = monaco.editor.getModelMarkers({ resource: model.uri });
                const errorMarkers = currentMarkers
                    .filter((m: any) => m.severity === monaco.MarkerSeverity.Error)
                    .map((m: any) => ({
                        message: m.message,
                        startLineNumber: m.startLineNumber,
                        startColumn: m.startColumn,
                        endLineNumber: m.endLineNumber,
                        endColumn: m.endColumn,
                        severity: m.severity
                    }));
                setMarkers(errorMarkers);
            }
        };

        const disposableMarkers = monaco.editor.onDidChangeMarkers(() => {
            updateMarkers();
        });

        // Listen for cursor position changes
        const disposableCursor = editor.onDidChangeCursorPosition((e) => {
            setCursorPosition({
                line: e.position.lineNumber,
                column: e.position.column
            });
        });

        // Listen for selection changes
        // Settled after the mouse stops: updating React state on every move of a drag re-rendered the
        // editor mid-drag, and a long selection stuck after a line or two (owner, 2026-11-29)
        let selectionTimer: number | undefined;
        const disposableSelection = editor.onDidChangeCursorSelection((e: any) => {
            window.clearTimeout(selectionTimer);
            selectionTimer = window.setTimeout(() => onSelectionSettled(e), 120);
        });
        const onSelectionSettled = (e: any) => {
            const model = editor.getModel();
            if (model) {
                const text = model.getValueInRange(e.selection);
                setSelectedLength(text.length);

                if (askAiRef.current && text.trim().length > 0) {
                    const startLine = e.selection.startLineNumber;
                    const endLine = e.selection.endLineNumber;
                    const lineRange = startLine === endLine ? `L${startLine}` : `L${startLine}-L${endLine}`;
                    const pos = { lineNumber: endLine, column: e.selection.endColumn };
                    const coords = editor.getScrolledVisiblePosition(pos);
                    const domNode = editor.getDomNode();
                    if (coords && domNode) {
                        const rect = domNode.getBoundingClientRect();
                        setFloatingAiAction({
                            x: Math.max(20, Math.min(window.innerWidth - 80, rect.left + coords.left)),
                            y: Math.max(40, rect.top + coords.top - 16),
                            text,
                            lineRange
                        });
                    }
                } else {
                    setFloatingAiAction(null);
                }
            }
        };

        const disposableScroll = editor.onDidScrollChange(() => {
            setFloatingAiAction(null);
        });

        // Custom Right-Click Context Menu Listener
        let disposableContextMenu: any = null;
        if (onContextMenu) {
            disposableContextMenu = editor.onContextMenu((e: any) => {
                if (e.event?.browserEvent) {
                    e.event.browserEvent.preventDefault();
                    e.event.browserEvent.stopPropagation();
                    onContextMenu({
                        x: e.event.browserEvent.clientX,
                        y: e.event.browserEvent.clientY,
                        editor,
                        monaco
                    });
                }
            });
        }

        editor.onDidDispose(() => {
            disposableMarkers.dispose();
            disposableCursor.dispose();
            disposableSelection.dispose();
            window.clearTimeout(selectionTimer);
            disposableScroll.dispose();
            if (disposableContextMenu) {
                disposableContextMenu.dispose();
            }
        });

        if (userOnMount) {
            userOnMount(editor, monaco);
        }
    };

    // Error Jump Handlers
    const jumpToMarker = useCallback((marker: ErrorMarker) => {
        if (!editorRef.current) return;
        editorRef.current.revealLineInCenter(marker.startLineNumber);
        editorRef.current.setPosition({
            lineNumber: marker.startLineNumber,
            column: marker.startColumn
        });
        editorRef.current.focus();
    }, []);

    const handleNextError = useCallback(() => {
        if (!editorRef.current) return;
        const action = editorRef.current.getAction('editor.action.marker.next');
        if (action) {
            action.run();
        } else if (markers.length > 0) {
            const currentLine = cursorPosition.line;
            const next = markers.find((m) => m.startLineNumber > currentLine) || markers[0];
            jumpToMarker(next);
        }
    }, [markers, cursorPosition, jumpToMarker]);

    const handlePrevError = useCallback(() => {
        if (!editorRef.current) return;
        const action = editorRef.current.getAction('editor.action.marker.prev');
        if (action) {
            action.run();
        } else if (markers.length > 0) {
            const currentLine = cursorPosition.line;
            const reversed = [...markers].reverse();
            const prev = reversed.find((m) => m.startLineNumber < currentLine) || markers[markers.length - 1];
            jumpToMarker(prev);
        }
    }, [markers, cursorPosition, jumpToMarker]);

    // Format Document Action
    const handleFormat = useCallback(() => {
        if (!editorRef.current) return;
        const normalized = normalizeLanguage(currentLanguage);

        if (normalized === 'json') {
            try {
                const parsed = JSON.parse(value);
                const pretty = JSON.stringify(parsed, null, tabSize);
                if (onChange) onChange(pretty);
                return;
            } catch {
                // If invalid JSON, fall through to Monaco format
            }
        }

        const formatAction = editorRef.current.getAction('editor.action.formatDocument');
        if (formatAction) formatAction.run();
    }, [currentLanguage, value, onChange, tabSize]);

    // Actions
    const handleFind = () => editorRef.current?.getAction('actions.find')?.run();
    const handleCommandPalette = () => editorRef.current?.trigger('toolbar', 'editor.action.quickCommand', null);
    const handleFoldAll = () => editorRef.current?.trigger('toolbar', 'editor.foldAll', null);
    const handleUnfoldAll = () => editorRef.current?.trigger('toolbar', 'editor.unfoldAll', null);

    const handleClear = () => {
        if (readOnly || !onChange) return;
        if (value && window.confirm('Clear all code in editor?')) {
            onChange('');
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(value || '');
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    // Toggles
    const toggleWordWrap = () => setIsWordWrap((prev) => !prev);
    const toggleMinimap = () => setIsMinimapEnabled((prev) => !prev);
    const toggleWhitespace = () => setIsWhitespaceEnabled((prev) => !prev);
    const toggleTabSize = () => setTabSize((prev) => (prev === 2 ? 4 : 2));
    const handleZoomIn = () => setFontSize((prev) => Math.min(prev + 1, 24));
    const handleZoomOut = () => setFontSize((prev) => Math.max(prev - 1, 10));

    const monacoLang = normalizeLanguage(currentLanguage);
    const activeMonacoTheme = getMonacoThemeName(theme);

    // Dynamic real-time theme synchronization
    useEffect(() => {
        if (monacoRef.current?.editor) {
            defineCluaizThemes(monacoRef.current, accentColor, lightThemes);
            monacoRef.current.editor.setTheme(activeMonacoTheme);
        }
    }, [theme, accentColor, lightThemes, activeMonacoTheme]);

    const filteredLanguages = useMemo(() => {
        const query = langSearch.toLowerCase().trim();
        if (!query) return monacoLanguagesList;
        return monacoLanguagesList.filter((item) => 
            item.label.toLowerCase().includes(query) ||
            item.value.toLowerCase().includes(query) ||
            (item.category && item.category.toLowerCase().includes(query))
        );
    }, [langSearch, monacoLanguagesList]);

    const lineCount = value ? value.split('\n').length : 0;
    const charCount = value ? value.length : 0;

    return (
        <div 
            className={
                isFullscreen 
                    ? `fixed inset-0 z-toast flex flex-col w-screen h-screen bg-[var(--bg-primary)] shadow-[var(--shadow-overlay)]`
                    : `flex flex-col w-full h-full border border-[var(--border-color)] rounded-[var(--radius-lg)] overflow-hidden bg-[var(--bg-primary)] ${className}`
            }
            style={isFullscreen ? undefined : { minHeight }}
        >
            {showToolbar === undefined && fileName && <CodeBreadcrumbs path={fileName} />}
            {showToolbar && (
                <div className="flex items-center justify-between px-md py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] select-none text-sm flex-wrap gap-sm">
                    {/* Left: Language Selector & Diagnostics Badge */}
                    <div className="flex items-center gap-sm relative">
                        {allowLanguageChange ? (
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                                    className="flex items-center gap-1.5 px-sm h-[var(--control-h-sm)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--accent-color)] font-mono font-semibold uppercase text-xs hover:border-[var(--accent-color)] transition-colors cursor-pointer"
                                    title={`Current Language: ${monacoLang} (Click to switch among ${monacoLanguagesList.length}+ languages)`}
                                >
                                    <span>{monacoLang}</span>
                                    <ChevronDown className="w-3 h-3 opacity-60" />
                                </button>

                                {langDropdownOpen && (
                                    <>
                                        <div 
                                            className="fixed inset-0 z-40" 
                                            onClick={() => {
                                                setLangDropdownOpen(false);
                                                setLangSearch('');
                                            }} 
                                        />
                                        <div className="absolute left-0 mt-xs w-64 max-h-80 overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] bg-[var(--bg-primary)] border border-[var(--border-color)] py-xs z-dropdown flex flex-col">
                                            <div className="p-sm border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
                                                <Input
                                                    type="text"
                                                    sizeVariant="sm"
                                                    value={langSearch}
                                                    onChange={(e) => setLangSearch(e.target.value)}
                                                    placeholder={`Search ${monacoLanguagesList.length}+ languages...`}
                                                    className="font-mono"
                                                    clearable
                                                    onClear={() => setLangSearch('')}
                                                    autoFocus
                                                />
                                            </div>

                                            <div className="overflow-y-auto max-h-60 custom-scrollbar p-xs">
                                                {filteredLanguages.length > 0 ? (
                                                    filteredLanguages.map((item) => (
                                                        <button
                                                            key={item.value}
                                                            type="button"
                                                            onClick={() => {
                                                                setCurrentLanguage(item.value);
                                                                setLangDropdownOpen(false);
                                                                setLangSearch('');
                                                                if (onLanguageChange) onLanguageChange(item.value);
                                                            }}
                                                            className={`w-full text-left px-2.5 py-1.5 text-sm font-mono rounded-sm transition-colors cursor-pointer flex items-center justify-between ${
                                                                monacoLang === item.value
                                                                    ? 'text-[var(--accent-color)] bg-[var(--bg-secondary)] font-bold'
                                                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                                            }`}
                                                        >
                                                            <div className="flex flex-col">
                                                                <span>{item.label}</span>
                                                                <span className="text-px-9 text-[var(--text-muted)] opacity-60 font-sans">{item.category}</span>
                                                            </div>
                                                            {monacoLang === item.value && (
                                                                <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                                            )}
                                                        </button>
                                                    ))
                                                ) : (
                                                    <div className="px-md py-lg text-xs text-[var(--text-muted)] text-center font-mono">
                                                        No languages matching "{langSearch}"
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        ) : (
                            <span className="inline-flex items-center px-sm h-[var(--control-h-sm)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--accent-color)] font-mono font-semibold uppercase text-xs">
                                {monacoLang}
                            </span>
                        )}

                        {/* Interactive Error Diagnostics Badge & Navigation */}
                        <div className="relative flex items-center">
                            {markers.length > 0 ? (
                                <div className="flex items-center rounded-[var(--radius-sm)] overflow-hidden border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 text-[var(--status-error)]">
                                    <button
                                        type="button"
                                        onClick={() => setIsDiagnosticsOpen(!isDiagnosticsOpen)}
                                        className="flex items-center gap-xs px-1.5 py-0.5 text-2xs font-medium hover:bg-[var(--status-error)]/20 transition-colors cursor-pointer"
                                        title="Click to view all problem details"
                                    >
                                        <AlertCircle className="w-3 h-3 text-[var(--status-error)]" />
                                        <span>{markers.length} {markers.length === 1 ? 'Error' : 'Errors'}</span>
                                    </button>

                                    {/* Quick Next/Prev Jump Buttons */}
                                    <button
                                        type="button"
                                        onClick={handlePrevError}
                                        title="Jump to Previous Error (Shift+F8)"
                                        className="px-xs py-0.5 border-l border-[var(--status-error)]/20 hover:bg-[var(--status-error)]/20 cursor-pointer"
                                    >
                                        <ChevronUp className="w-2.5 h-2.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleNextError}
                                        title="Jump to Next Error (F8)"
                                        className="px-xs py-0.5 border-l border-[var(--status-error)]/20 hover:bg-[var(--status-error)]/20 cursor-pointer"
                                    >
                                        <ChevronDown className="w-2.5 h-2.5" />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setIsDiagnosticsOpen(!isDiagnosticsOpen)}
                                    className="flex items-center gap-xs text-[var(--status-success)] bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-2xs font-medium opacity-80 cursor-pointer hover:opacity-100"
                                    title="All code syntax is valid"
                                >
                                    <CheckCircle2 className="w-3 h-3 text-[var(--status-success)]" />
                                    <span>Valid</span>
                                </button>
                            )}

                            {/* Dropdown Popover with all errors */}
                            <ErrorDiagnosticsPopover
                                markers={markers}
                                isOpen={isDiagnosticsOpen}
                                onClose={() => setIsDiagnosticsOpen(false)}
                                onJumpToMarker={jumpToMarker}
                                onNextError={handleNextError}
                                onPrevError={handlePrevError}
                            />
                        </div>
                    </div>

                    {/* Right: Master Toolbar Actions */}
                    <div className="flex items-center gap-xs">
                        {extraToolbarActions}

                        {/* Monaco Command Palette (F1) */}
                        <button
                            type="button"
                            onClick={handleCommandPalette}
                            title="Command Palette (F1) - Run any editor command"
                            className="flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        >
                            <Terminal className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">F1 Palette</span>
                        </button>

                        {/* Find / Search Button */}
                        <button
                            type="button"
                            onClick={handleFind}
                            title="Find & Replace (Ctrl+F)"
                            className="flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        >
                            <Search className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Find</span>
                        </button>

                        {/* Format Document Button */}
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={handleFormat}
                                title="Format / Prettify Code (Shift+Alt+F)"
                                className="flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                            >
                                <AlignLeft className="w-3.5 h-3.5" />
                                <span className="hidden md:inline">Format</span>
                            </button>
                        )}

                        {/* Code Folding Controls */}
                        <div className="hidden lg:flex items-center border border-[var(--border-color)] rounded-[var(--radius-md)] h-[var(--control-h-sm)] bg-[var(--bg-primary)] px-0.5">
                            <button
                                type="button"
                                onClick={handleFoldAll}
                                title="Fold All Code Blocks"
                                className="p-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                                <FolderMinus className="w-3 h-3" />
                            </button>
                            <button
                                type="button"
                                onClick={handleUnfoldAll}
                                title="Unfold All Code Blocks"
                                className="p-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                                <FolderPlus className="w-3 h-3" />
                            </button>
                        </div>

                        {/* Minimap Toggle */}
                        <button
                            type="button"
                            onClick={toggleMinimap}
                            title={isMinimapEnabled ? 'Hide Minimap' : 'Show Minimap'}
                            className={`p-xs h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs transition-colors cursor-pointer ${
                                isMinimapEnabled
                                    ? 'text-[var(--accent-color)] bg-[var(--bg-primary)]'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                            }`}
                        >
                            <Eye className="w-3.5 h-3.5" />
                        </button>

                        {/* Word Wrap Toggle */}
                        <button
                            type="button"
                            onClick={toggleWordWrap}
                            title={isWordWrap ? 'Disable Word Wrap' : 'Enable Word Wrap (Alt+Z)'}
                            className={`flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs transition-colors cursor-pointer ${
                                isWordWrap
                                    ? 'text-[var(--accent-color)] bg-[var(--bg-primary)] font-medium'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                            }`}
                        >
                            <WrapText className="w-3.5 h-3.5" />
                            <span className="hidden lg:inline">Wrap</span>
                        </button>

                        {/* Zoom In & Out */}
                        <div className="hidden lg:flex items-center border border-[var(--border-color)] rounded-[var(--radius-md)] h-[var(--control-h-sm)] bg-[var(--bg-primary)] px-0.5">
                            <button
                                type="button"
                                onClick={handleZoomOut}
                                title="Zoom Out Text"
                                className="p-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                                <ZoomOut className="w-3 h-3" />
                            </button>
                            <span className="text-2xs font-mono px-xs text-[var(--text-muted)]">
                                {fontSize}
                            </span>
                            <button
                                type="button"
                                onClick={handleZoomIn}
                                title="Zoom In Text"
                                className="p-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                                <ZoomIn className="w-3 h-3" />
                            </button>
                        </div>

                        {/* Clear Content Button */}
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={handleClear}
                                title="Clear Editor Content"
                                className="flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[var(--status-error)]/10 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        )}

                        {/* Copy Code Button */}
                        <button
                            type="button"
                            onClick={handleCopy}
                            title="Copy code to clipboard"
                            className="flex items-center gap-xs px-sm h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        >
                            {copied ? (
                                <>
                                    <Check className="w-3.5 h-3.5 text-[var(--status-success)]" />
                                    <span className="text-[var(--status-success)]">Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span className="hidden md:inline">Copy</span>
                                </>
                            )}
                        </button>

                        {/* Fullscreen Toggle */}
                        <button
                            type="button"
                            onClick={() => setIsFullscreen(!isFullscreen)}
                            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
                            className="flex items-center gap-xs px-1.5 h-[var(--control-h-sm)] rounded-[var(--radius-md)] text-xs text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        >
                            {isFullscreen ? (
                                <Minimize2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                            ) : (
                                <Maximize2 className="w-3.5 h-3.5" />
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* Monaco Editor Container with All Power Features Enabled */}
            <div className="flex-1 w-full h-full min-h-0 relative bg-[var(--bg-primary)]">
                <Editor
                    path={filePath || undefined}
                    height={height}
                    language={monacoLang}
                    value={value}
                    theme={activeMonacoTheme}
                    beforeMount={handleBeforeMount}
                    onMount={handleOnMount}
                    onChange={(val) => {
                        if (onChange) onChange(val || '');
                    }}
                    options={{
                        readOnly,

                        // Sticky Scroll: disabled to prevent synchronous AST parsing on scroll
                        stickyScroll: {
                            enabled: false
                        },

                        // Linked Editing (HTML/XML tag rename synchronization)
                        linkedEditing: true,

                        // Lightbulb Quick Fixes & Code Actions
                        lightbulb: {
                            enabled: 'onCode' as any
                        },

                        // Hover inspection tooltips
                        hover: {
                            enabled: 'on',
                            delay: 250,
                            above: false
                        },

                        // CodeLens references (disabled for zero scroll measuring overhead)
                        codeLens: false,

                        // Minimap & Overview Ruler
                        minimap: { 
                            enabled: isMinimapEnabled, 
                            renderCharacters: false, 
                            maxColumn: 120, 
                            showSlider: 'always' 
                        },
                        overviewRulerBorder: false,
                        overviewRulerLanes: 1,

                        // Line Numbers, Gutter & Glyphs
                        lineNumbers: isLineNumbersEnabled ? 'on' : 'off',
                        lineNumbersMinChars: 5,
                        glyphMargin: false,
                        lineDecorationsWidth: 14,

                        // Word Wrap & Layout
                        wordWrap: isWordWrap ? 'on' : 'off',
                        scrollBeyondLastLine: false,
                        automaticLayout: true,

                        // Native Fluid 60/120FPS GPU Scrolling (Zero software timer conflict)
                        smoothScrolling: false,
                        fastScrollSensitivity: 5,
                        mouseWheelScrollSensitivity: 1,

                        // Scrollbar styling (Hardware composited, no heavy shadow repaints)
                        scrollbar: {
                            vertical: 'visible',
                            horizontal: 'auto',
                            useShadows: false,
                            verticalScrollbarSize: 10,
                            horizontalScrollbarSize: 10,
                            verticalSliderSize: 6,
                            horizontalSliderSize: 6
                        },

                        // Cursor Caret & Animation
                        cursorBlinking: 'smooth',
                        cursorSmoothCaretAnimation: 'explicit',
                        cursorStyle: 'line',
                        cursorWidth: 2,

                        // Typography & Font Ligatures
                        fontSize,
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, Menlo, monospace",
                        fontLigatures: true,
                        letterSpacing: 0.5,

                        // Indentation, Brackets & Visual Guides
                        tabSize,
                        insertSpaces: true,
                        detectIndentation: true,
                        guides: {
                            indentation: true,
                            highlightActiveIndentation: true,
                            bracketPairs: true,
                            bracketPairsHorizontal: true
                        },

                        // Bracket Matching & Colorization
                        matchBrackets: 'always',
                        bracketPairColorization: { enabled: true },

                        // Code Folding
                        folding: true,
                        foldingStrategy: 'auto',
                        showFoldingControls: 'always',
                        unfoldOnClickAfterEndOfLine: true,

                        // Autocomplete, IntelliSense & Smart Suggestions
                        quickSuggestions: {
                            other: true,
                            comments: true,
                            strings: true
                        },
                        quickSuggestionsDelay: 10,
                        suggestOnTriggerCharacters: true,
                        acceptSuggestionOnEnter: 'on',
                        tabCompletion: 'on',
                        wordBasedSuggestions: 'allDocuments',
                        parameterHints: { enabled: true, cycle: true },
                        snippetSuggestions: 'top',
                        suggestSelection: 'first',

                        // Auto-closing & Auto-surround
                        autoClosingBrackets: 'always',
                        autoClosingQuotes: 'always',
                        autoClosingDelete: 'always',
                        autoSurround: 'languageDefined',

                        // Formatting
                        formatOnPaste: true,
                        formatOnType: true,

                        // Native Right-Click Context Menu
                        contextmenu: !disableNativeContextMenu && !onContextMenu,

                        // Multi-Cursor Editing
                        multiCursorModifier: 'alt',

                        // Whitespace & Special Character Rendering
                        renderWhitespace: isWhitespaceEnabled ? 'all' : 'selection',
                        renderLineHighlight: 'line',
                        renderLineHighlightOnlyWhenFocus: true,
                        renderControlCharacters: true,
                        colorDecorators: true,
                        links: true,
                        dragAndDrop: true,

                        // Find & Replace In-Built Engine
                        find: {
                            addExtraSpaceOnTop: false,
                            autoFindInSelection: 'always',
                            seedSearchStringFromSelection: 'always'
                        },

                        // Padding
                        padding: { top: 10, bottom: 10 },

                        // Caller-supplied Monaco overrides (e.g. Editor Settings store)
                        ...editorOptions
                    }}
                />
            </div>

            {/* Bottom Status Bar Strip */}
            {showStatusBar && <StatusBar
                cursorLine={cursorPosition.line}
                cursorColumn={cursorPosition.column}
                selectedCount={selectedLength}
                lineCount={lineCount}
                charCount={charCount}
                tabSize={tabSize}
                onToggleTabSize={toggleTabSize}
                language={monacoLang}
                isWordWrap={isWordWrap}
                onToggleWordWrap={toggleWordWrap}
                isWhitespace={isWhitespaceEnabled}
                onToggleWhitespace={toggleWhitespace}
            />}

            {/* Floating Selection "Ask AI" Action Popover */}
            {askAi && floatingAiAction && (
                <div
                    className="fixed z-overlay -translate-x-1/2 -translate-y-full bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs flex items-center gap-xs backdrop-blur-md"
                    style={{ left: floatingAiAction.x, top: floatingAiAction.y }}
                >
                    <button
                        type="button"
                        onClick={() => {
                            const targetPath = filePath || (editorRef.current?.getModel()?.uri?.toString() || '').replace(/^file:\/\/\/?/, '');
                            const targetName = fileName || (targetPath ? targetPath.split(/[\\/]/).pop() : 'snippet');
                            document.dispatchEvent(new CustomEvent('insert-chat-context', {
                                detail: {
                                    path: targetPath,
                                    name: targetName,
                                    selectedText: floatingAiAction.text,
                                    lineRange: floatingAiAction.lineRange,
                                    language: currentLanguage
                                }
                            }));
                            setFloatingAiAction(null);
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-xs text-sm font-semibold rounded-[var(--radius-md)] bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-all cursor-pointer shadow-xs"
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Ask AI ({floatingAiAction.lineRange})</span>
                    </button>
                </div>
            )}
        </div>
    );
};

/** The diff mode of CodeEditor (`diff` set): `original` against `value`. */
const DiffEditor: React.FC<DiffEditorProps> = ({
    original,
    modified,
    onOriginalChange,
    onModifiedChange,
    language = 'json',
    originalLanguage,
    modifiedLanguage,
    readOnly = false,
    originalEditable = false,
    height = '100%',
    minHeight = 300,
    className = '',
    showToolbar = true,
    initialRenderSideBySide = true,
    allowLanguageChange = true,
    onLanguageChange,
    onMount: userOnMount,
    extraToolbarActions,
    theme,
    accentColor,
    lightThemes = NO_LIGHT_THEMES
}) => {

    const diffEditorRef = useRef<any>(null);
    const monacoRef = useRef<any>(null);

    // Interactive Mode Toggles
    const [isSideBySide, setIsSideBySide] = useState<boolean>(initialRenderSideBySide);
    const [isHideUnchanged, setIsHideUnchanged] = useState<boolean>(false);
    const [isIgnoreWhitespace, setIsIgnoreWhitespace] = useState<boolean>(false);
    const [isOriginalEditable, setIsOriginalEditable] = useState<boolean>(originalEditable);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    // Language & Content States
    const [currentLanguage, setCurrentLanguage] = useState<CodeEditorLanguage>(language);
    const [activeOriginal, setActiveOriginal] = useState<string>(original);
    const [activeModified, setActiveModified] = useState<string>(modified);

    // Diff Telemetry & Statistics
    const [currentDiffIndex, setCurrentDiffIndex] = useState<number>(0);
    const [totalDiffs, setTotalDiffs] = useState<number>(0);
    const [diffStats, setDiffStats] = useState<DiffStats>({ additions: 0, deletions: 0, changes: 0 });
    const [originalLineCount, setOriginalLineCount] = useState<number>(1);
    const [modifiedLineCount, setModifiedLineCount] = useState<number>(1);

    // Keep internal values synchronized with external props
    useEffect(() => {
        setActiveOriginal(original);
    }, [original]);

    useEffect(() => {
        setActiveModified(modified);
    }, [modified]);

    useEffect(() => {
        if (language) setCurrentLanguage(language);
    }, [language]);


    const monacoOriginalLang = useMemo(() => {
        return normalizeLanguage(originalLanguage || currentLanguage);
    }, [originalLanguage, currentLanguage]);

    const monacoModifiedLang = useMemo(() => {
        return normalizeLanguage(modifiedLanguage || currentLanguage);
    }, [modifiedLanguage, currentLanguage]);

    const activeMonacoTheme = getMonacoThemeName(theme);

    // Dynamic real-time theme synchronization
    useEffect(() => {
        if (monacoRef.current?.editor) {
            defineCluaizThemes(monacoRef.current, accentColor, lightThemes);
            monacoRef.current.editor.setTheme(activeMonacoTheme);
        }
    }, [theme, accentColor, lightThemes, activeMonacoTheme]);

    // Compute Line & Diff Statistics directly from Monaco Diff Editor
    const computeDiffMetrics = useCallback((editor: any) => {
        if (!editor) return;

        try {
            const lineChanges = editor.getLineChanges() || [];
            let additions = 0;
            let deletions = 0;

            for (const change of lineChanges) {
                const origCount = change.originalEndLineNumber === 0 
                    ? 0 
                    : (change.originalEndLineNumber - change.originalStartLineNumber + 1);
                const modCount = change.modifiedEndLineNumber === 0 
                    ? 0 
                    : (change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1);

                if (origCount === 0 && modCount > 0) {
                    additions += modCount;
                } else if (modCount === 0 && origCount > 0) {
                    deletions += origCount;
                } else {
                    deletions += origCount;
                    additions += modCount;
                }
            }

            setDiffStats({
                additions,
                deletions,
                changes: lineChanges.length
            });
            setTotalDiffs(lineChanges.length);
            if (lineChanges.length > 0) {
                setCurrentDiffIndex((prev) => (prev === 0 ? 1 : Math.min(prev, lineChanges.length)));
            } else {
                setCurrentDiffIndex(0);
            }

            const origModel = editor.getOriginalEditor()?.getModel();
            const modModel = editor.getModifiedEditor()?.getModel();
            if (origModel) setOriginalLineCount(origModel.getLineCount());
            if (modModel) setModifiedLineCount(modModel.getLineCount());
        } catch {
            // Guard against disposed models
        }
    }, []);

    const handleBeforeMount: DiffBeforeMount = useCallback((monaco) => {
        registerCelLanguage(monaco);
        defineCluaizThemes(monaco, accentColor, lightThemes);
    }, [accentColor]);

    const handleOnMount: DiffOnMount = useCallback((editor, monaco) => {
        diffEditorRef.current = editor;
        monacoRef.current = monaco;

        defineCluaizThemes(monaco, accentColor, lightThemes);

        // Listen for diff calculation updates
        const diffUpdateListener = editor.onDidUpdateDiff(() => {
            computeDiffMetrics(editor);
        });

        // Listen for modified editor text changes
        const modifiedEditor = editor.getModifiedEditor();
        const modifiedChangeListener = modifiedEditor.onDidChangeModelContent(() => {
            const val = modifiedEditor.getValue();
            setActiveModified(val);
            if (onModifiedChange) onModifiedChange(val);
            computeDiffMetrics(editor);
        });

        // Listen for original editor text changes
        const originalEditor = editor.getOriginalEditor();
        const originalChangeListener = originalEditor.onDidChangeModelContent(() => {
            const val = originalEditor.getValue();
            setActiveOriginal(val);
            if (onOriginalChange) onOriginalChange(val);
            computeDiffMetrics(editor);
        });

        // Initial compute
        setTimeout(() => {
            computeDiffMetrics(editor);
        }, 150);

        if (userOnMount) {
            userOnMount(editor, monaco);
        }

        return () => {
            diffUpdateListener.dispose();
            modifiedChangeListener.dispose();
            originalChangeListener.dispose();
        };
    }, [accentColor, computeDiffMetrics, onModifiedChange, onOriginalChange, userOnMount]);

    // Re-apply custom themes when accent color or dark mode changes
    useEffect(() => {
        if (monacoRef.current) {
            defineCluaizThemes(monacoRef.current, accentColor, lightThemes);
            monacoRef.current.editor.setTheme(activeMonacoTheme);
        }
    }, [accentColor, lightThemes, activeMonacoTheme]);

    // Navigation handlers
    const handleNextDiff = useCallback(() => {
        if (!diffEditorRef.current) return;
        diffEditorRef.current.goToDiff('next');
        setCurrentDiffIndex((prev) => (totalDiffs > 0 ? (prev % totalDiffs) + 1 : 0));
    }, [totalDiffs]);

    const handlePrevDiff = useCallback(() => {
        if (!diffEditorRef.current) return;
        diffEditorRef.current.goToDiff('previous');
        setCurrentDiffIndex((prev) => (totalDiffs > 0 ? (prev <= 1 ? totalDiffs : prev - 1) : 0));
    }, [totalDiffs]);

    // Swap Original and Modified contents
    const handleSwap = useCallback(() => {
        const temp = activeOriginal;
        setActiveOriginal(activeModified);
        setActiveModified(temp);

        if (onOriginalChange) onOriginalChange(activeModified);
        if (onModifiedChange) onModifiedChange(temp);

        if (diffEditorRef.current) {
            diffEditorRef.current.getOriginalEditor()?.setValue(activeModified);
            diffEditorRef.current.getModifiedEditor()?.setValue(temp);
        }
    }, [activeOriginal, activeModified, onOriginalChange, onModifiedChange]);

    // Copy actions
    const handleCopyModified = useCallback(() => {
        navigator.clipboard.writeText(activeModified);
    }, [activeModified]);

    const handleCopyOriginal = useCallback(() => {
        navigator.clipboard.writeText(activeOriginal);
    }, [activeOriginal]);

    const handleCopyPatch = useCallback(() => {
        const header = `--- Original (${monacoOriginalLang})\n+++ Modified (${monacoModifiedLang})\n`;
        const diffBody = `@@ -1,${originalLineCount} +1,${modifiedLineCount} @@\n`;
        const summary = `# Changes: ${diffStats.changes} | Additions: +${diffStats.additions} | Deletions: -${diffStats.deletions}\n`;
        const patch = `${header}${summary}${diffBody}# Modified preview:\n${activeModified}`;
        navigator.clipboard.writeText(patch);
    }, [monacoOriginalLang, monacoModifiedLang, originalLineCount, modifiedLineCount, diffStats, activeModified]);

    // Language change
    const handleLanguageChange = (newLang: CodeEditorLanguage) => {
        setCurrentLanguage(newLang);
        if (onLanguageChange) onLanguageChange(newLang);
    };

    return (
        <div
            className={`flex flex-col bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] overflow-hidden transition-all duration-normal ${
                isFullscreen
                    ? 'fixed inset-0 z-dropdown rounded-none w-screen h-screen'
                    : 'w-full h-full'
            } ${className}`}
            style={{ minHeight: isFullscreen ? '100vh' : minHeight }}
        >
            {/* Top Diff Navigation & View Control Toolbar */}
            {showToolbar && (
                <DiffToolbar
                    diffStats={diffStats}
                    currentDiffIndex={currentDiffIndex}
                    totalDiffs={totalDiffs}
                    isSideBySide={isSideBySide}
                    onToggleSideBySide={() => setIsSideBySide((prev) => !prev)}
                    isHideUnchanged={isHideUnchanged}
                    onToggleHideUnchanged={() => setIsHideUnchanged((prev) => !prev)}
                    isIgnoreWhitespace={isIgnoreWhitespace}
                    onToggleIgnoreWhitespace={() => setIsIgnoreWhitespace((prev) => !prev)}
                    isOriginalEditable={isOriginalEditable}
                    onToggleOriginalEditable={() => setIsOriginalEditable((prev) => !prev)}
                    onNextDiff={handleNextDiff}
                    onPrevDiff={handlePrevDiff}
                    onSwap={handleSwap}
                    onCopyModified={handleCopyModified}
                    onCopyOriginal={handleCopyOriginal}
                    onCopyPatch={handleCopyPatch}
                    language={currentLanguage}
                    allowLanguageChange={allowLanguageChange}
                    onLanguageChange={handleLanguageChange}
                    isFullscreen={isFullscreen}
                    onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
                    extraToolbarActions={extraToolbarActions}
                />
            )}

            {/* Monaco Diff Editor Surface */}
            <div className="flex-1 w-full h-full min-h-0 relative bg-[var(--bg-primary)]">
                <MonacoDiffEditorReact
                    height={height}
                    original={activeOriginal}
                    modified={activeModified}
                    language={monacoModifiedLang}
                    originalLanguage={monacoOriginalLang}
                    modifiedLanguage={monacoModifiedLang}
                    theme={activeMonacoTheme}
                    beforeMount={handleBeforeMount}
                    onMount={handleOnMount}
                    options={{
                        readOnly,
                        originalEditable: isOriginalEditable,

                        // View mode (Side-by-side split vs Unified inline)
                        renderSideBySide: isSideBySide,
                        enableSplitViewResizing: true,
                        splitViewDefaultRatio: 0.5,
                        useInlineViewWhenSpaceIsLimited: true,

                        // Hide/collapse identical code sections
                        hideUnchangedRegions: {
                            enabled: isHideUnchanged,
                            minimumLineCount: 3,
                            revealLineCount: 20,
                            contextLineCount: 3
                        },

                        // Gutter revert arrows and +/- indicators
                        renderMarginRevertIcon: !readOnly,
                        renderIndicators: true,
                        renderGutterMenu: true,

                        // Advanced Myers diffing & Move Detection
                        diffAlgorithm: 'advanced',
                        experimental: {
                            showMoves: true
                        },

                        // Whitespace handling
                        ignoreTrimWhitespace: isIgnoreWhitespace,

                        // Overview ruler with colorized diff highlights
                        renderOverviewRuler: true,
                        diffWordWrap: 'inherit',

                        // Layout & Smooth scrolling
                        automaticLayout: true,
                        smoothScrolling: true,
                        mouseWheelZoom: true,
                        cursorBlinking: 'smooth',

                        // Typography & Font Ligatures
                        fontSize: 13,
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, Menlo, monospace",
                        fontLigatures: true,
                        letterSpacing: 0.5,

                        // Scrollbar styling
                        scrollbar: {
                            vertical: 'visible',
                            horizontal: 'visible',
                            verticalScrollbarSize: 9,
                            horizontalScrollbarSize: 9,
                            useShadows: true,
                            alwaysConsumeMouseWheel: false
                        }
                    }}
                />
            </div>

            {/* Bottom Status Bar for Diff Overview */}
            <div className="flex items-center justify-between px-md py-xs bg-[var(--bg-secondary)] border-t border-[var(--border-color)] text-xs text-[var(--text-muted)] select-none">
                <div className="flex items-center gap-md">
                    <span className="font-mono">
                        Original: {originalLineCount} lines
                    </span>
                    <span>|</span>
                    <span className="font-mono">
                        Modified: {modifiedLineCount} lines
                    </span>
                    <span>|</span>
                    <span className="font-medium text-[var(--text-primary)]">
                        {isSideBySide ? 'Side-by-Side Split' : 'Inline Unified'}
                    </span>
                </div>
                <div className="flex items-center gap-md">
                    <span>
                        {totalDiffs > 0 ? `${totalDiffs} differences found` : 'Files are identical'}
                    </span>
                    <span>|</span>
                    <span className="uppercase font-mono">
                        {currentLanguage}
                    </span>
                    <span>|</span>
                    <span>UTF-8</span>
                </div>
            </div>
        </div>
    );
};

/**
 * The one code editor of the App, the SDK and extensions. Plain mode edits `value`; with `diff` it shows
 * `original` against `value` (side by side or inline) with the diff toolbar, and edits on the right side
 * come back through `onChange`. Theme and accent follow the page (the theme class and --accent-color that
 * ThemeProvider sets) unless `theme` / `accentColor` are passed.
 */
export const CodeEditor: React.FC<CodeEditorProps> = (props) => {
    const page = useEditorTheme();
    const theme = props.theme ?? page.theme;
    const accentColor = props.accentColor ?? (props.theme ? undefined : page.accentColor);
    const lightThemes = props.lightThemes ?? page.lightThemes;
    if (!props.diff) return <SingleEditor {...props} theme={theme} accentColor={accentColor} lightThemes={lightThemes} />;
    return (
        <DiffEditor
            original={props.original ?? ''}
            modified={props.value}
            onOriginalChange={props.onOriginalChange}
            onModifiedChange={props.onChange}
            language={props.language}
            originalLanguage={props.originalLanguage}
            readOnly={props.readOnly}
            originalEditable={props.originalEditable}
            height={props.height}
            minHeight={props.minHeight}
            className={props.className}
            showToolbar={props.showToolbar}
            initialRenderSideBySide={props.initialRenderSideBySide}
            allowLanguageChange={props.allowLanguageChange}
            onLanguageChange={props.onLanguageChange}
            onMount={props.onMount}
            extraToolbarActions={props.extraToolbarActions}
            theme={theme}
            accentColor={accentColor}
            lightThemes={lightThemes}
        />
    );
};
