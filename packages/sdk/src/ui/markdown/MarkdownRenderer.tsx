import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Icons as AnimatedIcons } from '../../icons/animated';
import { cn } from '../../utils/cn';
import { MermaidDiagram } from './MermaidDiagram';
import { CodeBlock } from './CodeBlock';
const { Check, Copy, Maximize2, Minimize2, Table: TableIcon } = AnimatedIcons;

/** A file or folder reference found in the Markdown text. */
export interface MarkdownReference {
    /** 'mention' is an @[path] mention; 'link' is a Markdown link whose target looks like a file path. */
    kind: 'mention' | 'link';
    path: string;
    isFolder: boolean;
    lineRange?: string;
    /** Link text, or the base name of the path when the link has no readable text. Links only. */
    name?: string;
}

export interface MarkdownRendererProps {
    content: string;
    className?: string;
    /** Renders a fenced code block. Default: the SDK CodeBlock. */
    renderCodeBlock?: (block: { language: string; value: string }) => React.ReactNode;
    /** Renders a mermaid code block. Default: the SDK MermaidDiagram. */
    renderMermaid?: (content: string) => React.ReactNode;
    /** Renders a file or folder reference. Default: the link text, or the path for mentions. */
    renderReference?: (reference: MarkdownReference) => React.ReactNode;
    /** Treats a relative link without a file extension as a file when this returns true. */
    isKnownFile?: (path: string) => boolean;
}

const baseName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() || path;

// ─── Callout Types & Configuration (from cluaiz.com) ─────────────────────────
type CalloutType = 'note' | 'tip' | 'important' | 'warning' | 'caution';

const CALLOUT_CFG: Record<CalloutType, { icon: string; label: string; border: string; bg: string; text: string }> = {
    note:      { icon: '■', label: 'NOTE',      border: 'border-blue-500',   bg: 'bg-blue-500/10',   text: 'text-blue-400' },
    tip:       { icon: '◆', label: 'TIP',       border: 'border-emerald-500',bg: 'bg-emerald-500/10',text: 'text-emerald-400' },
    important: { icon: '●', label: 'IMPORTANT', border: 'border-purple-500', bg: 'bg-purple-500/10', text: 'text-purple-400' },
    warning:   { icon: '▲', label: 'WARNING',   border: 'border-amber-500',  bg: 'bg-amber-500/10',  text: 'text-amber-400' },
    caution:   { icon: '⬟', label: 'CAUTION',   border: 'border-rose-500',   bg: 'bg-rose-500/10',   text: 'text-rose-400' },
};

function extractPlainText(node: React.ReactNode): string {
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractPlainText).join('');
    if (React.isValidElement(node)) {
        return extractPlainText((node as React.ReactElement<{ children?: React.ReactNode }>).props?.children);
    }
    return '';
}

function parseCallout(text: string): { type: CalloutType; content: string } | null {
    const match = text.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*([\s\S]*)/i);
    if (!match) return null;
    return { type: match[1].toLowerCase() as CalloutType, content: match[2].trim() };
}

