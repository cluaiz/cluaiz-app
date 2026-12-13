import { useState, type KeyboardEvent } from 'react';
import { Keyboard, RotateCcw } from '../../../packages/sdk/src/icons/animated/named';
import { useShortcutStore, formatBinding, bindingsMatch, parseKeyboardEvent, type ActionId, type ShortcutBinding } from '../../store/ui/useShortcutStore';
import { Button } from '@cluaiz/ui/button';

function isDesktopOnly({ ctrlKey, altKey, metaKey, shiftKey, key }: ShortcutBinding) {
    if (!ctrlKey || altKey || metaKey) return false;
    return shiftKey ? key === 'n' : ['n', 't', 'w', 'tab'].includes(key);
}

export function ShortcutsSettings() {
    const { shortcuts, updateShortcut, resetAllShortcuts, resetShortcut } = useShortcutStore();
    const [listeningId, setListeningId] = useState<ActionId | null>(null);

    const recordBinding = (id: ActionId, event: KeyboardEvent<HTMLButtonElement>) => {
        if (listeningId !== id || event.nativeEvent.isComposing) return;
        if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const binding = parseKeyboardEvent(event);
        if (id === 'pushToTalk' && event.key !== 'Escape' && !(binding.ctrlKey || binding.altKey || binding.metaKey)) return;
        if (event.key !== 'Escape') updateShortcut(id, binding);
        setListeningId(null);
    };

    return (
        <div className="space-y-2xl select-none">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-sm">
                        <Keyboard className="w-5 h-5 text-[var(--accent-color)]" />
                        Keyboard Shortcuts
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] mt-xs">
                        Customize global hotkeys for quick actions. Click a shortcut to edit it. Press <kbd className="px-xs py-0.5 bg-[var(--bg-tertiary)] rounded-sm text-2xs">Esc</kbd> to cancel editing.
                    </p>
                </div>
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={resetAllShortcuts}
                    className="flex items-center gap-sm text-[var(--status-error)] hover:brightness-125 hover:bg-[var(--status-error)]/10 border-[var(--status-error)]/20"
                >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset All
                </Button>
            </div>

            <div className="bg-[var(--bg-secondary)]/40 border border-[var(--border-color)] rounded-[var(--radius-lg)] overflow-hidden">
                <div className="divide-y divide-[var(--border-color)]">
                    {shortcuts.map((item) => {
                        const isListening = listeningId === item.id;
                        
                        return (
                            <div key={item.id} className="p-lg flex items-center justify-between hover:bg-[var(--bg-tertiary)]/30 transition-colors">
                                <div className="flex flex-col">
                                    <span className="text-base font-bold text-[var(--text-primary)]">{item.label}</span>
                                    <span className="text-xs text-[var(--text-muted)]">{item.description}</span>
                                    {isDesktopOnly(item.binding) && (
                                        <span className="mt-xs text-xs text-[var(--text-secondary)]">
                                            Desktop App only. Browsers reserve this shortcut.
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-md">
                                    {!bindingsMatch(item.binding, item.defaultBinding) && !isListening && (
                                        <button 
                                            onClick={() => resetShortcut(item.id)}
                                            className="text-2xs text-[var(--text-muted)] hover:text-[var(--status-error)] underline-offset-2 hover:underline transition-colors cursor-pointer"
                                            title="Reset to default"
                                        >
                                            Reset
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        data-shortcut-recording={isListening ? '' : undefined}
                                        onClick={(event) => {
                                            event.currentTarget.focus();
                                            setListeningId(isListening ? null : item.id);
                                        }}
                                        onBlur={() => { if (isListening) setListeningId(null); }}
                                        onKeyDown={(event) => recordBinding(item.id, event)}
                                        className={`px-md py-1.5 rounded-[var(--radius-md)] border text-sm font-mono font-bold tracking-wide transition-all cursor-pointer shadow-[var(--shadow-sm)] ${
                                            isListening 
                                                ? 'bg-[var(--accent-color)] text-[var(--bg-primary)] border-[var(--accent-color)] shadow-[0_0_10px_var(--accent-glow)] animate-pulse' 
                                                : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-[var(--text-muted)]'
                                        }`}
                                    >
                                        {isListening ? (item.id === 'pushToTalk' ? 'Press a modified shortcut…' : 'Listening...') : formatBinding(item.binding)}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
