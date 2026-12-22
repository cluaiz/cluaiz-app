import { useEffect, useRef } from 'react';
import { Boxes, Code2, FolderGit2, MessageSquare, Settings as SettingsIcon } from '@cluaiz/ui/icon';
import { motion, AnimatePresence } from 'framer-motion';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { useProjectStore, CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';
import { useBrowserStore } from '../../features/browser';
import { navigateTo } from '../../core/router';
import { APP_DESTINATIONS } from './appsIcons';

interface BubbleLauncherProps {
    isOpen: boolean;
    mode?: 'commands' | 'apps';
    coords?: {x: number, y: number} | null;
    onClose: () => void;
    onOpenSettings?: (tab?: string) => void;
}

export function BubbleLauncher({ isOpen, coords, onClose, onOpenSettings, mode = 'commands' }: BubbleLauncherProps) {
    const overlay = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (isOpen) overlay.current?.focus({ preventScroll: true });
    }, [isOpen, mode]);

    const handleSelect = (action: string) => {
        onClose();
        if (action === 'app-store' || action === 'app-studio') {
            document.dispatchEvent(new CustomEvent('close-settings'));
            navigateTo({ view: action });
            showPage();
        } else if (action === 'settings') {
            onOpenSettings?.('general');
        } else if (action === 'new_chat') {
            useLayoutStore.getState().setActiveView('chat');
            document.dispatchEvent(new CustomEvent('start-new-chat'));
        } else if (action === 'workspace') {
            useBrowserStore.getState().dismissStandalone();
            useLayoutStore.getState().setActiveView('chat');
            useProjectStore.getState().openWorkspace();
            useLayoutStore.getState().setSplitPaneWidth(50);
            showPage();
        } else if (action === 'apis') {
            useLayoutStore.getState().setActiveView('apis');
            document.dispatchEvent(new CustomEvent('open-apis'));
        } else if (action === 'toolkit') {
            useLayoutStore.getState().setActiveView('toolkit');
            document.dispatchEvent(new CustomEvent('open-toolkit'));
        }
    };

    const items = mode === 'apps' ? APP_DESTINATIONS.map(({ view, label, icon }) => ({ action: view, label, icon })) : [
        { action: 'new_chat', label: 'New Chat', icon: MessageSquare },
        ...(CODE_WORKSPACE_ENABLED ? [{ action: 'workspace', label: 'Workspace', icon: FolderGit2 }] : []),
        { action: 'apis', label: 'APIs', icon: Code2 },
        { action: 'toolkit', label: 'Models & Tools', icon: Boxes },
        { action: 'settings', label: 'Settings', icon: SettingsIcon },
    ];
    // Keep the grid even: up to 4 items is a 2 x 2 grid, more items use rows of 3 (6 = 3 x 2, 9 = 3 x 3).
    const columns = items.length <= 4 ? 2 : 3;
    const menuWidth = columns === 2 ? 216 : 300;

    // Safely clamp the X coordinate so the menu doesn't overflow the right edge of the screen
    const getLeftPos = () => {
        if (!coords) return 0;
        if (mode === 'apps' && useLayoutStore.getState().sidebarPosition === 'right') return Math.max(8, coords.x - menuWidth);
        if (coords.x + menuWidth > window.innerWidth) {
            return window.innerWidth - menuWidth - 16;
        }
        return coords.x;
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    ref={overlay}
                    tabIndex={-1}
                    role="dialog"
                    aria-label={mode === 'apps' ? 'Apps' : 'Launcher'}
                    className={`fixed inset-0 z-modal ${!coords ? 'flex items-center justify-center' : ''} font-[family-name:var(--font-family)]`}
                    style={{ fontFamily: 'var(--font-family)' }}
                >
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                        className={`absolute inset-0 ${!coords ? 'bg-black/40 backdrop-blur-sm' : 'bg-transparent'}`}
                        onClick={onClose}
                    />
                    
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: coords ? -5 : 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: coords ? -5 : 10 }}
                        transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                        className={`relative z-sticky bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-md overflow-hidden grid gap-xs ${coords ? 'absolute' : ''}`}
                        style={{ width: menuWidth, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, ...(coords ? {
                            left: getLeftPos(),
                            top: mode === 'apps' ? Math.max(8, Math.min(coords.y, window.innerHeight - 112)) : coords.y,
                        } : {}) }}
                    >
                        {items.map(item => (
                            <MenuItem key={item.action} icon={item.icon} label={item.label} onClick={() => handleSelect(item.action)} />
                        ))}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

function MenuItem({ icon: Icon, label, onClick }: { icon: React.ComponentType<any>, label: string, onClick: () => void }) {
    return (
        <button 
            onClick={onClick}
            className="group flex flex-col items-center justify-center gap-sm w-full py-md text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] active:bg-[var(--border-color)] rounded-[var(--radius-md)] transition-colors focus:outline-none cursor-pointer"
        >
            <span className="w-11 h-11 rounded-full bg-[var(--bg-tertiary)] group-hover:bg-[var(--bg-primary)] flex items-center justify-center transition-colors">
                <Icon size={22} className="text-[var(--text-primary)] shrink-0" />
            </span>
            <span className="truncate max-w-full px-xs">{label}</span>
        </button>
    );
}

import { motionDuration, motionEase } from '@cluaiz/ui/motion';