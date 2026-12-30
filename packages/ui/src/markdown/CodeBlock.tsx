import { BlockZoom, downloadBlock } from './BlockZoom';
import React, { useState } from 'react';
import { Check, Copy, ArrowUpRight, Loader2, Maximize2, Minimize2, Workflow, X } from '../icon/lucide';
import { FileIcon } from 'react-material-icon-theme';
import { cn } from '../utils';
import { Button, IconButton } from '../button';
import { Dialog } from '../overlay';
import { PageBar } from '../layout';
import hljs from 'highlight.js';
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
    /** The full view fills the window (under the App's title bar) instead of the xl width */
    const [isMaximized, setIsMaximized] = useState(false);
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
            // Guessing tries every language, about 0.4 s for a short block. A name the library does not know (chart, mermaid) has no colours.
            if (!language) return hljs.highlightAuto(value).value;
        } catch { /* plain text below */ }
        return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }, [value, language]);

    // 2. Real Code Editor Block (Line Numbers + Dynamic Theme Matching + Full View Expansion)
    return (
        <>
            {/* The full view: one 40px bar (PageBar) in place of the Dialog's own taller header */}
            <Dialog open={isExpanded} onClose={() => { setIsExpanded(false); setIsMaximized(false); }} size={isMaximized ? 'full' : 'xl'}
                aria-label={`${displayLang} code`} showClose={false} className="font-mono"
                scrollBody={false} bodyClassName="flex min-h-0 flex-1 flex-col p-0">
                    <PageBar
                        icon={<FileIcon fileName={`code.${ext}`} fileExtension={ext} languageId={language} size={15} />}
                        title={<span className="flex items-baseline gap-sm">
                            <span className="font-mono font-bold tracking-wider text-sm uppercase text-[var(--accent-color)]">{displayLang}</span>
                            <span className="text-2xs font-normal text-[var(--text-muted)] font-mono">{lines.length} lines</span>
                        </span>}
                        actions={<div className="-mr-2.5 flex items-center gap-xs">
                            <IconButton size="xs" aria-label={copied ? 'Copied code!' : 'Copy code'} title={copied ? 'Copied code!' : 'Copy code'} onClick={handleCopy}
                                className={copied ? 'text-[var(--status-success)] hover:text-[var(--status-success)]' : undefined}>
                                {copied ? <Check className="text-[var(--status-success)]" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                            </IconButton>
                            <IconButton size="xs" aria-label={isMaximized ? 'Restore size' : 'Maximize'} title={isMaximized ? 'Restore size' : 'Maximize'}
                                onClick={() => setIsMaximized(!isMaximized)}>
                                {isMaximized ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
                            </IconButton>
                            <IconButton size="xs" aria-label="Close" title="Close" onClick={() => { setIsExpanded(false); setIsMaximized(false); }}>
                                <X aria-hidden="true" />
                            </IconButton>
                        </div>} />
                    <BlockZoom download={() => downloadBlock(new Blob([value], { type: 'text/plain' }), 'code.' + ext)}>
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
                    </BlockZoom>
            </Dialog>

            <div className="relative my-5 w-full min-w-0 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] overflow-hidden font-mono">
                {/* Code Editor Header */}
                <div className="flex items-center justify-between py-[var(--space-1)] pr-[var(--space-1)] pl-[var(--space-md)] bg-[var(--bg-secondary)] border-b border-[var(--border-color)] select-none">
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

                    <div className="flex items-center gap-[var(--space-1)] shrink-0">
                        {/* Workspace button ONLY when explicitly enabled (in Chat) - Icon Only */}
                        {onOpenInWorkspace && (
                            <IconButton
                                size="xs"
                                disabled={isOpeningWorkspace}
                                onClick={handleOpenInWorkspace}
                                aria-label="Open in Workspace Editor"
                                title="Open in Workspace Editor"
                                className="rounded-[calc(var(--radius-lg)-var(--space-1))]"
                            >
                                {isOpeningWorkspace ? (
                                    <Loader2 className="animate-spin text-[var(--accent-color)]" aria-hidden="true" />
                                ) : (
                                    <ArrowUpRight aria-hidden="true" />
                                )}
                            </IconButton>
                        )}

                        {/* A whole flow file, while a flow is open in the Automation builder */}
                        {flowAction && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => flowAction.apply(value)}
                                className="h-[var(--control-h-xs)] gap-[var(--space-xs)] px-[var(--space-sm)] rounded-[calc(var(--radius-lg)-var(--space-1))] text-xs font-medium text-[var(--accent-color)]"
                                title={`Apply to the flow ${flowAction.name}`}
                            >
                                <Workflow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> <span className="hidden whitespace-nowrap @sm/chat:inline">Apply to flow</span>
                            </Button>
                        )}

                        {/* Copy Code Button - Icon Only */}
                        <IconButton
                            size="xs"
                            onClick={handleCopy}
                            aria-label={copied ? "Copied code!" : "Copy code"}
                            title={copied ? "Copied code!" : "Copy code"}
                            className={cn(
                                "rounded-[calc(var(--radius-lg)-var(--space-1))]",
                                copied && "text-[var(--status-success)] hover:text-[var(--status-success)]"
                            )}
                        >
                            {copied ? <Check className="text-[var(--status-success)]" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                        </IconButton>

                        {/* Expand Code Button - Icon Only */}
                        <IconButton
                            size="xs"
                            onClick={() => setIsExpanded(true)}
                            aria-label="Expand Code (Full View)"
                            title="Expand Code (Full View)"
                            className="rounded-[calc(var(--radius-lg)-var(--space-1))]"
                        >
                            <Maximize2 aria-hidden="true" />
                        </IconButton>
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
