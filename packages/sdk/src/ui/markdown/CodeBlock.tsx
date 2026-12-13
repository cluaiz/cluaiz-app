import React, { useState } from 'react';
import { Icons as AnimatedIcons } from '../../icons/animated';
import { FileIcon } from 'react-material-icon-theme';
import { cn } from '@cluaiz/ui/utils';
import hljs from 'highlight.js';
const { Check, Copy, ArrowUpRight, Loader2, Maximize2, Minimize2, Workflow } = AnimatedIcons;
// @ts-ignore
// Highlight colours are set by ThemeProvider (Settings > Theme > Code blocks)

export interface CodeBlockFlowAction {
    /** Shown in the button title: "Apply to the flow <name>". */
    name: string;
    apply: (value: string) => void;
}

export interface CodeBlockProps {
    language: string;
    value: string;
    /** When set, an "Open in Workspace" button calls it with the code and a snippet file name. */
    onOpenInWorkspace?: (value: string, filename: string) => Promise<void> | void;
    /** When set, an "Apply to flow" button calls apply with the code. */
    flowAction?: CodeBlockFlowAction | null;
}

const getLanguageExtension = (lang: string): string => {
    const l = (lang || '').toLowerCase().trim();
    if (l === 'rust' || l === 'rs') return 'rs';
    if (l === 'python' || l === 'py') return 'py';
    if (l === 'typescript' || l === 'ts') return 'ts';
    if (l === 'tsx') return 'tsx';
    if (l === 'javascript' || l === 'js') return 'js';
    if (l === 'jsx') return 'jsx';
    if (l === 'bash' || l === 'sh' || l === 'zsh') return 'sh';
    if (l === 'powershell' || l === 'ps1' || l === 'pwsh') return 'ps1';
    if (l === 'json') return 'json';
    if (l === 'markdown' || l === 'md') return 'md';
    if (l === 'html') return 'html';
    if (l === 'css') return 'css';
    if (l === 'sql') return 'sql';
    if (l === 'c') return 'c';
    if (l === 'cpp' || l === 'c++') return 'cpp';
    if (l === 'go') return 'go';
    if (l === 'yaml' || l === 'yml') return 'yaml';
    if (l === 'toml') return 'toml';
    return l || 'txt';
};