const MarkdownTable: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [copied, setCopied] = useState(false);
    const tableContainerRef = useRef<HTMLDivElement | null>(null);

    const handleCopyTable = () => {
        if (!tableContainerRef.current) return;
        const rows = Array.from(tableContainerRef.current.querySelectorAll('tr'));
        if (!rows.length) return;
        const text = rows.map(row => {
            const cells = Array.from(row.querySelectorAll('th, td'));
            return cells.map(c => c.textContent?.trim().replace(/\s+/g, ' ') || '').join('\t');
        }).join('\n');
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <>
            {isExpanded && (
                <div 
                    className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200"
                    onClick={() => setIsExpanded(false)}
                >
                    <div 
                        className="bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-xl)] shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] flex-shrink-0">
                            <span className="flex items-center gap-2 text-xs font-bold font-mono text-[var(--text-primary)]">
                                <TableIcon className="w-4 h-4 text-[var(--accent-color)]" />
                                <span>Expanded Table View</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={handleCopyTable}
                                    className={cn(
                                        "p-1.5 rounded-[var(--radius-md)] transition-all select-none cursor-pointer border",
                                        copied
                                            ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/40"
                                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] border-[var(--border-color)]"
                                    )}
                                    title={copied ? "Copied table data!" : "Copy Table Data"}
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsExpanded(false)}
                                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] border border-[var(--border-color)] transition-colors cursor-pointer"
                                    title="Minimize"
                                >
                                    <Minimize2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-auto custom-scrollbar p-4 bg-[var(--bg-primary)]">
                            <table className="min-w-full text-left border-collapse border border-[var(--border-color)] rounded-[var(--radius-lg)]">
                                {children}
                            </table>
                        </div>
                    </div>
                </div>
            )}

            <div className="my-6 w-full max-w-full border border-[var(--border-color)] bg-[var(--bg-primary)] rounded-[var(--radius-lg)] overflow-hidden group shadow-xs">
                <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)] text-px-10 font-mono text-[var(--text-muted)] flex-shrink-0">
                    <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        <TableIcon className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        <span>Table</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handleCopyTable}
                            className={cn(
                                "p-1.5 rounded-[var(--radius-md)] transition-all select-none cursor-pointer border",
                                copied
                                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/40"
                                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] border-[var(--border-color)]"
                            )}
                            title={copied ? "Copied table data!" : "Copy Table Data"}
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsExpanded(true)}
                            className="p-1.5 rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] border border-[var(--border-color)] transition-colors cursor-pointer"
                            title="Expand Table (Full View)"
                        >
                            <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
                <div ref={tableContainerRef} className="w-full overflow-x-auto custom-scrollbar bg-[var(--bg-primary)]">
                    <table className="min-w-full text-left border-collapse">{children}</table>
                </div>
            </div>
        </>
    );
};

export interface MarkdownFrontmatterMetadata {
    name?: string;
    version?: string;
    description?: string;
    author?: string;
    triggers?: string[];
    allowedTools?: string[];
    [key: string]: any;
}

export function parseMarkdownWithFrontmatter(text: string): {
    metadata: MarkdownFrontmatterMetadata | null;
    cleanBody: string;
} {
    if (!text) return { metadata: null, cleanBody: '' };
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!match) {
        return { metadata: null, cleanBody: text };
    }

    const rawYaml = match[1];
    const cleanBody = text.slice(match[0].length).trim();

    const metadata: MarkdownFrontmatterMetadata = {};
    const lines = rawYaml.split(/\r?\n/);
    let currentListKey = '';

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;

        if (line.startsWith('- ') && currentListKey) {
            const item = line.slice(2).trim().replace(/^["']|["']$/g, '');
            if (!Array.isArray(metadata[currentListKey])) {
                metadata[currentListKey] = [];
            }
            metadata[currentListKey].push(item);
            continue;
        }

        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
            const rawKey = line.slice(0, colonIdx).trim().toLowerCase();
            const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
            const key = (rawKey === 'allowed-tools' || rawKey === 'allowed_tools') ? 'allowedTools' : 
                        (rawKey === 'semantic' || rawKey === 'triggers') ? 'triggers' : rawKey;
            currentListKey = key;
            if (val) {
                metadata[key] = val;
            } else {
                metadata[key] = [];
            }
        }
    }

    // Only treat as frontmatter if at least one standard metadata key exists
    if (!metadata.name && !metadata.description && !metadata.triggers && !metadata.version) {
        return { metadata: null, cleanBody: text };
    }

    return { metadata, cleanBody };
}

