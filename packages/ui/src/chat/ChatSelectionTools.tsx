import React from 'react';
import { Copy, Trash2, X, Reply } from '../icon';
import { Button } from '../button';

export interface ChatMessageSelectionBarProps {
    selectedIndices: number[];
    /** Only `text` is read: Copy joins the selected texts in message order. */
    messages: { text: string }[];
    readOnly: boolean;
    onClear: () => void;
    onDeleteIndices: (indices: number[]) => void;
}

/** Bottom bar for copying or deleting multi-selected chat messages. */
export const ChatMessageSelectionBar: React.FC<ChatMessageSelectionBarProps> = ({
    selectedIndices,
    messages,
    readOnly,
    onClear,
    onDeleteIndices,
}) => (
    <div className="flex-shrink-0 bg-[var(--bg-primary)] border border-[var(--border-color)] p-md mx-sm mb-sm rounded-[var(--radius-lg)] flex items-center justify-between shadow-[var(--shadow-lg)]">
        <div className="flex items-center gap-md">
            <Button variant="bare"
                onClick={onClear}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-[var(--radius-md)] hover:bg-[var(--state-hover)]"
            >
                <X size={20} />
            </Button>
            <span className="text-[var(--text-primary)] font-bold text-base">{selectedIndices.length} Selected</span>
        </div>
        <div className="flex items-center gap-sm">
            <Button variant="bare"
                onClick={() => {
                    if (selectedIndices.length === 0) return;
                    const textToCopy = [...selectedIndices].sort((a, b) => a - b).map(i => messages[i].text).join('\n\n');
                    navigator.clipboard.writeText(textToCopy);
                    onClear();
                }}
                disabled={selectedIndices.length === 0}
                className="flex items-center gap-1.5 px-md py-1.5 rounded-[var(--radius-lg)] text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors font-medium text-base disabled:opacity-disabled"
            >
                <Copy size={16} /> Copy
            </Button>
            {!readOnly && (
                <Button variant="bare"
                    onClick={() => {
                        if (selectedIndices.length === 0) return;
                        onDeleteIndices([...selectedIndices].sort((a, b) => b - a));
                        onClear();
                    }}
                    disabled={selectedIndices.length === 0}
                    className="flex items-center gap-1.5 px-md py-1.5 rounded-[var(--radius-lg)] text-[var(--status-error)] hover:bg-[var(--status-error)]/10 transition-colors font-medium text-base disabled:opacity-disabled"
                >
                    <Trash2 size={16} /> Delete
                </Button>
            )}
        </div>
    </div>
);

export interface TextSelectionPopoverProps {
    selectionMenu: { x: number; y: number; text: string; messageIndex: number };
    readOnly: boolean;
    onReply: (reply: { text: string; messageIndex: number; type: 'selection' }) => void;
    onClose: () => void;
}

/** Floating Copy/Reply popover shown above highlighted message text. */
export const TextSelectionPopover: React.FC<TextSelectionPopoverProps> = ({
    selectionMenu,
    readOnly,
    onReply,
    onClose,
}) => (
    <div
        className="fixed z-overlay flex items-center gap-0.5 p-xs rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/95 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] -translate-x-1/2 -translate-y-full select-none"
        style={{ left: selectionMenu.x, top: selectionMenu.y - 10, borderStyle: 'var(--border-style)' }}
        onMouseDown={(e) => e.stopPropagation()}
    >
        {[
            { label: 'Copy', icon: Copy, run: () => navigator.clipboard.writeText(selectionMenu.text) },
            ...(!readOnly ? [{ label: 'Reply', icon: Reply, run: () => onReply({ text: selectionMenu.text, messageIndex: selectionMenu.messageIndex, type: 'selection' }) }] : []),
        ].map(({ label, icon: Icon, run }) => (
            <Button variant="bare"
                key={label}
                type="button"
                className="group flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-md)] text-px-13 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                onMouseDown={(e) => {
                    e.preventDefault();
                    run();
                    onClose();
                    window.getSelection()?.removeAllRanges();
                }}
            >
                <Icon size={15} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                {label}
            </Button>
        ))}
    </div>
);
