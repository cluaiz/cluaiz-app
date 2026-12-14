import React from 'react';
import { Archive, Brain, Cpu, History, Home, Moon, Sun, Volume2, VolumeX } from '../icon';
import { X as AnimatedX } from '../icon/animated/x';
import { ActionListMenu } from '../menu';
import type { ChatMenuItem } from './chatItems';

const NoIcon = () => null;

export interface GlobalChatContextMenuProps {
    x: number;
    y: number;
    isOpen: boolean;
    onClose: () => void;
    onAction: (action: string) => void;
    viewMode?: 'widget' | 'dashboard';
    isMuted?: boolean;
    isDark?: boolean;
    isArchived?: boolean;
    isPrivateChat?: boolean;
    allowArchive?: boolean;
    /** Changes the rows: gets the built-in rows (each runs onAction with its id) and returns the rows to draw. */
    customizeActions?: (defaults: ChatMenuItem[]) => ChatMenuItem[];
}

export const GlobalChatContextMenu: React.FC<GlobalChatContextMenuProps> = ({
    x,
    y,
    isOpen,
    onClose,
    onAction,
    viewMode = 'dashboard',
    isMuted = false,
    isDark = false,
    isArchived = false,
    isPrivateChat = false,
    allowArchive = true,
    customizeActions,
}) => {
    if (!isOpen) return null;

    const dashboardActions = [
        { id: 'ai_memory', label: 'AI Memory', icon: Brain },
        { id: 'conversation_memory', label: 'Conversation Memory', icon: History },
        { id: 'context_diagnostics', label: 'Context Diagnostics', icon: Cpu },
        ...(allowArchive && !isPrivateChat ? [{ id: 'archive', label: isArchived ? 'Unarchive' : 'Archive', icon: Archive }] : []),
        { id: 'close', label: 'Close chat', icon: AnimatedX, color: 'text-[var(--status-error)]' },
    ];

    const widgetActions = [
        { id: 'back_home', label: 'Back to Home', icon: Home, color: 'text-zinc-400' },
        { id: 'toggle_mute', label: isMuted ? 'Unmute Sounds' : 'Mute Sounds', icon: isMuted ? Volume2 : VolumeX, color: 'text-[var(--status-error)]' },
        { id: 'toggle_theme', label: isDark ? 'Light Mode' : 'Dark Mode', icon: isDark ? Sun : Moon, color: 'text-[var(--status-warning)]' },
        { id: 'close_widget', label: 'Close Chat', icon: AnimatedX, color: 'text-[var(--status-error)]' },
    ];

    const builtIn: ChatMenuItem[] = (viewMode === 'widget' ? widgetActions : dashboardActions).map((act, index) => ({ ...act,
        divider: (viewMode === 'dashboard' && act.id === 'close') || (viewMode === 'widget' && index === 3), onSelect: () => onAction(act.id) }));
    const items = customizeActions ? customizeActions(builtIn) : builtIn;

    return <ActionListMenu x={x} y={y} isOpen={isOpen} onClose={onClose} onAction={id => items.find(i => i.id === id)?.onSelect?.()}
        title={viewMode === 'widget' ? 'Cluaiz Menu' : 'Chat Options'} className="!border-0"
        actions={items.map(({ onSelect: _run, ...act }) => ({ ...act, icon: act.icon ?? NoIcon,
            color: (act as { color?: string }).color }))} />;
};
