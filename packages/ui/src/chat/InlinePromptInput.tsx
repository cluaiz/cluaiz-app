import React, { useRef, useState, useImperativeHandle, forwardRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from '../icon/lucide';
import { RichHoverCard } from '../overlay/RichHoverCard';
import { jumpToChatMessage } from './textRange';

/** Last part of a file path ("src/a.ts" gives "a.ts"). */
function extractBaseName(pathStr: string): string {
    if (!pathStr) return '';
    const parts = pathStr.replace(/\\/g, '/').replace(/\/+$/, '').split('/').filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : pathStr;
}

/** Default chip: the name in a small pill with a remove button. The App passes its ContextChip instead. */
function PlainChip({ data, onRemove }: { data: InlineChipData; onRemove: () => void }) {
    return (
        <span className="inline-flex items-center gap-xs px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-tertiary)] text-xs text-[var(--text-primary)]">
            {data.icon}{data.name || data.rawPath}
            <button type="button" onClick={onRemove} aria-label="Remove" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">×</button>
        </span>
    );
}

/**
 * Quote from Ask: the picked text as plain "text" in the field, written like the rest of it (no pill, no colour),
 * cut to one short piece with "…". It is a link: underlined on hover, a click scrolls back to the message and marks
 * the quoted text there. On hover the same card as a file chip (RichHoverCard, above it) shows the whole quote with
 * an Open button (in a portal, so the message list never covers it), and a small
 * remove button floats over the quote's right end, so nothing around it moves. Sent as "text" in the message.
 */
function QuoteChip({ data, onRemove }: { data: InlineChipData; onRemove: () => void }) {
    const quote = data.quote ?? '';
    const open = (e: React.SyntheticEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (data.messageIndex !== undefined) jumpToChatMessage(data.messageIndex, quote);
    };
    return (
        <RichHoverCard title="Quote from the chat" previewText={quote} position="top" usePortal className="align-bottom"
            onOpenInEditor={data.messageIndex !== undefined ? () => jumpToChatMessage(data.messageIndex!, quote) : undefined}>
        <span data-quote-chip role="link" tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={open}
            className="group/quote relative inline-block max-w-[180px] truncate align-bottom cursor-pointer select-none underline-offset-2 decoration-[var(--text-muted)] hover:underline">
            &ldquo;{quote}&rdquo;
            <button type="button" aria-label="Remove quote" title="Remove quote"
                onMouseDown={e => e.preventDefault()}
                onClick={e => { e.preventDefault(); e.stopPropagation(); onRemove(); }}
                className="absolute right-0 top-1/2 -translate-y-1/2 z-sticky grid place-items-center w-4 h-4 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-[var(--shadow-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-0 pointer-events-none group-hover/quote:opacity-100 group-hover/quote:pointer-events-auto transition-opacity duration-fast cursor-pointer">
                <X size={9} strokeWidth={2.5} aria-hidden="true" />
            </button>
        </span>
        </RichHoverCard>
    );
}

export interface InlineChipData {
    id: string;
    type: 'file' | 'folder' | 'skill' | 'quote';
    name?: string;
    rawPath?: string;
    lineRange?: string;
    icon?: React.ReactNode;
    /** type 'quote': the quoted text */
    quote?: string;
    /** type 'quote': index of the message the text was picked in (the chip jumps back to it) */
    messageIndex?: number;
}

/** A file, folder or skill chip: the ones a host draws with renderChip (quote chips are always drawn here). */
export type InlineRefChipData = InlineChipData & { type: 'file' | 'folder' | 'skill' };

/** How a chip is written in the sent text: @[path], @[path:L1-L2], @[skill] or "quote" */
function chipTag(chip: Omit<InlineChipData, 'id'>): string {
    if (chip.type === 'quote') return `"${chip.quote ?? ''}"`;
    const path = chip.rawPath || chip.name || '';
    return chip.lineRange ? `@[${path}:${chip.lineRange}]` : `@[${path}]`;
}

export interface ActiveMountedChip {
    id: string;
    data: InlineChipData;
    el: HTMLElement;
}

export interface InlinePromptInputHandle {
    focus: () => void;
    clear: () => void;
    insertChip: (chip: Omit<InlineChipData, 'id'>) => void;
    insertText: (text: string, atEnd?: boolean) => void;
    getSerializedContent: () => {
        text: string;
        files: { path: string; lineRange?: string; name: string }[];
        skills: string[];
        /** Quote chips in the order of the text; there they are written as "quote" */
        quotes?: { quote: string; messageIndex?: number }[];
    };
    isEmpty: () => boolean;
}

/** One entry of the "@" list: a skill, plugin or connector the user can attach by typing @name */
export interface MentionItem {
    id: string;
    name: string;
    /** Shown on the right of the row: Skill, Plugin, Connector */
    kind: string;
    icon?: React.ReactNode;
    /** "/" list only: rows this row opens in its place (a folder). Typing a name finds them without opening it. */
    items?: MentionItem[];
}

export interface InlinePromptInputProps {
    placeholder?: string;
    /** Typing "@" opens this list at the caret; picking a row removes the typed "@text" and calls onMentionPick */
    mentionItems?: MentionItem[];
    onMentionPick?: (item: MentionItem) => void;
    /** Typing "/" at the start or after a space opens this list, as "@" does */
    slashItems?: MentionItem[];
    onSlashPick?: (item: MentionItem) => void;
    disabled?: boolean;
    onTextChange?: (text: string) => void;
    onSubmit?: (
        serializedText: string,
        contextData: {
            files: { path: string; lineRange?: string; name: string }[];
            skills: string[];
        }
    ) => void;
    onDropFiles?: (files: FileList | any) => void;
    onPasteLargeText?: (text: string) => boolean;
    onDropSnippet?: (id: string, text: string) => void;
    className?: string;
    minHeight?: string;
    maxHeight?: string;
    /** Draws a file, folder or skill chip inside the text. Defaults to a plain name pill. */
    renderChip?: (chip: { id: string; data: InlineRefChipData; onRemove: () => void }) => React.ReactNode;
}

export const InlinePromptInput = forwardRef<InlinePromptInputHandle, InlinePromptInputProps>(({
    placeholder = 'Ask AI...',
    renderChip,
    disabled = false,
    onTextChange,
    onSubmit,
    onDropFiles,
    onPasteLargeText,
    onDropSnippet,
    mentionItems = [],
    onMentionPick,
    slashItems = [],
    onSlashPick,
    className = '',
    minHeight = '24px',
    maxHeight = '160px'
}, ref) => {
    const editorRef = useRef<HTMLDivElement>(null);
    const [activeChips, drawChips] = useState<ActiveMountedChip[]>([]);
    /** The chips as they are now: the content can be read right after a change, before the next render. */
    const chipsRef = useRef(activeChips);
    const setActiveChips = useCallback((change: (now: ActiveMountedChip[]) => ActiveMountedChip[]) => { chipsRef.current = change(chipsRef.current); drawChips(chipsRef.current); }, []);
    const [isEmpty, setIsEmpty] = useState(true);
    const [isFocused, setIsFocused] = useState(false);
    const lastSavedRangeRef = useRef<Range | null>(null);

    // "@" list: the text typed after "@" up to the caret, and the highlighted row
    // `left`: where the list starts, at the typed "@" (px from the input's left edge)
    const [mention, setMention] = useState<{ sign: string; query: string; index: number; left: number; within?: MentionItem } | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const mentionMatches = mention
        ? (mention.sign === '@' ? mentionItems : mention.within?.items
            ?? (mention.query ? slashItems.flatMap(item => [item, ...(item.items ?? []).map(child => ({ ...child, kind: `${child.kind} · ${item.name}` }))]) : slashItems))
            .filter(item => !mention.query || `${item.name} ${mention.sign === '@' ? item.id : item.kind}`.toLowerCase().includes(mention.query.toLowerCase())).slice(0, 50)
        : [];

    /** "@query" or "/query" directly before the caret (at the start or after a space), else null */
    const readMention = useCallback((): { sign: string; query: string } | null => {
        const sel = window.getSelection();
        if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return null;
        const range = sel.getRangeAt(0);
        if (range.startContainer.nodeType !== Node.TEXT_NODE || !editorRef.current?.contains(range.startContainer)) return null;
        const before = (range.startContainer.textContent || '').slice(0, range.startOffset);
        const found = /(?:^|[\s\u00A0])([@/])([^\s@/]{0,40})$/.exec(before);
        return found ? { sign: found[1], query: found[2] } : null;
    }, []);

    /**
     * Left edge for the "@" list: under the typed "@" (the list opened at the input's left edge even when the
     * "@" was typed at the end of a line, owner report 2026-11-29), kept inside the window
     */
    const mentionLeft = useCallback((sign: string): number => {
        const sel = window.getSelection();
        const root = rootRef.current;
        if (!sel || sel.rangeCount === 0 || !root) return 0;
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        const at = (node.textContent || '').slice(0, range.startOffset).lastIndexOf(sign);
        if (node.nodeType !== Node.TEXT_NODE || at < 0) return 0;
        const char = document.createRange();
        char.setStart(node, at);
        char.setEnd(node, at + 1);
        const rect = char.getBoundingClientRect();
        const box = root.getBoundingClientRect();
        const width = 288; // w-72
        const maxLeft = Math.max(0, window.innerWidth - 8 - width - box.left);
        return Math.round(Math.min(Math.max(0, rect.left - box.left), maxLeft));
    }, []);

    // Save caret position inside the editor
    const saveCaretPosition = useCallback(() => {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editorRef.current) {
            const range = sel.getRangeAt(0);
            if (editorRef.current.contains(range.commonAncestorContainer)) {
                lastSavedRangeRef.current = range.cloneRange();
            }
        }
    }, []);

    // Listen to document selectionchange so any caret change inside editor is saved
    useEffect(() => {
        const handleSelectionChange = () => {
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0 && editorRef.current) {
                const range = sel.getRangeAt(0);
                if (editorRef.current.contains(range.commonAncestorContainer)) {
                    lastSavedRangeRef.current = range.cloneRange();
                }
            }
        };
        document.addEventListener('selectionchange', handleSelectionChange);
        return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, []);

    // Focus editor while preserving last caret position or placing caret at the very end
    const focusEditor = useCallback(() => {
        if (!editorRef.current) return;
        editorRef.current.focus();

        const sel = window.getSelection();
        if (!sel) return;

        // 1. If we have a valid saved range inside the editor, restore it
        if (lastSavedRangeRef.current && editorRef.current.contains(lastSavedRangeRef.current.commonAncestorContainer)) {
            sel.removeAllRanges();
            sel.addRange(lastSavedRangeRef.current);
            return;
        }

        // 2. Otherwise place caret at the VERY END of the editor content (never at top)
        const range = document.createRange();
        range.selectNodeContents(editorRef.current);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        lastSavedRangeRef.current = range;
    }, []);

    // The public getter can be called during a parent's render; reads must not set state.
    const readEmpty = useCallback(() => {
        if (!editorRef.current) return true;
        const text = editorRef.current.innerText || '';
        const hasChips = editorRef.current.querySelectorAll('[data-context-chip-host]').length > 0;
        return text.trim() === '' && !hasChips;
    }, []);

    // Input/change events still keep the visual placeholder in sync.
    const checkEmpty = useCallback(() => {
        const empty = readEmpty();
        setIsEmpty(empty);
        return empty;
    }, [readEmpty]);

    // Extract text and context chips on demand, converting rich DOM nodes into clean Markdown for AI
    const serializeEditor = useCallback(() => {
        if (!editorRef.current) {
            return { text: '', files: [], skills: [], quotes: [] };
        }

        const files: { path: string; lineRange?: string; name: string }[] = [];
        const skills: string[] = [];
        const quotes: { quote: string; messageIndex?: number }[] = [];

        const chipLookup = new Map<string, InlineChipData>();
        chipsRef.current.forEach(c => chipLookup.set(c.id, c.data));

        const serializeNode = (node: Node): string => {
            if (node.nodeType === Node.TEXT_NODE) {
                return node.textContent || '';
            }
            if (node.nodeType !== Node.ELEMENT_NODE) {
                return '';
            }

            const el = node as HTMLElement;

            // 1. Context Chips
            if (el.hasAttribute('data-context-chip-host')) {
                const chipId = el.getAttribute('data-chip-id');
                const chip = chipId ? chipLookup.get(chipId) : undefined;
                if (chip) {
                    if (chip.type === 'file' || chip.type === 'folder') {
                        const rawPath = chip.rawPath || chip.name || '';
                        const path = chip.type === 'folder' && !/[\\/]$/.test(rawPath) ? `${rawPath}/` : rawPath;
                        const tag = chip.lineRange ? `@[${path}:${chip.lineRange}]` : `@[${path}]`;
                        files.push({
                            path: rawPath,
                            lineRange: chip.lineRange,
                            name: chip.name || extractBaseName(rawPath)
                        });
                        return ` ${tag} `;
                    } else if (chip.type === 'skill') {
                        const skillName = chip.name || chip.id;
                        skills.push(skillName);
                        return ` @[${skillName}] `;
                    } else if (chip.type === 'quote') {
                        quotes.push({ quote: chip.quote ?? '', messageIndex: chip.messageIndex });
                        return ` ${chipTag(chip)} `;
                    }
                }
                return '';
            }

            // 2. Line breaks
            if (el.tagName === 'BR') {
                return '\n';
            }

            // 3. Serialize children
            let inner = '';
            el.childNodes.forEach(child => {
                inner += serializeNode(child);
            });

            if (el.tagName === 'DIV' || el.tagName === 'P') {
                const hasOnlyChips = el.querySelectorAll('[data-context-chip-host]').length > 0 && !el.innerText?.trim();
                if (hasOnlyChips) {
                    return ` ${inner.trim()} `;
                }
                return `\n${inner}\n`;
            }

            return inner;
        };

        let result = '';
        editorRef.current.childNodes.forEach(child => {
            result += serializeNode(child);
        });

        const cleanText = result.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
        return { text: cleanText, files, skills, quotes };
    }, []);

    // Remove a chip deterministically without infinite loops
    const handleRemoveChip = useCallback((id: string) => {
        if (editorRef.current) {
            const host = editorRef.current.querySelector(`[data-chip-id="${id}"]`);
            if (host && host.parentNode) {
                host.parentNode.removeChild(host);
            }
        }

        setActiveChips(prev => {
            const next = prev.filter(c => c.id !== id);
            return next;
        });

        setTimeout(() => {
            checkEmpty();
            if (onTextChange) {
                const serialized = serializeEditor();
                onTextChange(serialized.text);
            }
        }, 0);
    }, [checkEmpty, onTextChange, serializeEditor]);

    // Insert chip at current caret position or at the end
    const insertChip = useCallback((chipData: Omit<InlineChipData, 'id'>) => {
        if (!editorRef.current) return;

        const id = `chip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newChipData: InlineChipData = { ...chipData, id };

        // Create atomic host span in the DOM
        const hostSpan = document.createElement('span');
        hostSpan.setAttribute('data-context-chip-host', 'true');
        hostSpan.setAttribute('data-chip-id', id);
        hostSpan.setAttribute('data-chip-tag', chipTag(newChipData));
        hostSpan.setAttribute('contenteditable', 'false');
        // A quote flows with the text (it may wrap); file, folder and skill chips are one block
        hostSpan.className = newChipData.type === 'quote' ? 'inline select-all pointer-events-auto' : 'inline-block align-middle select-all pointer-events-auto';

        const spacer = document.createTextNode('\u00A0'); // Non-breaking space after chip

        // Check if there is already an active selection inside the editor, OR use saved range
        const sel = window.getSelection();
        let targetRange: Range | null = null;
        if (sel && sel.rangeCount > 0 && editorRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
            targetRange = sel.getRangeAt(0);
        } else if (lastSavedRangeRef.current && editorRef.current.contains(lastSavedRangeRef.current.commonAncestorContainer)) {
            targetRange = lastSavedRangeRef.current;
        }

        editorRef.current.focus();

        if (targetRange) {
            targetRange.deleteContents();
            targetRange.insertNode(spacer);
            targetRange.insertNode(hostSpan);

            // Move caret right after the spacer
            const newRange = document.createRange();
            newRange.setStartAfter(spacer);
            newRange.collapse(true);
            sel?.removeAllRanges();
            sel?.addRange(newRange);
            lastSavedRangeRef.current = newRange;
        } else {
            // Append at the very end
            editorRef.current.appendChild(hostSpan);
            editorRef.current.appendChild(spacer);

            const newRange = document.createRange();
            newRange.setStartAfter(spacer);
            newRange.collapse(true);
            sel?.removeAllRanges();
            sel?.addRange(newRange);
            lastSavedRangeRef.current = newRange;
        }

        setActiveChips(prev => [...prev, { id, data: newChipData, el: hostSpan }]);
        setIsEmpty(false);

        if (onTextChange) {
            const serialized = serializeEditor();
            onTextChange(serialized.text);
        }
    }, [onTextChange, serializeEditor]);

    // Insert text at caret
    const insertText = useCallback((textToInsert: string, atEnd = false) => {
        if (!editorRef.current) return;
        editorRef.current.focus();
        const sel = window.getSelection();
        let range: Range | null = null;
        if (!atEnd && sel && sel.rangeCount > 0 && editorRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
            range = sel.getRangeAt(0);
        } else {
            range = document.createRange();
            range.selectNodeContents(editorRef.current);
            range.collapse(false);
        }

        const textNode = document.createTextNode(textToInsert);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(range);
        lastSavedRangeRef.current = range;

        checkEmpty();
        if (onTextChange) {
            const serialized = serializeEditor();
            onTextChange(serialized.text);
        }
    }, [checkEmpty, onTextChange, serializeEditor]);

    // Clear entire editor content
    const clear = useCallback(() => {
        if (editorRef.current) {
            editorRef.current.innerHTML = '';
        }
        setActiveChips(() => []);
        setIsEmpty(true);
        lastSavedRangeRef.current = null;
        if (onTextChange) onTextChange('');
    }, [onTextChange]);

    // Expose imperative handle
    useImperativeHandle(ref, () => ({
        focus: focusEditor,
        clear,
        insertChip,
        insertText,
        getSerializedContent: serializeEditor,
        isEmpty: readEmpty
    }), [focusEditor, clear, insertChip, insertText, serializeEditor, readEmpty]);

    /** Removes the typed "@query" before the caret, then hands the row to the parent (which inserts its chip there) */
    const pickMention = (item: MentionItem) => {
        // A row with rows of its own: the list shows those; the typed sign stays so typing still filters
        const group = Boolean(item.items);
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            const node = range.startContainer;
            if (node.nodeType === Node.TEXT_NODE && editorRef.current?.contains(node)) {
                const before = (node.textContent || '').slice(0, range.startOffset);
                const sign = before.lastIndexOf(mention?.sign ?? '@');
                const at = group && sign >= 0 ? sign + 1 : sign;
                if (at >= 0) {
                    const cut = document.createRange();
                    cut.setStart(node, at);
                    cut.setEnd(node, range.startOffset);
                    cut.deleteContents();
                    const caret = document.createRange();
                    caret.setStart(node, at);
                    caret.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(caret);
                    lastSavedRangeRef.current = caret.cloneRange();
                }
            }
        }
        if (group && mention) { setMention({ ...mention, query: '', index: 0, within: item }); return; }
        setMention(null);
        (mention?.sign === '/' ? onSlashPick : onMentionPick)?.(item);
        checkEmpty();
    };

    // Keyboard navigation & Submission handling
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        saveCaretPosition();

        if (mention && mentionMatches.length) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const step = e.key === 'ArrowDown' ? 1 : -1;
                setMention({ ...mention, index: (mention.index + step + mentionMatches.length) % mentionMatches.length });
                return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                pickMention(mentionMatches[Math.min(mention.index, mentionMatches.length - 1)]);
                return;
            }
        }
        if (mention && e.key === 'Escape') {
            e.preventDefault();
            setMention(mention.within ? { ...mention, index: 0, within: undefined } : null);
            return;
        }

        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const { text, files, skills } = serializeEditor();
            if (onSubmit) {
                onSubmit(text, { files, skills });
            }
            return;
        }

        // Clean removal when pressing Backspace right next to a chip
        if (e.key === 'Backspace') {
            const sel = window.getSelection();
            if (sel && sel.isCollapsed && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                const startNode = range.startContainer;
                const offset = range.startOffset;

                let prevNode: Node | null = null;
                if (startNode.nodeType === Node.TEXT_NODE) {
                    if (offset === 0) {
                        prevNode = startNode.previousSibling;
                    }
                } else if (startNode.nodeType === Node.ELEMENT_NODE) {
                    prevNode = (startNode as Element).childNodes[offset - 1] || null;
                }

                if (prevNode && (prevNode as HTMLElement).hasAttribute?.('data-context-chip-host')) {
                    e.preventDefault();
                    const chipId = (prevNode as HTMLElement).getAttribute('data-chip-id');
                    if (chipId) handleRemoveChip(chipId);
                    return;
                }
            }
        }
    };

    // Full path context chip copying (extracts @[path] tags for selected chips)
    const handleCopy = useCallback((e: React.ClipboardEvent) => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0 || !editorRef.current) return;

        const range = selection.getRangeAt(0);
        if (!editorRef.current.contains(range.commonAncestorContainer)) return;

        const clonedFragment = range.cloneContents();
        const chipLookup = new Map<string, InlineChipData>();
        activeChips.forEach(c => chipLookup.set(c.id, c.data));

        let copiedText = '';

        const traverseFragment = (node: Node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                copiedText += node.textContent || '';
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const el = node as HTMLElement;
                if (el.hasAttribute('data-context-chip-host')) {
                    const chipId = el.getAttribute('data-chip-id');
                    const chip = chipId ? chipLookup.get(chipId) : undefined;
                    if (chip) {
                        copiedText += chipTag(chip);
                    } else {
                        copiedText += el.getAttribute('data-chip-tag') || '';
                    }
                } else if (el.tagName === 'BR') {
                    copiedText += '\n';
                } else if (el.tagName === 'DIV' || el.tagName === 'P') {
                    if (copiedText && !copiedText.endsWith('\n')) copiedText += '\n';
                    el.childNodes.forEach(traverseFragment);
                } else {
                    el.childNodes.forEach(traverseFragment);
                }
            }
        };

        clonedFragment.childNodes.forEach(traverseFragment);

        if (copiedText) {
            e.preventDefault();
            e.clipboardData.setData('text/plain', copiedText);
        }
    }, [activeChips]);

    // Cut handling (copies full chip paths and removes selected range)
    const handleCut = useCallback((e: React.ClipboardEvent) => {
        handleCopy(e);
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0 && editorRef.current) {
            const range = selection.getRangeAt(0);
            if (editorRef.current.contains(range.commonAncestorContainer)) {
                range.deleteContents();
                checkEmpty();
                if (onTextChange) {
                    const serialized = serializeEditor();
                    onTextChange(serialized.text);
                }
            }
        }
    }, [handleCopy, checkEmpty, onTextChange, serializeEditor]);

    // Clean paste handling (intercept large text for staging deck, and file clipboard data)
    const handlePaste = (e: React.ClipboardEvent) => {
        // If files are in clipboard (e.g. pasted screenshots, images):
        if (e.clipboardData.files && e.clipboardData.files.length > 0) {
            e.preventDefault();
            if (onDropFiles) {
                onDropFiles(e.clipboardData.files);
                return;
            }
        }

        const text = e.clipboardData.getData('text/plain');
        if (text) {
            // Check for large text paste (market standard: >800 chars or >12 lines)
            const lineCount = text.split('\n').length;
            if (onPasteLargeText && (text.length >= 800 || lineCount >= 12)) {
                const handled = onPasteLargeText(text);
                if (handled) {
                    e.preventDefault();
                    return;
                }
            }
            e.preventDefault();
            insertText(text);
        }
    };

    // Drag and Drop handling
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (document.caretRangeFromPoint) {
            const range = document.caretRangeFromPoint(e.clientX, e.clientY);
            if (range && editorRef.current?.contains(range.commonAncestorContainer)) {
                const sel = window.getSelection();
                sel?.removeAllRanges();
                sel?.addRange(range);
                lastSavedRangeRef.current = range;
            }
        }

        // 0. Dragged pasted text snippet from staging deck back into input
        const pastedSnippet = e.dataTransfer.getData('application/cluaiz-pasted-text');
        const snippetId = e.dataTransfer.getData('application/cluaiz-snippet-id');
        if (pastedSnippet || snippetId) {
            if (pastedSnippet) insertText(pastedSnippet);
            if (onDropSnippet && snippetId) {
                onDropSnippet(snippetId, pastedSnippet);
            }
            return;
        }

        // 1. Custom workspace path
        const customData = e.dataTransfer.getData('application/cluaiz-path');
        if (customData) {
            try {
                const parsed = JSON.parse(customData);
                if (parsed.path) {
                    insertChip({
                        type: parsed.isFolder ? 'folder' : 'file',
                        name: parsed.name || extractBaseName(parsed.path),
                        rawPath: parsed.path
                    });
                    return;
                }
            } catch (err) { }
        }

        // 2. Native OS files
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            if (onDropFiles) {
                onDropFiles(e.dataTransfer.files);
            } else {
                Array.from(e.dataTransfer.files).forEach((file: any) => {
                    const realPath = file.path || file.name;
                    const isDir = Boolean((file as any).isDirectory || (!file.type && !file.name.includes('.')));
                    insertChip({
                        type: isDir ? 'folder' : 'file',
                        name: file.name,
                        rawPath: realPath
                    });
                });
            }
            return;
        }

        // 3. Plain text
        const text = e.dataTransfer.getData('text/plain');
        if (text) {
            const trimmed = text.trim();
            if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') &&
                (trimmed.match(/^[a-zA-Z]:[\\/]/) || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('.\\'))) {
                insertChip({
                    type: 'file',
                    name: extractBaseName(trimmed),
                    rawPath: trimmed
                });
            } else {
                insertText(text);
            }
        }
    };

    return (
        <div ref={rootRef} className={`relative flex-1 min-w-0 w-full flex items-center ${className}`}>
            {/* Shown when unfocused with no text and no chip. Spaces and breaks do not count: a browser leaves a <br> in a cleared field */}
            {isEmpty && !isFocused && (
                <div className="absolute inset-y-0 left-0 flex items-center pointer-events-none select-none text-base font-medium leading-[24px] text-[var(--text-muted)] truncate max-w-full">
                    {placeholder}
                </div>
            )}

            {/* Core ContentEditable Prompt Surface */}
            <div
                ref={editorRef}
                contentEditable={!disabled}
                role="textbox"
                aria-label={placeholder || 'Message'}
                aria-multiline="true"
                dir="auto"
                tabIndex={0}
                onFocus={() => setIsFocused(true)}
                onInput={() => {
                    checkEmpty();
                    saveCaretPosition();
                    if (mentionItems.length || slashItems.length) {
                        const typed = readMention();
                        setMention(typed && { ...typed, index: 0, left: mentionLeft(typed.sign), within: typed.sign === '/' ? mention?.within : undefined });
                    }
                    if (onTextChange) {
                        const serialized = serializeEditor();
                        onTextChange(serialized.text);
                    }
                }}
                onKeyDown={handleKeyDown}
                onKeyUp={saveCaretPosition}
                onMouseUp={saveCaretPosition}
                onClick={saveCaretPosition}
                onBlur={() => { setIsFocused(false); checkEmpty(); saveCaretPosition(); window.setTimeout(() => setMention(null), 150); }}
                onCopy={handleCopy}
                onCut={handleCut}
                onPaste={handlePaste}
                onDrop={handleDrop}
                onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                }}
                style={{
                    minHeight,
                    maxHeight,
                    lineHeight: '24px'
                }}
                className="w-full bg-transparent border-0 outline-none text-base font-medium text-[var(--text-primary)] resize-none overflow-y-auto custom-scrollbar break-words whitespace-pre-wrap focus:outline-none selection:bg-[var(--accent-color)] selection:text-[var(--accent-contrast,#ffffff)]"
            />

            {/* "@" or "/" list above the input; click or Enter picks one */}
            {mention && (mentionMatches.length > 0 || mention.within) && (
                <div
                    role="listbox"
                    style={{ left: mention.left }}
                    className="absolute bottom-[calc(100%+10px)] z-dropdown w-72 max-w-[calc(100vw-1rem)] max-h-64 overflow-y-auto custom-scrollbar rounded-[var(--radius-lg)] bg-[var(--bg-primary)] shadow-[var(--shadow-overlay)] p-xs"
                    onMouseDown={e => e.preventDefault()}
                >
                    {mention.within && <button type="button" aria-label={`Back from ${mention.within.name}`}
                        onClick={() => setMention({ ...mention, index: 0, within: undefined })}
                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-left cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                        <span aria-hidden="true">←</span>{mention.within.name}
                    </button>}
                    {mentionMatches.length === 0 && <p className="px-2.5 py-1.5 text-sm text-[var(--text-muted)]">Nothing here</p>}
                    {mentionMatches.map((item, index) => (
                        <button
                            key={`${item.kind}:${item.id}`}
                            type="button"
                            role="option"
                            aria-selected={index === mention.index}
                            onMouseEnter={() => setMention({ ...mention, index })}
                            onClick={() => pickMention(item)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium text-left cursor-pointer ${index === mention.index ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                        >
                            <span className="w-4 h-4 shrink-0 flex items-center justify-center text-[var(--text-muted)]">{item.icon}</span>
                            <span className="flex-1 truncate">{item.name}</span>
                            <span className="text-2xs text-[var(--text-muted)] shrink-0">{item.kind}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* React Portals directly mounted to active chip elements */}
            {activeChips.map(chip => (
                createPortal(
                    <React.Fragment key={chip.id}>
                        {chip.data.type === 'quote'
                            ? <QuoteChip data={chip.data} onRemove={() => handleRemoveChip(chip.id)} />
                            : renderChip
                            ? renderChip({ id: chip.id, data: chip.data as InlineRefChipData, onRemove: () => handleRemoveChip(chip.id) })
                            : <PlainChip data={chip.data} onRemove={() => handleRemoveChip(chip.id)} />}
                    </React.Fragment>,
                    chip.el,
                    chip.id
                )
            ))}
        </div>
    );
});

InlinePromptInput.displayName = 'InlinePromptInput';
