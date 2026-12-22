import React, { useState, useEffect } from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { IconButton } from '@cluaiz/ui/button';
import { MarkdownRenderer as DefaultMarkdownRenderer } from '@cluaiz/ui/markdown';
import { CodeEditor } from '@cluaiz/ui/code';
import { PreviewShell } from './PreviewShell';
import type { PreviewHeaderOptions } from './types';

export interface MarkdownPreviewProps extends PreviewHeaderOptions {
    filePath?: string;
    fileName: string;
    content: string;
    onChange?: (val: string) => void;
    allowCode?: boolean;
    readOnly?: boolean;
    renderMarkdown?: (content: string) => React.ReactNode;
    onAskAi?: (selection: { path: string; name: string; selectedText: string; language: string }) => void;
}

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
    filePath,
    fileName,
    content,
    onChange,
    allowCode = true,
    readOnly = false,
    renderMarkdown,
    onAskAi,
    showHeader,
    hideHeader = false,
    headerTitle,
    headerMeta,
    headerLeft,
    headerActions,
    showFullscreen,
    showPopup,
    showDownload,
    onDownload,
    onOpenPopup,
}) => {
    const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
    const [floatingAction, setFloatingAction] = useState<{ x: number; y: number; text: string } | null>(null);

    const handleMouseUp = () => {
        if (!onAskAi) return;
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed) {
            const text = selection.toString().trim();
            if (text.length > 0) {
                const rect = selection.getRangeAt(0).getBoundingClientRect();
                setFloatingAction({ x: rect.left + rect.width / 2, y: rect.top - 8, text });
                return;
            }
        }
        setFloatingAction(null);
    };

    useEffect(() => {
        if (!onAskAi) return;
        const handleMouseDownOutside = (e: MouseEvent) => {
            if (!(e.target as HTMLElement).closest('.ask-ai-floating-popover')) setFloatingAction(null);
        };
        document.addEventListener('mousedown', handleMouseDownOutside);
        return () => document.removeEventListener('mousedown', handleMouseDownOutside);
    }, [onAskAi]);

    // Strict --control-h-xs (28px) icon toggles so the 40px header never overflows.
    const modeToggle = allowCode ? (
        <div className="flex items-center gap-xs">
            <IconButton
                size="xs"
                iconSize={14}
                active={viewMode === 'preview'}
                onClick={() => setViewMode('preview')}
                aria-label="Preview markdown"
                title="Preview"
            >
                <Lucide.Eye aria-hidden="true" />
            </IconButton>
            <IconButton
                size="xs"
                iconSize={14}
                active={viewMode === 'code'}
                onClick={() => setViewMode('code')}
                aria-label="View markdown source"
                title="Source code"
            >
                <Lucide.Code aria-hidden="true" />
            </IconButton>
        </div>
    ) : null;

    return (
        <PreviewShell
            fileName={fileName}
            headerIcon={<Lucide.BookOpen className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
            headerTitle={headerTitle}
            headerMeta={headerMeta ?? (viewMode === 'preview' ? 'MD' : 'Source')}
            headerLeft={headerLeft}
            headerActions={headerActions}
            viewActions={modeToggle}
            showHeader={showHeader}
            hideHeader={hideHeader}
            showFullscreen={showFullscreen}
            showPopup={showPopup}
            showDownload={showDownload}
            onDownload={onDownload}
            onOpenPopup={onOpenPopup}
            downloadText={content}
            downloadMimeType="text/markdown;charset=utf-8"
            className="font-[family-name:var(--font-family)]"
        >
            <div className="relative min-h-0 flex-1 overflow-hidden select-text" onMouseUp={handleMouseUp}>
                {viewMode === 'preview' || !allowCode ? (
                    <div className="custom-scrollbar h-full w-full overflow-y-auto bg-[var(--bg-primary)] p-xl select-text">
                        <div className="mx-auto max-w-5xl select-text">
                            {renderMarkdown ? renderMarkdown(content) : <DefaultMarkdownRenderer content={content} />}
                        </div>
                    </div>
                ) : (
                    <CodeEditor
                        value={content}
                        language="markdown"
                        filePath={filePath}
                        fileName={fileName}
                        onChange={readOnly ? undefined : (newVal) => onChange?.(newVal)}
                        readOnly={readOnly}
                        height="100%"
                        className="h-full rounded-none border-0 shadow-none"
                        showToolbar={false}
                    />
                )}
            </div>

            {onAskAi && floatingAction && (
                <div
                    className="ask-ai-floating-popover fixed z-[var(--z-overlay)] flex -translate-x-1/2 -translate-y-full items-center gap-xs rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-xs shadow-[var(--shadow-overlay)] backdrop-blur-md"
                    style={{ left: floatingAction.x, top: floatingAction.y }}
                >
                    <button
                        type="button"
                        onClick={() => {
                            onAskAi({ path: filePath || fileName, name: fileName, selectedText: floatingAction.text, language: 'markdown' });
                            setFloatingAction(null);
                            window.getSelection()?.removeAllRanges();
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--accent-color)] px-2.5 py-xs text-sm font-semibold text-[var(--accent-contrast)] shadow-xs transition-opacity hover:opacity-90"
                    >
                        <Lucide.Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ask AI</span>
                    </button>
                </div>
            )}
        </PreviewShell>
    );
};
