import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as NotebookIcons from '../icons';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@cluaiz/ui/button';
import { TextArea } from '@cluaiz/ui/input';
import { Input } from '@cluaiz/ui/input';
import { Tooltip } from '@cluaiz/ui/feedback';
import { BrainEditor } from '../editor/NotebookRichEditor';
import { NotebookIcon } from './NotebookIcon';
import {
    Notebook,
    useNotebookStore,
    COVER_THEMES,
    DEFAULT_ICONS
} from '../../../store/notebook/useNotebookStore';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';
const { ArrowLeft, Save, Loader2, Download, Sparkles, Trash2, Calendar, X, FolderGit2, FileText } = NotebookIcons;

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

// Auto-resizing textarea
const AutoResizeTextarea: React.FC<{
    value: string;
    onChange: (val: string) => void;
    maxLength?: number;
    placeholder?: string;
    rows?: number;
    className?: string;
}> = ({ value, onChange, maxLength, placeholder, rows = 2, className }) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 220)}px`;
        }
    }, [value]);

    return (
        <TextArea variant="bare"
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            maxLength={maxLength}
            placeholder={placeholder}
            rows={rows}
            className={`w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent-color)] resize-none transition-all ${className}`}
        />
    );
};

interface PageEditorWorkspaceProps {
    page: Notebook;
    onBack: () => void;
}

export const PageEditorWorkspace: React.FC<PageEditorWorkspaceProps> = ({ page, onBack }) => {
    const { updateItem } = useNotebookStore();

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const [tagInput, setTagInput] = useState('');
    const [isIconPickerOpen, setIsIconPickerOpen] = useState(false);

    const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        return () => {
            if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
        };
    }, []);

    // Handle Editor Content Change with Debounced Auto-save
    const handleEditorChange = useCallback(
        (content: any, html?: string, text?: string) => {
            setIsDirty(true);
            setIsSaving(true);

            if (autoSaveTimerRef.current) {
                clearTimeout(autoSaveTimerRef.current);
            }

            autoSaveTimerRef.current = setTimeout(() => {
                let detectedTitle = page.title;
                if (html) {
                    const match = html.match(/<h1[^>]*>(.*?)<\/h1>/);
                    if (match) {
                        const h1 = match[1].replace(/<[^>]+>/g, '').trim();
                        if (h1 && h1 !== 'Untitled' && h1 !== 'Untitled Document') {
                            detectedTitle = h1;
                        }
                    }
                }

                updateItem(page.id, {
                    content,
                    htmlContent: html,
                    textContent: text,
                    title: detectedTitle,
                });

                setIsSaving(false);
                setIsDirty(false);
            }, 600);
        },
        [page.id, page.title, updateItem]
    );

    const handleManualSave = () => {
        setIsSaving(true);
        updateItem(page.id, { updatedAt: Date.now() });
        setTimeout(() => {
            setIsSaving(false);
            setIsDirty(false);
        }, 400);
    };

    const handleExportMarkdown = () => {
        const content = page.textContent || `# ${page.title}\n\n${page.description || ''}`;
        const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleAddTag = () => {
        const val = tagInput.trim();
        if (!val || page.tags.includes(val) || page.tags.length >= 10) return;
        updateItem(page.id, { tags: [...page.tags, val] });
        setTagInput('');
    };

    const handleRemoveTag = (tagToRemove: string) => {
        updateItem(page.id, { tags: page.tags.filter((t) => t !== tagToRemove) });
    };

    return (
        <div className="flex flex-1 overflow-hidden relative items-stretch h-full">
            {/* Center Rich Text Editor */}
            <main className="flex-1 bg-[var(--bg-primary)] transition-all duration-slow ease-standard relative overflow-y-auto">
                {/* Editor Secondary Action Bar */}
                <div className="sticky top-0 z-30 bg-[var(--bg-primary)]/80 backdrop-blur-md px-xl py-sm border-b border-[var(--border-color)]/60 flex items-center justify-between">
                    <div className="flex items-center gap-md">
                        {/* Back to the notebook this page is in (the Work bar is hidden inside a project) */}
                        <Tooltip title="Back" position="bottom">
                            <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="h-8 w-8 rounded-lg">
                                <ArrowLeft size="sm" />
                            </Button>
                        </Tooltip>
                        {/* Page Icon Picker Trigger */}
                        <div className="relative">
                            <Button variant="bare"
                                type="button"
                                onClick={() => setIsIconPickerOpen(!isIconPickerOpen)}
                                className="w-8 h-8 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] border border-[var(--border-color)] flex items-center justify-center text-lg cursor-pointer transition-all"
                            >
                                <NotebookIcon icon={page.icon || '📑'} />
                            </Button>

                            {isIconPickerOpen && (
                                <div className="absolute top-10 left-0 z-dropdown p-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-[var(--shadow-overlay)] flex flex-wrap gap-1.5 w-52">
                                    {DEFAULT_ICONS.map((emoji) => (
                                        <Button variant="bare"
                                            key={emoji}
                                            type="button"
                                            onClick={() => {
                                                updateItem(page.id, { icon: emoji });
                                                setIsIconPickerOpen(false);
                                            }}
                                            className="w-7 h-7 rounded-lg text-base hover:bg-[var(--state-hover)] flex items-center justify-center cursor-pointer"
                                        >
                                            {emoji}
                                        </Button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <span className="text-sm font-semibold text-[var(--text-muted)] truncate max-w-[200px] sm:max-w-md">
                            {page.title}
                        </span>
                    </div>

                    <div className="flex items-center gap-sm">
                        {/* Sync Status */}
                        <div className="flex items-center h-7 px-2.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)]">
                            <AnimatePresence mode="wait">
                                {isSaving || isDirty ? (
                                    <motion.div
                                        key="saving"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="flex items-center gap-1.5"
                                    >
                                        <Loader2 className="h-2.5 w-2.5 animate-spin text-[var(--accent-color)]" />
                                        <span className="text-px-9 font-bold text-[var(--text-secondary)] uppercase">Saving</span>
                                    </motion.div>
                                ) : (
                                    <motion.div
                                        key="saved"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="flex items-center gap-1.5"
                                    >
                                        <div className="h-1.5 w-1.5 rounded-full bg-[var(--status-success)]" />
                                        <span className="text-px-9 font-bold text-[var(--text-muted)] uppercase">Saved</span>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <Tooltip title="Export Markdown" position="bottom">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleExportMarkdown}
                                className="h-7 w-7 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                                <Download className="w-3.5 h-3.5" />
                            </Button>
                        </Tooltip>

                        <Tooltip title={sidebarOpen ? 'Hide Tools' : 'Show Tools'} position="bottom">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSidebarOpen(!sidebarOpen)}
                                className={cn(
                                    'h-7 w-7 rounded-lg',
                                    sidebarOpen ? 'bg-[var(--bg-secondary)] text-[var(--accent-color)]' : 'text-[var(--text-muted)]'
                                )}
                            >
                                <SidebarToggleIcon side="right" open={sidebarOpen} size={14} />
                            </Button>
                        </Tooltip>
                    </div>
                </div>

                {/* Rich BrainEditor */}
                <div className="mx-auto min-h-full max-w-[1100px] px-xl sm:px-12 pt-xl pb-40">
                    <BrainEditor
                        key={page.id}
                        initialContent={page.content}
                        onChange={handleEditorChange}
                        className="w-full"
                    />
                </div>
            </main>

            {/* Collapsible Page Tools Inspector */}
            <AnimatePresence>
                {sidebarOpen && (
                    <motion.aside
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: 320, opacity: 1 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                        className="flex-none bg-[var(--bg-secondary)]/50 backdrop-blur-md border-l border-[var(--border-color)] flex flex-col z-30 overflow-hidden"
                    >
                        <div className="p-3.5 border-b border-[var(--border-color)] flex items-center justify-between">
                            <span className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                <span>Page Blueprint</span>
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSidebarOpen(false)}
                                className="h-6 w-6 rounded-lg text-[var(--text-muted)]"
                            >
                                <X className="w-3.5 h-3.5" />
                            </Button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-lg space-y-lg">
                            {/* Title */}
                            <div>
                                <label className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-xs">
                                    Page Title
                                </label>
                                <Input
                                    value={page.title}
                                    onChange={(e) => updateItem(page.id, { title: e.target.value })}
                                    className="h-8 text-sm font-semibold rounded-lg bg-[var(--bg-primary)]"
                                    placeholder="Page title..."
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <label className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-xs">
                                    Description
                                </label>
                                <AutoResizeTextarea
                                    value={page.description || ''}
                                    onChange={(val) => updateItem(page.id, { description: val })}
                                    maxLength={300}
                                    placeholder="Brief summary..."
                                    className="bg-[var(--bg-primary)]"
                                />
                            </div>

                            {/* AI Intent Blueprint */}
                            <div>
                                <label className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-xs flex items-center gap-xs">
                                    <Sparkles className="w-3 h-3 text-[var(--accent-color)]" />
                                    <span>AI Intent / Prompt Blueprint</span>
                                </label>
                                <AutoResizeTextarea
                                    value={page.aiIntent || ''}
                                    onChange={(val) => updateItem(page.id, { aiIntent: val })}
                                    maxLength={300}
                                    placeholder="Specific system instructions when querying this doc..."
                                    className="bg-[var(--bg-primary)]"
                                />
                            </div>

                            {/* Tags */}
                            <div>
                                <label className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-xs">
                                    Tags
                                </label>
                                <div className="flex items-center gap-sm mb-sm">
                                    <Input
                                        value={tagInput}
                                        onChange={(e) => setTagInput(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                                        placeholder="Add tag..."
                                        className="h-7 text-sm rounded-lg bg-[var(--bg-primary)]"
                                    />
                                    <Button
                                        size="sm"
                                        onClick={handleAddTag}
                                        disabled={!tagInput.trim()}
                                        className="h-7 px-2.5 rounded-lg text-sm"
                                    >
                                        Add
                                    </Button>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {page.tags?.map((tag) => (
                                        <span
                                            key={tag}
                                            className="inline-flex items-center gap-xs px-sm py-0.5 rounded-md text-2xs font-medium bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)]"
                                        >
                                            #{tag}
                                            <Button variant="bare" onClick={() => handleRemoveTag(tag)} className="hover:text-[var(--status-error)] cursor-pointer">
                                                <X className="w-2.5 h-2.5" />
                                            </Button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Telemetry card */}
                            <div className="p-md rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-1.5 text-sm">
                                <div className="text-2xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-xs">
                                    Telemetry
                                </div>
                                <div className="flex items-center justify-between text-[var(--text-muted)]">
                                    <span>Characters:</span>
                                    <span className="font-semibold text-[var(--text-primary)]">{page.textContent?.length || 0}</span>
                                </div>
                                <div className="flex items-center justify-between text-[var(--text-muted)]">
                                    <span>Approx Tokens:</span>
                                    <span className="font-semibold text-[var(--text-primary)]">{Math.ceil((page.textContent?.length || 0) / 4)}</span>
                                </div>
                            </div>
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>
        </div>
    );
};
