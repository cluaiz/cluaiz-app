import React, { useEffect, useRef } from 'react';
import type { useEditorView } from './useEditorView';
import { ZoomIn, ZoomOut, Map, Binary } from '@cluaiz/ui/icon/lucide';
import { RotateCcw, List } from '@cluaiz/ui/icon';
import { toCssPx } from '@cluaiz/ui/utils';
import { EditorGroups } from './EditorGroups';
import { Settings2 } from '@cluaiz/ui/icon/lucide';
import { useEditorSettingsStore } from '../../../store/workspace/useEditorSettingsStore';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Command, Search, AlignLeft, WrapText, FolderMinus, FolderPlus, Scissors, Copy, Clipboard, CheckSquare, X, Sparkles } from '@cluaiz/ui/icon';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';

interface EditorContextMenuProps {
    x: number;
    y: number;
    isOpen: boolean;
    onClose: () => void;
    editor: any;
    settings?: () => void;
    view?: ReturnType<typeof useEditorView>;
}

export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
    x,
    y,
    isOpen,
    onClose,
    settings, view,
    editor
}) => {
    const prefs = useEditorSettingsStore();
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleAction = async (actionId: string) => {
        if (!editor) {
            onClose();
            return;
        }

        editor.focus();

        switch (actionId) {
            case 'zoom_in': view?.zoom(1); break;
            case 'zoom_out': view?.zoom(-1); break;
            case 'zoom_reset': view?.zoom(0); break;
            case 'settings': settings?.(); break;
            case 'sticky': prefs.update('stickyScroll', !prefs.stickyScroll); break;
            case 'map': view?.toggleMap(); break;
            case 'numbers': view?.toggleLines(); break;
            case 'line': editor.getAction('editor.action.gotoLine')?.run(); break;
            case 'ask_ai': {
                const sel = editor.getSelection();
                const model = editor.getModel();
                if (sel && model) {
                    const text = model.getValueInRange(sel);
                    const startLine = sel.startLineNumber;
                    const endLine = sel.endLineNumber;
                    const lineRange = startLine === endLine ? `L${startLine}` : `L${startLine}-L${endLine}`;
                    const uri = model.uri?.toString() || '';
                    const cleanPath = uri.replace(/^file:\/\/\/?/, '');
                    document.dispatchEvent(new CustomEvent('insert-chat-context', {
                        detail: {
                            path: cleanPath,
                            selectedText: text,
                            lineRange,
                            language: model.getLanguageId?.() || 'plaintext'
                        }
                    }));
                }
                break;
            }
            case 'command_palette':
                editor.getAction('editor.action.quickCommand')?.run();
                break;
            case 'format':
                editor.getAction('editor.action.formatDocument')?.run();
                break;
            case 'find':
                editor.getAction('actions.find')?.run();
                break;
            case 'toggle_wrap':
                if (view) prefs.update('wordWrap', prefs.wordWrap === 'off' ? 'on' : 'off');
                else editor.getAction('editor.action.toggleWordWrap')?.run();
                break;
            case 'fold_all':
                editor.getAction('editor.foldAll')?.run();
                break;
            case 'unfold_all':
                editor.getAction('editor.unfoldAll')?.run();
                break;
            case 'cut': {
                const sel = editor.getSelection();
                const model = editor.getModel();
                if (sel && model) {
                    const text = model.getValueInRange(sel);
                    if (text) {
                        await navigator.clipboard.writeText(text);
                        editor.executeEdits('context-menu', [{ range: sel, text: '' }]);
                    }
                }
                break;
            }
            case 'copy': {
                const sel = editor.getSelection();
                const model = editor.getModel();
                if (sel && model) {
                    const text = model.getValueInRange(sel);
                    if (text) {
                        await navigator.clipboard.writeText(text);
                    }
                }
                break;
            }
            case 'paste': {
                try {
                    const text = await navigator.clipboard.readText();
                    if (text) {
                        editor.trigger('keyboard', 'type', { text });
                    }
                } catch {
                    // Ignore clipboard permission issues
                }
                break;
            }
            case 'select_all':
                editor.getAction('editor.action.selectAll')?.run();
                break;
            default:
                break;
        }

        onClose();
    };

    const menuItems = [
        { id: 'ask_ai', label: 'Ask AI with Selection', icon: Sparkles, shortcut: 'Ctrl+Shift+A' },
        { id: 'divider-0', isDivider: true },
        ...(view ? [
            { id: 'settings', label: 'Editor Settings', icon: Settings2 },
            { id: 'sticky', label: prefs.stickyScroll ? 'Hide Sticky Scroll' : 'Show Sticky Scroll', icon: List },
            { id: 'zoom_in', label: 'Zoom In', icon: ZoomIn },
            { id: 'zoom_out', label: 'Zoom Out', icon: ZoomOut },
            { id: 'zoom_reset', label: 'Reset Zoom', icon: RotateCcw, shortcut: view.size + ' px' },
            { id: 'map', label: view.minimap ? 'Hide Minimap' : 'Show Minimap', icon: Map },
            { id: 'numbers', label: view.lineNumbers === 'off' ? 'Show Line Numbers' : 'Hide Line Numbers', icon: Binary },
            { id: 'line', label: 'Go to Line', icon: List, shortcut: 'Ctrl+G' },
            { id: 'divider-view', isDivider: true },
        ] : []),
        { id: 'command_palette', label: 'Command Palette', icon: Command, shortcut: 'F1' },
        { id: 'format', label: 'Format Document', icon: AlignLeft, shortcut: 'Shift+Alt+F' },
        { id: 'find', label: 'Find & Replace', icon: Search, shortcut: 'Ctrl+F' },
        { id: 'toggle_wrap', label: 'Toggle Word Wrap', icon: WrapText, shortcut: 'Alt+Z' },
        { id: 'fold_all', label: 'Fold All', icon: FolderMinus, shortcut: 'Ctrl+K 0' },
        { id: 'unfold_all', label: 'Unfold All', icon: FolderPlus, shortcut: 'Ctrl+K J' },
        { id: 'divider-1', isDivider: true },
        { id: 'cut', label: 'Cut', icon: Scissors, shortcut: 'Ctrl+X' },
        { id: 'copy', label: 'Copy', icon: Copy, shortcut: 'Ctrl+C' },
        { id: 'paste', label: 'Paste', icon: Clipboard, shortcut: 'Ctrl+V' },
        { id: 'select_all', label: 'Select All', icon: CheckSquare, shortcut: 'Ctrl+A' },
    ];

    const menuWidth = view ? 308 : 240;
    const menuHeight = view ? Math.min(620, toCssPx(window.innerHeight) - 24) : 360;
    const adjustedX = typeof window !== 'undefined' ? Math.max(10, Math.min(toCssPx(x), toCssPx(window.innerWidth) - menuWidth - 12)) : x;
    const adjustedY = typeof window !== 'undefined' ? Math.max(10, Math.min(toCssPx(y), toCssPx(window.innerHeight) - menuHeight - 12)) : y;

    if (typeof document === 'undefined') return null;

    if (view) return ReactDOM.createPortal(
        <div ref={menuRef} onContextMenu={e => e.preventDefault()} onClick={e => e.stopPropagation()}>
            <EditorGroups x={toCssPx(x)} y={toCssPx(y)} items={menuItems} run={handleAction} />
        </div>, document.body);
    return ReactDOM.createPortal(
        <AnimatePresence>
            <motion.div
                ref={menuRef}
                initial={{ opacity: 0, scale: 0.96, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -6 }}
                transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                style={{
                    position: 'fixed',
                    top: adjustedY,
                    width: menuWidth,
                    maxHeight: toCssPx(window.innerHeight) - adjustedY - 10,
                    maxWidth: toCssPx(window.innerWidth) - 20,
                    left: adjustedX,
                    zIndex: 99999
                }}
                className="w-60 bg-zinc-950/95 border border-white/10 rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] backdrop-blur-md overflow-hidden flex flex-col select-none py-1.5 font-mono"
                onClick={(e) => e.stopPropagation()}
                onContextMenu={(e) => e.preventDefault()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-3.5 py-1.5 mb-xs border-b border-white/5">
                    <span className="text-2xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Command className="w-3 h-3 text-[var(--accent-color)]" />
                        Editor Actions
                    </span>
                    <button
                        onClick={onClose}
                        className="text-zinc-500 hover:text-zinc-300 transition-colors p-0.5 rounded-sm hover:bg-white/5"
                    >
                        <X className="w-3 h-3" />
                    </button>
                </div>

                {/* Items */}
                <div className="space-y-0.5 px-xs overflow-y-auto custom-scrollbar">
                    {menuItems.map((item) => {
                        if (item.isDivider) {
                            return <div key={item.id} className="h-px bg-white/5 my-xs mx-sm" />;
                        }

                        const Icon = item.icon!;
                        return (
                            <button
                                key={item.id}
                                onClick={() => handleAction(item.id)}
                                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-sm transition-all text-zinc-300 hover:bg-white/[0.08] hover:text-white group text-left cursor-pointer"
                            >
                                <Icon className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[var(--accent-color)] transition-colors flex-shrink-0" />
                                <span className="font-normal flex-1 truncate">{item.label}</span>
                                {item.shortcut && (
                                    <span className="text-2xs text-zinc-500 group-hover:text-zinc-400 font-mono tracking-wider ml-auto flex-shrink-0 bg-white/[0.03] px-1.5 py-0.5 rounded-sm border border-white/5">
                                        {item.shortcut}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </motion.div>
        </AnimatePresence>,
        document.body
    );
};