export const CodeBlock: React.FC<CodeBlockProps> = ({ language, value, onOpenInWorkspace, flowAction }) => {
    const [copied, setCopied] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [isOpeningWorkspace, setIsOpeningWorkspace] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const ext = getLanguageExtension(language);

    const handleOpenInWorkspace = async () => {
        if (isOpeningWorkspace || !onOpenInWorkspace) return;
        setIsOpeningWorkspace(true);
        try {
            await onOpenInWorkspace(value, `snippet.${ext}`);
        } finally {
            setIsOpeningWorkspace(false);
        }
    };

    const lines = value.split('\n');
    const displayLang = (language || 'code').toUpperCase();

    const highlightedCode = React.useMemo(() => {
        if (!value) return '';
        try {
            const validLang = language && hljs.getLanguage(language) ? language : undefined;
            if (validLang) {
                return hljs.highlight(value, { language: validLang, ignoreIllegals: true }).value;
            }
            return hljs.highlightAuto(value).value;
        } catch {
            return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        }
    }, [value, language]);

    // 2. Real Code Editor Block (Line Numbers + Dynamic Theme Matching + Full View Expansion)
    return (
        <>
            {isExpanded && (
                <div
                    className="fixed inset-0 bg-black/80 backdrop-blur-md z-dropdown flex items-center justify-center p-lg sm:p-2xl animate-in fade-in duration-normal"
                    onClick={() => setIsExpanded(false)}
                >
                    <div
                        className="bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-[var(--shadow-overlay)] w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden font-mono"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-lg py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] flex-shrink-0">
                            <div className="flex items-center gap-sm">
                                <FileIcon fileName={`code.${ext}`} fileExtension={ext} languageId={language} size={15} />
                                <span className="font-mono font-bold tracking-wider text-sm uppercase text-[var(--accent-color)]">
                                    {displayLang}
                                </span>
                                <span className="text-2xs text-[var(--text-muted)] font-mono">
                                    {lines.length} lines
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    className={cn(
                                        "w-7 h-7 shrink-0 flex items-center justify-center rounded-md transition-all select-none cursor-pointer border",
                                        copied
                                            ? "text-[var(--status-success)] bg-[var(--status-success)]/10 border-[var(--status-success)]/40"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border-[var(--border-color)]"
                                    )}
                                    title={copied ? "Copied code!" : "Copy code"}
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-success)]" size={14} /> : <Copy className="w-3.5 h-3.5" size={14} />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsExpanded(false)}
                                    className="w-7 h-7 shrink-0 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border border-[var(--border-color)] transition-colors cursor-pointer"
                                    title="Minimize"
                                >
                                    <Minimize2 className="w-3.5 h-3.5 text-[var(--accent-color)]" size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-auto custom-scrollbar flex items-stretch text-sm leading-relaxed bg-[var(--code-bg,var(--bg-primary))]">
                            <div className="flex flex-col text-right px-md py-md select-none border-r border-[var(--code-fg,var(--text-muted))]/15 text-[var(--code-fg,var(--text-muted))]/45 font-mono text-xs leading-5 shrink-0">
                                {lines.map((_, i) => (
                                    <span key={i} className="tabular-nums">{i + 1}</span>
                                ))}
                            </div>
                            <pre className="p-md font-mono text-sm leading-5 text-[var(--code-fg,var(--text-primary))] select-text m-0 overflow-x-auto flex-1 bg-transparent">
                                <code dangerouslySetInnerHTML={{ __html: highlightedCode }} className="hljs !bg-transparent !p-0 font-mono" />
                            </pre>
                        </div>
                    </div>
                </div>
            )}

            <div className="relative my-5 w-full min-w-0 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] overflow-hidden shadow-[var(--shadow-sm)] font-mono">
                {/* Code Editor Header */}
                <div className="flex items-center justify-between px-md py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] select-none">
                    <div className="flex items-center gap-sm min-w-0">
                        <FileIcon
                            fileName={`code.${ext}`}
                            fileExtension={ext}
                            languageId={language}
                            size={14}
                        />
                        <span className="font-mono font-bold tracking-wider text-xs uppercase text-[var(--accent-color)] whitespace-nowrap truncate">
                            {displayLang}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* Workspace button ONLY when explicitly enabled (in Chat) - Icon Only */}
                        {onOpenInWorkspace && (
                            <button
                                type="button"
                                disabled={isOpeningWorkspace}
                                onClick={handleOpenInWorkspace}
                                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/60 transition-all select-none cursor-pointer disabled:opacity-disabled"
                                title="Open in Workspace Editor"
                            >
                                {isOpeningWorkspace ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-color)]" />
                                ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                )}
                            </button>
                        )}

                        {/* A whole flow file, while a flow is open in the Automation builder */}
                        {flowAction && (
                            <button
                                type="button"
                                onClick={() => flowAction.apply(value)}
                                className="flex items-center gap-xs px-sm py-xs rounded-md text-xs font-medium text-[var(--accent-color)] hover:bg-[var(--state-hover)] border border-[var(--accent-color)]/40 hover:border-[var(--accent-color)] transition-all select-none cursor-pointer"
                                title={`Apply to the flow ${flowAction.name}`}
                            >
                                <Workflow className="w-3.5 h-3.5 shrink-0" /> <span className="hidden whitespace-nowrap @sm/chat:inline">Apply to flow</span>
                            </button>
                        )}

                        {/* Copy Code Button - Icon Only */}
                        <button
                            type="button"
                            onClick={handleCopy}
                            className={cn(
                                "w-7 h-7 shrink-0 flex items-center justify-center rounded-md transition-all select-none cursor-pointer border",
                                copied
                                    ? "text-[var(--status-success)] bg-[var(--status-success)]/10 border-[var(--status-success)]/40"
                                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border-[var(--border-color)] hover:border-[var(--accent-color)]/60"
                            )}
                            title={copied ? "Copied code!" : "Copy code"}
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-success)]" size={14} /> : <Copy className="w-3.5 h-3.5" size={14} />}
                        </button>

                        {/* Expand Code Button - Icon Only */}
                        <button
                            type="button"
                            onClick={() => setIsExpanded(true)}
                            className="w-7 h-7 shrink-0 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/60 transition-all select-none cursor-pointer"
                            title="Expand Code (Full View)"
                        >
                            <Maximize2 className="w-3.5 h-3.5" size={14} />
                        </button>
                    </div>
                </div>

                {/* Code Editor Content with Line Numbers Column */}
                <div className="flex items-stretch overflow-x-auto text-sm leading-relaxed custom-scrollbar bg-[var(--code-bg,var(--bg-primary))]">
                    {/* Line Numbers Column */}
                    <div className="flex flex-col text-right px-md py-md select-none border-r border-[var(--code-fg,var(--text-muted))]/15 text-[var(--code-fg,var(--text-muted))]/45 font-mono text-xs leading-5 shrink-0">
                        {lines.map((_, i) => (
                            <span key={i} className="tabular-nums">
                                {i + 1}
                            </span>
                        ))}
                    </div>

                    {/* Code Content */}
                    <pre className="p-md font-mono text-sm leading-5 text-[var(--code-fg,var(--text-primary))] select-text m-0 overflow-x-auto flex-1 bg-transparent">
                        <code dangerouslySetInnerHTML={{ __html: highlightedCode }} className="hljs !bg-transparent !p-0 font-mono" />
                    </pre>
                </div>
            </div>
        </>
    );
};
