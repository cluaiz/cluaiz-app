import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download, FileCode, FileImage, FileText, Globe, Loader2, Maximize2, Minimize2, X } from '../../icon/lucide';
import { Button, IconButton } from '../../button';
import { PageBar } from '../../layout/PageBar';
import { Tabs } from '../../navigation/Tabs';
import { saveFile } from '../chatExport';
import { internetHosts, laterArtifact, readArtifact, type ArtifactKind, type ChatArtifact } from './artifact';
import { PageFrame, type PageFrameProps } from './PageFrame';
import { useWritten } from './useWritten';

const ICONS = { page: FileCode, drawing: FileImage, document: FileText };
const WORDS: Record<ArtifactKind, string> = { page: 'Web page', drawing: 'Drawing', document: 'Document' };
const TYPES: Record<ArtifactKind, string> = { page: 'text/html', drawing: 'image/svg+xml', document: 'text/markdown' };

export interface ChatArtifactCardProps {
    language: string;
    /** The text of the block, also while it is still being written */
    value: string;
    /** It is shown beside the chat now */
    open?: boolean;
    onOpen: (artifact: ChatArtifact, writing: boolean) => void;
    /** Called with the newer text while the card is `open` and the model still writes */
    onGrow?: (artifact: ChatArtifact, writing: boolean) => void;
    /** A short word behind the kind and the lines, such as "Saved"; shown when the text is complete */
    note?: string;
    /** Shown when the block is plain code after all */
    fallback: React.ReactNode;
}

/** A page, drawing or document of an answer as one card with its name; a click opens it. */
export const ChatArtifactCard: React.FC<ChatArtifactCardProps> = ({ language, value, open = false, onOpen, onGrow, note, fallback }) => {
    const { text, done } = useWritten(value);
    // Once opened it stays a card: back as plain code it could not tell the open view its last text
    const opened = useRef(false), held = useRef<ChatArtifact | null>(null);
    opened.current ||= open;
    const kept = opened.current;
    const artifact = useMemo(() => kept ? laterArtifact(language, text, held.current) : readArtifact(language, text, !done), [language, text, done, kept]);
    if (artifact && artifact !== 'unknown') held.current = artifact;
    const grow = useRef(onGrow);
    grow.current = onGrow;
    useEffect(() => { if (open && artifact && artifact !== 'unknown') grow.current?.(artifact, !done); }, [open, artifact, done]);
    if (!artifact || (artifact === 'unknown' && done)) return <>{fallback}</>;
    if (artifact === 'unknown') return <div role="status" aria-label="Writing" className="my-lg h-16 animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] motion-reduce:animate-none" />;
    const Icon = ICONS[artifact.kind];
    return (
        <button type="button" data-chat-artifact={artifact.kind} aria-expanded={open} onClick={() => onOpen(artifact, !done)}
            className={`group my-lg flex h-16 w-full min-w-0 items-center gap-md rounded-[var(--radius-lg)] border bg-[var(--bg-primary)] px-md text-left transition-colors hover:bg-[var(--bg-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-color)] ${open ? 'border-[var(--accent-color)]' : 'border-[var(--border-color)]'}`}>
            <Icon className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{artifact.title}</span>
                <span className="block truncate text-xs tabular-nums text-[var(--text-muted)]">{done ? WORDS[artifact.kind] : 'Writing'} · {artifact.lines} {artifact.lines === 1 ? 'line' : 'lines'}{done && note ? ` · ${note}` : ''}</span>
            </span>
            {done ? <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)]" aria-hidden="true" />
                : <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--text-muted)] motion-reduce:animate-none" aria-hidden="true" />}
        </button>
    );
};

export interface ChatArtifactViewProps {
    artifact: ChatArtifact;
    /** The model still writes it: its text is shown, and the preview waits for the end */
    writing?: boolean;
    /** The X at the right end */
    onClose?: () => void;
    /** The back arrow, for a view that fills its page */
    onBack?: () => void;
    /** More buttons of the bar, before the X */
    actions?: React.ReactNode;
    maximized?: boolean;
    onToggleMaximized?: () => void;
    /** Draws the text; default: plain text */
    renderCode?: (artifact: ChatArtifact) => React.ReactNode;
    /** Draws a document; default: its text */
    renderDocument?: (text: string) => React.ReactNode;
    /** Where the App serves the closed frame of a page */
    frameAddress?: PageFrameProps['frameAddress'];
    /** Fills the place of a page or a drawing until its closed frame has it */
    waiting?: PageFrameProps['waiting'];
    /** False: no download button, for a file that is on this computer already. Default true */
    download?: boolean;
}