const FrontmatterCard: React.FC<{ metadata: MarkdownFrontmatterMetadata }> = ({ metadata }) => {
    return (
        <div className="mb-8 p-5 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/50 backdrop-blur-sm space-y-3.5 select-none shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                    {metadata.name && (
                        <span className="font-bold text-base text-[var(--text-primary)]">
                            {metadata.name}
                        </span>
                    )}
                    {metadata.version && (
                        <span className="text-px-10 font-mono text-[var(--accent-color)] bg-[var(--accent-color)]/10 px-2 py-0.5 rounded-[var(--radius-sm)] border border-[var(--accent-color)]/20 font-bold">
                            v{metadata.version}
                        </span>
                    )}
                </div>
                {metadata.author && (
                    <span className="text-px-11 text-[var(--text-muted)] font-mono">
                        author: {metadata.author}
                    </span>
                )}
            </div>

            {metadata.description && (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-sans">
                    {metadata.description}
                </p>
            )}

            {metadata.triggers && Array.isArray(metadata.triggers) && metadata.triggers.length > 0 && (
                <div className="space-y-1.5 pt-1">
                    <span className="text-px-10 font-bold text-[var(--text-muted)] uppercase tracking-wider font-mono">
                        Semantic Triggers ({metadata.triggers.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                        {metadata.triggers.map((t: string, idx: number) => (
                            <span 
                                key={idx} 
                                className="text-px-10 font-mono px-2 py-0.5 rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border border-[var(--border-color)]/60"
                            >
                                {t}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {metadata.allowedTools && Array.isArray(metadata.allowedTools) && metadata.allowedTools.length > 0 && (
                <div className="space-y-1.5 pt-1.5 border-t border-[var(--border-color)]/40">
                    <span className="text-px-10 font-bold text-[var(--text-muted)] uppercase tracking-wider font-mono">
                        Allowed Capabilities
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                        {metadata.allowedTools.map((t: string, idx: number) => (
                            <span 
                                key={idx} 
                                className="text-px-10 font-mono px-2 py-0.5 rounded-[var(--radius-md)] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold"
                            >
                                ✓ {t}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

/** Pure Markdown renderer: GFM, callouts, frontmatter card, tables, code and mermaid blocks. */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
    content,
    className = '',
    renderCodeBlock,
    renderMermaid,
    renderReference,
    isKnownFile,
}) => {
    const { metadata, cleanBody } = parseMarkdownWithFrontmatter(content);

    const parsedBody = React.useMemo(() => {
        if (!cleanBody) return '';
        return cleanBody.replace(/@\[([^\]]+)\]/g, (_m, inner) => {
            const trimmed = inner.trim();
            return `[file](#cluaiz-ref=${encodeURIComponent(trimmed).replace(/[()]/g, char => char === '(' ? '%28' : '%29')})`;
        });
    }, [cleanBody]);

    if (!content) return null;

    return (
        <article
            className={cn("max-w-none w-full markdown-body leading-relaxed select-text selection:bg-[var(--accent-color)] selection:text-[var(--accent-contrast,#ffffff)] text-[var(--text-primary)] font-[family-name:var(--font-family)] [&_hr+*]:!mt-3.5", className)}
            style={{ fontFamily: 'var(--font-family)' }}
        >
            {metadata && <FrontmatterCard metadata={metadata} />}
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    pre({ children }: any) { return <>{children}</>; },
                    code({ inline, className: codeClassName, children, ...props }: any) {
                        const match = /language-(\w+)/.exec(codeClassName || '');
                        const codeString = String(children).replace(/\n$/, '');

                        if (!inline && match?.[1]?.toLowerCase() === 'mermaid') return renderMermaid ? renderMermaid(codeString) : <MermaidDiagram content={codeString} />;

                        if (!inline && (match || codeString.includes('\n'))) {
                            const block = { language: match ? match[1] : '', value: codeString };
                            return renderCodeBlock ? renderCodeBlock(block) : <CodeBlock {...block} />;
                        }

                        return (
                            <code
                                className="px-1.5 py-0.5 text-px-11 font-mono bg-[var(--bg-secondary)] text-[var(--accent-color)] border border-[var(--border-color)] rounded-[var(--radius-sm)] whitespace-pre-wrap [overflow-wrap:anywhere] select-text"
                                {...props}
                            >
                                {children}
                            </code>
                        );
                    },
                    h1({ children, id }: any) {
                        return (
                            <h1 id={id} className="scroll-mt-28 mt-6 mb-4 text-[1.7em] font-black uppercase tracking-tight text-[var(--text-primary)] leading-snug first:mt-0">
                                {children}
                            </h1>
                        );
                    },
                    h2({ children, id }: any) {
                        return (
                            <h2 id={id} className="scroll-mt-24 mt-8 mb-3 text-[1.45em] font-black uppercase tracking-tight text-[var(--text-primary)] leading-snug first:mt-0">
                                {children}
                            </h2>
                        );
                    },
                    h3({ children, id }: any) {
                        return (
                            <h3 id={id} className="scroll-mt-24 mt-6 mb-3 text-[1.1em] font-black uppercase tracking-widest text-[var(--text-primary)] first:mt-0">
                                {children}
                            </h3>
                        );
                    },
                    h4({ children, id }: any) {
                        return (
                            <h4 id={id} className="scroll-mt-24 mt-5 mb-2 text-[1em] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                                {children}
                            </h4>
                        );
                    },
                    h5({ children, id }: any) {
                        return (
                            <h5 id={id} className="scroll-mt-24 mt-4 mb-2 text-[0.85em] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
                                {children}
                            </h5>
                        );
                    },
                    h6({ children, id }: any) {
                        return (
                            <h6 id={id} className="scroll-mt-24 mt-4 mb-2 text-[0.72em] font-black uppercase tracking-[0.3em] text-[var(--text-muted)]">
                                {children}
                            </h6>
                        );
                    },
                    p({ children }: any) {
                        return (
                            <p dir="auto" className="mb-4 text-start text-[1em] leading-relaxed text-[var(--text-secondary)] font-normal last:mb-0">
                                {children}
                            </p>
                        );
                    },
                    ul({ children }: any) {
                        return (
                            <ul className="mb-4 space-y-2 list-none pl-3">
                                {children}
                            </ul>
                        );
                    },
                    ol({ children }: any) {
                        return (
                            <ol className="mb-4 space-y-2 list-decimal pl-6 text-[1em] text-[var(--text-secondary)] leading-relaxed">
                                {children}
                            </ol>
                        );
                    },
                    li({ children }: any) {
                        return (
                            <li className="flex items-start gap-2.5 text-[1em] text-[var(--text-secondary)] leading-relaxed">
                                <span className="text-[var(--accent-color)] mt-1.5 shrink-0 text-px-8 select-none">■</span>
                                <div dir="auto" className="flex-1 min-w-0 text-start">
                                    {children}
                                </div>
                            </li>
                        );
                    },
                    blockquote({ children }: any) {
                        const childArray = React.Children.toArray(children);
                        const firstP = childArray.find(
                            (c): c is React.ReactElement => React.isValidElement(c) && (c as React.ReactElement).type === 'p'
                        );
                        const rawText = firstP
                            ? extractPlainText((firstP as React.ReactElement<{ children?: React.ReactNode }>).props?.children)
                            : '';
                        const callout = parseCallout(rawText);

                        if (callout && CALLOUT_CFG[callout.type]) {
                            const cfg = CALLOUT_CFG[callout.type];
                            return (
                                <div className={cn("my-6 p-5 border-l-4 rounded-r-[var(--radius-lg)] select-text shadow-sm", cfg.border, cfg.bg)}>
                                    <div className={cn("flex items-center gap-2 mb-2 text-px-10 font-black uppercase tracking-widest select-none", cfg.text)}>
                                        <span>{cfg.icon}</span>
                                        <span>{cfg.label}</span>
                                    </div>
                                    <div className="text-sm leading-relaxed text-[var(--text-secondary)] m-0">
                                        {callout.content || children}
                                    </div>
                                </div>
                            );
                        }

                        return (
                            <blockquote className="my-6 pl-5 border-l-4 border-[var(--border-color)] italic text-[var(--text-secondary)] text-[1em] select-text">
                                {children}
                            </blockquote>
                        );
                    },
                    table({ children }: any) {
                        return <MarkdownTable>{children}</MarkdownTable>;
                    },
                    thead({ children }: any) {
                        return (
                            <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                                {children}
                            </thead>
                        );
                    },
                    tbody({ children }: any) {
                        return (
                            <tbody className="divide-y divide-[var(--border-color)] bg-[var(--bg-primary)]/40">{children}</tbody>
                        );
                    },
                    tr({ children }: any) {
                        return (
                            <tr className="hover:bg-[var(--bg-secondary)]/70 transition-colors">
                                {children}
                            </tr>
                        );
                    },
                    th({ children }: any) {
                        return (
                            <th className="px-4 py-2.5 text-[0.72em] font-black uppercase tracking-widest text-[var(--text-muted)] whitespace-nowrap border-r border-[var(--border-color)] last:border-r-0 select-none bg-[var(--bg-secondary)]/50">
                                {children}
                            </th>
                        );
                    },
                    td({ children }: any) {
                        return (
                            <td className="px-4 py-2.5 text-[0.85em] font-mono text-[var(--text-primary)] align-top border-r border-[var(--border-color)] last:border-r-0">
                                <div className="w-max max-w-[350px] whitespace-normal break-words leading-relaxed">
                                    {children}
                                </div>
                            </td>
                        );
                    },
                    a({ children, href, ...props }: any) {
                        if (href?.startsWith('#cluaiz-ref=')) {
                            try {
                                const reference = decodeURIComponent(href.slice('#cluaiz-ref='.length));
                                const line = reference.match(/:(L\d+(?:-L\d+)?)$/i);
                                const path = line ? reference.slice(0, -line[0].length) : reference;
                                const isFolder = /[\\/]$/.test(path);
                                const mention: MarkdownReference = { kind: 'mention', path, isFolder, lineRange: line?.[1] };
                                return renderReference ? renderReference(mention) : <>{path}</>;
                            } catch {
                                return <>{children}</>;
                            }
                        }
                        let isFilePath = false;
                        let cleanPath = href || '';
                        let lineRange: string | undefined = undefined;

                        if (cleanPath.startsWith('file:///') || cleanPath.startsWith('file://')) {
                            cleanPath = cleanPath.replace(/^file:\/\/\/?/i, '');
                            if (!cleanPath.match(/^[a-zA-Z]:/) && href.startsWith('file:///')) {
                                cleanPath = '/' + cleanPath;
                            }
                            isFilePath = true;
                        } else if (cleanPath.match(/^[a-zA-Z]:[\\/]/)) {
                            isFilePath = true;
                        } else if (
                            !cleanPath.startsWith('http://') &&
                            !cleanPath.startsWith('https://') &&
                            !cleanPath.startsWith('mailto:') &&
                            !cleanPath.startsWith('#')
                        ) {
                            const lastSegment = cleanPath.split(/[\\/]/).pop() || '';
                            const hasExt = lastSegment.includes('.');
                            const existsInProject = Boolean(isKnownFile?.(cleanPath));
                            if (hasExt || existsInProject) {
                                isFilePath = true;
                            }
                        }

                        if (isFilePath) {
                            try {
                                cleanPath = decodeURIComponent(cleanPath);
                            } catch {}

                            const lineMatch = cleanPath.match(/[#|:](L\d+(?:-L\d+)?)$/i);
                            if (lineMatch) {
                                lineRange = lineMatch[1];
                                cleanPath = cleanPath.slice(0, -lineMatch[0].length);
                            }

                            const displayName = (typeof children === 'string' && children.trim() && !children.startsWith('file://'))
                                ? children.trim()
                                : baseName(cleanPath);

                            const reference: MarkdownReference = { kind: 'link', path: cleanPath, isFolder: false, lineRange, name: displayName };
                            return renderReference ? renderReference(reference) : <>{displayName}</>;
                        }

                        return (
                            <a
                                href={href}
                                target={href?.startsWith("http") ? "_blank" : undefined}
                                rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
                                className="text-[var(--accent-color)] underline underline-offset-4 decoration-[var(--accent-color)]/40 hover:decoration-[var(--accent-color)] transition-all font-medium"
                                {...props}
                            >
                                {children}
                            </a>
                        );
                    },
                    hr() {
                        return <hr className="my-3.5 border-0 h-px bg-gradient-to-r from-transparent via-[var(--border-color)] to-transparent" />;
                    },
                    img({ src, alt }: any) {
                        return (
                            <figure className="my-8">
                                <img src={src} alt={alt ?? ""} className="w-full border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-sm" />
                                {alt && (
                                    <figcaption className="mt-2 text-center text-px-10 font-mono uppercase tracking-widest text-[var(--text-muted)]">
                                        {alt}
                                    </figcaption>
                                )}
                            </figure>
                        );
                    },
                    strong({ children }: any) {
                        return <strong className="font-black text-[var(--text-primary)]">{children}</strong>;
                    },
                    em({ children }: any) {
                        return <em className="not-italic font-semibold text-[var(--text-secondary)]">{children}</em>;
                    }
                }}
            >
                {parsedBody}
            </ReactMarkdown>
        </article>
    );
};