/** An artifact with its preview, its text, copy and download. Fills the pane or dialog it stands in. */
export const ChatArtifactView: React.FC<ChatArtifactViewProps> = ({ artifact, writing = false, onClose, onBack, actions, maximized = false, onToggleMaximized, renderCode, renderDocument, frameAddress, waiting, download = true }) => {
    const { kind, title, file, text } = artifact;
    const [picked, setPicked] = useState<'preview' | 'code' | null>(null);
    const [copied, setCopied] = useState(false);
    // Allowed for this page only, and only for the hosts that were on the button
    const [allowed, setAllowed] = useState<string[]>([]);
    const view = writing && kind !== 'document' ? 'code' : picked ?? 'preview';
    const running = view === 'preview' && kind !== 'document';
    const hosts = useMemo(() => running && kind === 'page' ? internetHosts(text) : [], [running, kind, text]);
    const wanted = hosts.filter(host => !allowed.includes(host));
    const copy = () => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); };
    const Icon = ICONS[kind];
    // While it is written: no editor, which would colour the whole text at each step. Reversed, the box stays at the newest line by itself.
    const code = !writing && renderCode?.(artifact) || <div className="flex h-full flex-col-reverse overflow-auto custom-scrollbar">
        <pre className="mb-auto mt-0 whitespace-pre-wrap p-md font-mono text-sm text-[var(--text-primary)] [overflow-wrap:anywhere]">{text}</pre>
    </div>;
    return (
        <section aria-label={title} data-chat-artifact-view={kind} className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-[var(--bg-primary)]">
            <PageBar className="bg-[var(--bg-secondary)]" onBack={onBack} icon={<Icon className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />} title={title}
                actions={<div className="flex items-center gap-xs">
                    <Tabs size="xs" variant="segment" overflow={false} aria-label="View" value={view} onChange={setPicked}
                        items={[{ id: 'preview', label: 'Preview', disabled: writing && kind !== 'document' }, { id: 'code', label: 'Code' }]} />
                    <IconButton size="sm" onClick={copy} aria-label={copied ? 'Copied' : 'Copy'} title={copied ? 'Copied' : 'Copy'}>
                        {copied ? <Check className="text-[var(--status-success)]" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    </IconButton>
                    {download && <IconButton size="sm" disabled={writing} onClick={() => saveFile(file, text, TYPES[kind])} aria-label={`Download ${file}`} title={`Download ${file}`}><Download aria-hidden="true" /></IconButton>}
                    {onToggleMaximized && <IconButton size="sm" onClick={onToggleMaximized} aria-label={maximized ? 'Restore size' : 'Maximize'} title={maximized ? 'Restore size' : 'Maximize'}>
                        {maximized ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
                    </IconButton>}
                    {actions}
                    {onClose && <IconButton size="sm" onClick={onClose} aria-label="Close" title="Close"><X aria-hidden="true" /></IconButton>}
                </div>} />
            {running && wanted.length > 0 && (
                <div role="note" className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-xs text-xs text-[var(--text-secondary)]">
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words">This page asks for files from {wanted.join(', ')}. They are not loaded.</span>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setAllowed(hosts)}>Load them</Button>
                </div>
            )}
            <div className="min-h-0 flex-1 overflow-hidden">
                {view === 'code' ? code
                    : kind === 'document' ? <div className="h-full overflow-auto p-xl custom-scrollbar"><div className="mx-auto max-w-[760px] text-sm">{renderDocument?.(text) ?? code}</div></div>
                        : <PageFrame artifact={artifact} hosts={hosts.filter(host => allowed.includes(host))} frameAddress={frameAddress} waiting={waiting} />}
            </div>
        </section>
    );
};
