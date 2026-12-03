import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons as AnimatedIcons } from '../animate-ui/icons';

import { usePanelStyle } from '../../core/panelStyle';
import { useSidebarPanel } from './useSidebarPanel';
import { currentViewport } from '../../core/viewport';
import { useLayoutStore, showPage } from '../../store/ui/useLayoutStore';
import { useThemeStore } from '../../store/ui/useThemeStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { useChatProjectsStore, PROJECTS_ENABLED } from '../../store/chat/useChatProjectsStore';
import { ProjectSidebarDirectory } from '../../features/projects/ProjectSidebarDirectory';
import { isTauri } from '../../core/tauri-api';
import { Tooltip } from '../ui/tooltip';
import { AppUpdateNotice } from '../../features/settings/components/AppUpdateNotice';
import { Icons, useIconHover } from '../animate-ui/icons';
import { useProjectStore, CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';
import { pushViewRoute, pushChatRoute } from '../../core/router';
import { releaseFeatures } from '../../core/releaseFeatures';
import { ApiSidebar } from '../../features/api/components/ApiSidebar';
import { ToolkitSidebar } from '../../features/extensions/ToolkitSidebar';
import { WorkSidebar, WorkspaceCount } from '../../features/notebook/components/WorkSidebar';
import { useToolkitNavStore } from '../../features/extensions/toolkitStore';
import { Tabs } from '../ui/Tabs';
import { ChatRibbon } from '../ui/ChatRibbon';
import { SwipeableChatCard } from './SwipeableChatCard';
import { ChatContextMenu } from '../ui/context-menu/ChatContextMenu';
import { LabelModal } from '../ui/LabelModal';
import { CluaizLogo } from '../ui/CluaizLogo';
const { Plus: LucidePlus, ChevronLeft: LucideChevronLeft, ChevronRight: LucideChevronRight, X: LucideX } = AnimatedIcons;

interface DockIconButtonProps {
    tooltip: string;
    icon: React.ComponentType<any>;
    isActive?: boolean;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onMouseEnter?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onMouseLeave?: (e: React.MouseEvent<HTMLButtonElement>) => void;
    className?: string;
}

const DockIconButton: React.FC<DockIconButtonProps> = ({
    tooltip,
    icon: IconComponent,
    isActive = false,
    onClick,
    onMouseEnter,
    onMouseLeave,
    className = '',
}) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    const sidebarPosition = useLayoutStore(state => state.sidebarPosition);
    return (
        <Tooltip title={tooltip} position="right" disabled={!tooltip || !tooltip.trim()}>
            <button
                type="button"
                aria-label={tooltip || undefined}
                onClick={onClick}
                onMouseEnter={(e) => {
                    triggerProps.onMouseEnter?.(e);
                    onMouseEnter?.(e);
                }}
                onMouseLeave={(e) => {
                    triggerProps.onMouseLeave?.(e);
                    onMouseLeave?.(e);
                }}
                // Fixed 36x36 tile so every rail button is the same square. Active is a filled tile plus a
                // side line at the rail edge (owner, 2026-11-28), not only the accent colour: a grey or white
                // accent alone could not be told apart. Idle icons also use the main text colour (white on dark,
                // dark on light): the muted grey looked faded (owner, 2026-11-29).
                className={`relative w-9 h-9 shrink-0 flex items-center justify-center rounded-lg transition-colors active:scale-95 cursor-pointer text-[var(--text-primary)] ${
                    isActive
                        ? 'bg-[var(--bg-tertiary)]'
                        : 'hover:bg-[var(--bg-tertiary)]'
                } ${className}`}
            >
                {isActive && (
                    // The button sits 8px from the rail edge (36px in a 52px rail), so -8px puts the line on the edge.
                    <span
                        aria-hidden
                        className={`absolute top-2 bottom-2 w-[3px] rounded-full bg-[var(--text-primary)] ${
                            sidebarPosition === 'right' ? '-right-2' : '-left-2'
                        }`}
                    />
                )}
                <IconComponent ref={iconRef} className="w-5 h-5" size={20} />
            </button>
        </Tooltip>
    );
};

const ExpandSidebarButton: React.FC<{
    sidebarPosition: 'left' | 'right';
    onClick: () => void;
}> = ({ sidebarPosition, onClick }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <button
            type="button"
            onClick={onClick}
            onMouseEnter={triggerProps.onMouseEnter}
            onMouseLeave={triggerProps.onMouseLeave}
            // Same 36x36 tile as the rail buttons below it.
            className="w-9 h-9 rounded-lg hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-all duration-200 cursor-pointer flex items-center justify-center animate-scale-in"
        >
            {sidebarPosition === 'left' ? (
                <Icons.PanelLeftOpen ref={iconRef} className="w-5 h-5" size={20} />
            ) : (
                <Icons.PanelRightOpen ref={iconRef} className="w-5 h-5" size={20} />
            )}
        </button>
    );
};

const CloseSidebarButton: React.FC<{
    sidebarPosition: 'left' | 'right';
    onClick: () => void;
}> = ({ sidebarPosition, onClick }) => {
    return (
        <Tooltip title="Close Sidebar" position="bottom">
            <button
                type="button"
                onClick={onClick}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors active:scale-95 cursor-pointer shrink-0"
            >
                {sidebarPosition === 'left' ? (
                    <LucideChevronLeft className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                ) : (
                    <LucideChevronRight className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                )}
            </button>
        </Tooltip>
    );
};

interface SidebarContentProps {
    onOpenLauncher: (e?: React.MouseEvent) => void;
    automationSidebarRef: (node: HTMLDivElement | null) => void;
    automationFlyoutRef: (node: HTMLDivElement | null) => void;
}

interface MockChat {
    id: string;
    projectId?: string;
    name: string;
    avatar: string;
    time: string;
    message: string;
    tags: string[];
    model?: string;
    modelProvider?: string;
    unread: number;
    pinned: boolean;
    pinnedAt?: number;
    favourite: boolean;
    status: string;
    sent: boolean;
    muted: boolean;
    updatedAt?: number;

    blocked?: boolean;
    isNew?: boolean;
    isUnknown?: boolean;
    archived?: boolean;
}

const getChatDate = (timeStr: string): Date => {
    const baseDate = new Date(); // Dynamic current date

    if (timeStr.includes('PM') || timeStr.includes('AM') || timeStr.includes(':')) {
        return baseDate;
    }
    if (timeStr.toLowerCase() === 'yesterday') {
        const yesterday = new Date(baseDate);
        yesterday.setDate(baseDate.getDate() - 1);
        return yesterday;
    }
    // Check format DD/MM/YYYY
    const parts = timeStr.split('/');
    if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const year = parseInt(parts[2], 10);
        return new Date(year, month - 1, day);
    }
    return baseDate;
};



export function SidebarContent({ onOpenLauncher, automationSidebarRef, automationFlyoutRef }: SidebarContentProps) {
    // Islands: the icon rail and the panel are two rounded cards (Settings > Theme > Panel style)
    const { islands, sidebarCardClass } = usePanelStyle();
    const { activeView, sidebarPosition, toggleSidebar, sidebarPeeked, setSidebarPeeked, setActiveChatData, settingsOpen } = useLayoutStore();
    // Panel open or closed for this screen class: desktop keeps the saved choice, tablet uses a drawer, a phone
    // always shows the panel in its list pane (useSidebarPanel)
    const { viewport, collapsed: sidebarCollapsed, setCollapsed: setSidebarCollapsed } = useSidebarPanel();
    const { showSectionPicker: toolkitShowHub, backToHub: toolkitBackToHub } = useToolkitNavStore();
    const { theme } = useThemeStore();
    const [inTauri, setInTauri] = useState(false);
    const [isLogoHovered, setIsLogoHovered] = useState(false);

    useEffect(() => {
        setInTauri(isTauri());
    }, []);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');
    const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
    const [addMenuCoords, setAddMenuCoords] = useState({ x: 0, y: 0 });
    const plusBtnRef = useRef<HTMLButtonElement>(null);

    // 🚀 Collapsed Sidebar Floating Flyout State (declared below modal states for closure safety)

    // 💬 Dynamic interactive chats state matching screenshot visual layouts
    const { sessions, activeSessionId, switchSession, updateSession, deleteSession } = useChatStore();
    const streamingSessionId = useChatStore(s => s.streamingSessionId);
    const historyError = useChatStore(s => s.historyError);
    const {
        projects: chatProjectsMap,
        openProject,
        closeProject,
    } = useChatProjectsStore();
    const chatProjects = useMemo(
        () => Object.values(chatProjectsMap).sort((a, b) => b.updatedAt - a.updatedAt),
        [chatProjectsMap]
    );

    const chats = useMemo(() => {
        return Object.values(sessions).filter(s => !s.isIncognito).map(session => {
            const lastMsg = session.messages && session.messages.length > 0
                ? session.messages[session.messages.length - 1]
                : null;
            const lastUserMsg = session.messages
                ? [...session.messages].reverse().find(m => m.sender === 'user')
                : null;

            const msgDate = lastMsg?.date || (lastMsg as any)?.timestamp || session.createdAt || Date.now();

            // Format time string from timestamp
            let timeStr = '';
            if (msgDate) {
                const d = new Date(msgDate);
                if (!isNaN(d.getTime())) {
                    timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                }
            }

            // Determine preview message and sent status so preview is never empty
            let previewMsg = 'New Chat...';
            let isSentByUser = false;

            if (lastMsg) {
                if (lastMsg.sender === 'user') {
                    previewMsg = lastMsg.text?.trim() || 'New Chat...';
                    isSentByUser = true;
                } else {
                    // Assistant message
                    if (lastMsg.text?.trim()) {
                        previewMsg = lastMsg.text.trim();
                        isSentByUser = false;
                    } else if (lastMsg.thinking || !lastMsg.telemetry) {
                        // Assistant is actively thinking or generating response
                        previewMsg = lastUserMsg?.text?.trim() || 'Thinking...';
                        isSentByUser = Boolean(lastUserMsg);
                    } else {
                        previewMsg = lastUserMsg?.text?.trim() || 'New Chat...';
                        isSentByUser = Boolean(lastUserMsg);
                    }
                }
            } else if (session.lastMessagePreview) {
                previewMsg = session.lastMessagePreview;
            }

            const lastAssistantMsg = session.messages
                ? [...session.messages].reverse().find(m => m.sender === 'assistant' && m.model)
                : null;
            const chatModel = session.model || lastAssistantMsg?.model;
            // Set when the message was sent, from the Engine's providers; never guessed from a model name.
            const chatProvider = session.modelProvider || 'local';

            const displayName = session.title?.trim() || session.lastMessagePreview?.slice(0, 24) || 'New Chat';
            return {
                id: session.id,
                projectId: session.projectId,
                name: displayName,
                avatar: session.avatar || '',
                time: timeStr,
                message: previewMsg,
                tags: session.tags || [],
                model: chatModel,
                modelProvider: chatProvider,
                unread: session.unread || 0,
                pinned: session.pinned || false,
                pinnedAt: session.pinnedAt,
                favourite: session.favourite || false,
                status: 'online',
                sent: isSentByUser,
                muted: session.muted || false,
                archived: session.archived || false,
                updatedAt: session.updatedAt || msgDate || Date.now()
            } as MockChat;
        });
    }, [sessions]);

    // Update setters to write back to store
    const setChats = (updater: (prev: MockChat[]) => MockChat[]) => {
        // Find changes and dispatch to store
        const prevChats = Object.values(sessions).map(session => ({
            id: session.id,
            name: session.title,
            avatar: session.avatar,
            tags: session.tags || [],
            unread: session.unread || 0,
            pinned: session.pinned || false,
            pinnedAt: session.pinnedAt,
            favourite: session.favourite || false,
            muted: session.muted || false,
            archived: session.archived || false
        } as MockChat));

        const nextChats = updater(prevChats);

        // Sync any mutations back to Zustand
        nextChats.forEach(nextChat => {
            const prevChat = prevChats.find(p => p.id === nextChat.id);
            if (prevChat && JSON.stringify(prevChat) !== JSON.stringify(nextChat)) {
                updateSession(nextChat.id, (s) => ({
                    ...s,
                    title: nextChat.name,
                    avatar: nextChat.avatar,
                    tags: nextChat.tags,
                    unread: nextChat.unread,
                    pinned: nextChat.pinned,
                    pinnedAt: nextChat.pinnedAt,
                    favourite: nextChat.favourite,
                    muted: nextChat.muted,
                    archived: nextChat.archived || false
                }));
            } else if (!prevChat) {
                // If a chat was somehow created (unlikely here)
            }
        });

        // Handle deleted chats
        prevChats.forEach(prevChat => {
            if (!nextChats.find(n => n.id === prevChat.id)) {
                deleteSession(prevChat.id);
            }
        });
    };

    // 🎀 Persistent Ribbon Pool State (Zero hardcoded values, backed by localStorage & synced with sessions)
    const [poolRibbons, setPoolRibbons] = useState<string[]>(() => {
        try {
            const saved = localStorage.getItem('cluaiz_user_ribbons');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch {
            // ignore localStorage error
        }
        return [];
    });

    useEffect(() => {
        try {
            localStorage.setItem('cluaiz_user_ribbons', JSON.stringify(poolRibbons));
        } catch {
            // ignore localStorage error
        }
    }, [poolRibbons]);

    // Sync any custom tags found in active sessions into the pool
    useEffect(() => {
        const sessionTags = Object.values(sessions).flatMap(s => s.tags || []);
        if (sessionTags.length > 0) {
            setPoolRibbons(prev => {
                const combined = Array.from(new Set([...prev, ...sessionTags]));
                return combined.length !== prev.length ? combined : prev;
            });
        }
    }, [sessions]);

    // Filter tabs: standard categories + dynamic user tags (only show tags actively assigned to >=1 chat)
    const filterTabs = useMemo(() => {
        const hasPinnedChats = chats.some(c => c.pinned && !c.archived);
        const baseTabs = ['All', ...(PROJECTS_ENABLED ? ['Project'] : []), ...(hasPinnedChats ? ['Pinned'] : []), 'Old', 'Archive'];

        // Tags actively assigned to non-archived chats
        const activeChatTags = new Set(
            chats
                .filter(c => !c.archived)
                .flatMap(c => (c.tags || []).map(t => t.split(':')[0].toLowerCase()))
        );

        const userTags = poolRibbons
            .map(t => t.split(':')[0])
            .filter(t => Boolean(t) && activeChatTags.has(t.toLowerCase()) && !baseTabs.some(b => b.toLowerCase() === t.toLowerCase()));

        return [...baseTabs, ...Array.from(new Set(userTags))];
    }, [poolRibbons, chats]);

    // Gracefully reset filter to 'All' if active filter tab is no longer in filterTabs
    useEffect(() => {
        if (!filterTabs.some(t => t.toLowerCase() === activeFilter.toLowerCase())) {
            setActiveFilter('All');
        }
    }, [filterTabs, activeFilter]);

    // Context Menu State
    const [contextMenu, setContextMenu] = useState<{
        x: number;
        y: number;
        chatId: string;
    } | null>(null);

    // Label Modal State
    const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
    const [labelTargetId, setLabelTargetId] = useState<string | null>(null);

    // Inline Edit Chat State
    const [editingChatId, setEditingChatId] = useState<string | null>(null);

    // 🚀 Collapsed Sidebar Floating Flyout State
    const [isFlyoutOpen, setIsFlyoutOpen] = useState(false);
    const flyoutCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const flyoutRef = useRef<HTMLDivElement>(null);

    // When switching to Toolkit view, by default open the sidebar expanded (matching APIs behavior)
    useEffect(() => {
        if (activeView === 'toolkit') {
            if (currentViewport() === 'desktop') useLayoutStore.setState({ sidebarOpen: true, sidebarCollapsed: false });
            setIsFlyoutOpen(false);
        }
    }, [activeView]);

    // Tablet: no hover flyout; the rail buttons that open it (Search, APIs, Toolkit) open the drawer instead,
    // which a touch screen can use (a flyout opens on hover)
    useEffect(() => {
        if (viewport === 'tablet' && isFlyoutOpen) {
            setIsFlyoutOpen(false);
            useLayoutStore.getState().setDrawerOpen(true);
        }
    }, [viewport, isFlyoutOpen]);

    const handleFlyoutOpen = () => {
        if (viewport === 'tablet') return;
        if (flyoutCloseTimerRef.current) {
            clearTimeout(flyoutCloseTimerRef.current);
            flyoutCloseTimerRef.current = null;
        }
        setIsFlyoutOpen(true);
    };

    const handleFlyoutLeave = () => {
        // Guard: Do not auto-close flyout if user is interacting with context menu or modals
        if (contextMenu !== null || isLabelModalOpen || editingChatId !== null) {
            return;
        }
        if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
        flyoutCloseTimerRef.current = setTimeout(() => {
            setIsFlyoutOpen(false);
        }, 220);
    };

    useEffect(() => {
        if (!isFlyoutOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            // Guard: Do not close flyout if clicking inside context menu or child modals
            if (contextMenu !== null || isLabelModalOpen || editingChatId !== null) {
                return;
            }
            if (flyoutRef.current && !flyoutRef.current.contains(e.target as Node)) {
                setIsFlyoutOpen(false);
            }
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (contextMenu) {
                    setContextMenu(null);
                } else if (isLabelModalOpen) {
                    setIsLabelModalOpen(false);
                } else if (editingChatId) {
                    setEditingChatId(null);
                } else {
                    setIsFlyoutOpen(false);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isFlyoutOpen, contextMenu, isLabelModalOpen, editingChatId]);

    // ✅ Select Mode State
    const [selectMode, setSelectMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    const enterSelectMode = (initialChatId?: string) => {
        setSelectMode(true);
        setSelectedIds(initialChatId ? new Set([initialChatId]) : new Set());
        setContextMenu(null);
    };

    const exitSelectMode = () => {
        setSelectMode(false);
        setSelectedIds(new Set());
    };

    const toggleSelectChat = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const selectAll = () => setSelectedIds(new Set(filteredChats.map(c => c.id)));

    const handleContextMenu = (e: React.MouseEvent, chatId: string) => {
        e.preventDefault();
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            chatId
        });
    };

    // Toggle Pin/Unpin — sets pinnedAt timestamp so most recently pinned always sorts to top
    const togglePinChat = (chatId: string) => {
        updateSession(chatId, c => ({
            ...c,
            pinned: !c.pinned,
            pinnedAt: !c.pinned ? Date.now() : undefined
        }));
    };

    // Toggle Favourite
    const toggleFavouriteChat = (chatId: string) => {
        updateSession(chatId, c => ({ ...c, favourite: !c.favourite }));
    };

    // Toggle Mute Notifications
    const toggleMuteChat = (chatId: string) => {
        updateSession(chatId, c => ({ ...c, muted: !c.muted }));
    };

    // Delete label globally from the pool
    const handleDeleteLabel = (tagToDelete: string) => {
        const [tagName] = tagToDelete.split(':');
        setPoolRibbons(prev => prev.filter(t => t !== tagToDelete));
        // Remove label from all chats that contain it
        Object.keys(sessions).forEach(sid => {
            const s = sessions[sid];
            if (s.tags && s.tags.some(t => t.split(':')[0].toLowerCase() === tagName.toLowerCase())) {
                updateSession(sid, c => ({
                    ...c,
                    tags: (c.tags || []).filter(t => t.split(':')[0].toLowerCase() !== tagName.toLowerCase())
                }));
            }
        });
    };

    // Apply label to a chat
    const handleApplyLabel = (tagName: string, color: string) => {
        if (!labelTargetId) return;
        const tagValue = `${tagName}:${color}`;

        updateSession(labelTargetId, c => {
            const currentTags = c.tags || [];
            // Toggle off if clicking the same tag
            if (currentTags.includes(tagValue)) {
                return { ...c, tags: [] };
            }
            // Replace with new tag (Single ribbon policy)
            return { ...c, tags: [tagValue] };
        });

        // Also ensure it is in the pool
        const existsInPool = poolRibbons.some(t => {
            const [poolName] = t.split(':');
            return poolName.toLowerCase() === tagName.toLowerCase();
        });

        if (!existsInPool) {
            setPoolRibbons(prev => [...prev, tagValue]);
        }

        setIsLabelModalOpen(false);
        setLabelTargetId(null);
    };

    // Create label in Ribbon Pool
    const handleCreateLabel = (tagName: string, color: string) => {
        const tagValue = `${tagName}:${color}`;
        setPoolRibbons(prev => {
            if (prev.includes(tagValue)) return prev;
            return [...prev, tagValue];
        });
    };

    // Filtered Chats
    const filteredChats = chats.filter(chat => {
        // Search matches Name or Message content
        const searchMatches = chat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            chat.message.toLowerCase().includes(searchQuery.toLowerCase());
        if (!searchMatches) return false;

        const chatTime = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        // Filter tabs matching
        const filterNorm = activeFilter.toLowerCase();
        if (filterNorm === 'all') {
            // Default view: exclude archived chats
            if (chat.archived) return false;
        } else if (filterNorm === 'project') {
            // Project view: only chats that belong to a project
            if (!chat.projectId || chat.archived) return false;
        } else if (filterNorm === 'pinned') {
            if (!chat.pinned || chat.archived) return false;
        } else if (filterNorm === 'favourites') {
            if (!chat.favourite || chat.archived) return false;
        } else if (filterNorm === 'old') {
            // Chats created/updated prior to today
            if (chatTime >= todayStart.getTime() || chat.archived) return false;
        } else if (filterNorm === 'archive') {
            if (!chat.archived && !chat.tags.some(t => t.toUpperCase().includes('ARCHIVE'))) return false;
        } else {
            // Custom user ribbon tag match
            const hasTag = chat.tags.some(t => t.split(':')[0].toLowerCase() === filterNorm);
            if (!hasTag) return false;
        }

        return true;
        // Sort: pinned chats float to top, most recently pinned first; then newest updated chats on top
    }).sort((a, b) => {
        // When 'old' filter is active, sort strictly from oldest to newest (ascending)
        if (activeFilter.toLowerCase() === 'old') {
            const timeA = a.updatedAt || (a.time ? getChatDate(a.time).getTime() : 0);
            const timeB = b.updatedAt || (b.time ? getChatDate(b.time).getTime() : 0);
            return timeA - timeB;
        }

        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        if (a.pinned && b.pinned) return (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0);
        return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });

    const targetChatForModal = chats.find(c => c.id === labelTargetId);

    // Date & Pinned grouping for clean ChatGPT/Claude style layout
    const groupedChats = useMemo(() => {
        const isOldFilter = activeFilter.toLowerCase() === 'old';

        if (isOldFilter) {
            // When 'Old' filter is selected: arrange from Oldest to Newest
            const now = new Date();
            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
            const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

            const groups: { title: string; chats: MockChat[] }[] = [
                { title: 'Older', chats: [] },
                { title: 'Previous 7 Days', chats: [] },
                { title: 'Yesterday', chats: [] }
            ];

            filteredChats.forEach(chat => {
                const time = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
                if (time < startOf7Days) {
                    groups[0].chats.push(chat);
                } else if (time < startOfYesterday) {
                    groups[1].chats.push(chat);
                } else {
                    groups[2].chats.push(chat);
                }
            });

            return groups.filter(g => g.chats.length > 0);
        }

        // Standard / All / Pinned / Ribbon filter grouping
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
        const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

        const dateGroups: { title: string; chats: MockChat[] }[] = [
            { title: 'Today', chats: [] },
            { title: 'Yesterday', chats: [] },
            { title: 'Previous 7 Days', chats: [] },
            { title: 'Older', chats: [] }
        ];

        filteredChats.forEach(chat => {
            const time = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
            if (time >= startOfToday) {
                dateGroups[0].chats.push(chat);
            } else if (time >= startOfYesterday) {
                dateGroups[1].chats.push(chat);
            } else if (time >= startOf7Days) {
                dateGroups[2].chats.push(chat);
            } else {
                dateGroups[3].chats.push(chat);
            }
        });

        return dateGroups.filter(g => g.chats.length > 0);
    }, [filteredChats, activeFilter]);

    const showProjectsSection = PROJECTS_ENABLED && ['all', 'project', 'archive'].includes(activeFilter.toLowerCase());

    // Reusable Chat Directory (Clean Search + Horizontal Filter Tabs + Chat List)
    const renderChatDirectory = (inFlyout: boolean = false) => (
        <>
            {/* Search Bar */}
            <div className={`shrink-0 ${inFlyout ? "px-3 py-2" : "px-4 py-2"}`}>
                <div
                    className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-primary)] themed-border rounded-lg focus-within:border-[var(--accent-color)] transition-all duration-200 relative"
                    style={{ borderStyle: 'var(--border-style)' }}
                >
                    <Icons.Search className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" size={16} />
                    <input
                        type="text"
                        placeholder={activeFilter !== 'All' ? `Filtered by ${activeFilter}...` : "Search chats..."}
                        className="bg-transparent border-0 outline-none w-full text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] font-medium"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus={inFlyout}
                    />

                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                            title="Clear search"
                        >
                            <Icons.X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {historyError && (
                <div role="alert" className={`${inFlyout ? 'mx-3' : 'mx-4'} mb-2 shrink-0 rounded-lg border border-[var(--border-color)] p-2 text-xs text-[var(--status-error)]`}>
                    <p>Chat history could not be read from the Engine: {historyError}</p>
                    <button type="button" className="mt-1 underline" onClick={() => void useChatStore.getState().hydrateFromStorage()}>Try again</button>
                </div>
            )}

            {/* Horizontal Filter Tabs: All, Project, Pinned, Old, Archive + User custom labels */}
            {/* shrink-0 keeps the filter row visible however long the Projects section and chat list get */}
            <div className="mb-1 shrink-0">
                <Tabs
                    variant="tags"
                    bordered={false}
                    trackPadding={inFlyout ? 'px-3' : 'px-4'}
                    items={filterTabs}
                    value={activeFilter}
                    onChange={(tab) => {
                        if (activeFilter.toLowerCase() === tab.toLowerCase()) {
                            setActiveFilter('All');
                        } else {
                            setActiveFilter(tab);
                        }
                    }}
                />
            </div>

            {/* Projects section (All, Project and Archive views) above the chat list */}
            <div className={`flex-1 min-h-0 overflow-y-auto py-1 space-y-3 custom-scrollbar ${inFlyout ? 'px-1' : 'px-2'}`}>
                {showProjectsSection && (
                    <ProjectSidebarDirectory
                        searchQuery={searchQuery}
                        showArchived={activeFilter.toLowerCase() === 'archive'}
                        inFlyout={inFlyout}
                        onCloseFlyout={() => setIsFlyoutOpen(false)}
                    />
                )}
                <>
                        {groupedChats.map((group) => (
                            <div key={group.title} className="space-y-0.5">
                                {/* Section Header */}
                                <div className="px-2.5 pt-2 pb-1 text-px-11 font-semibold text-[var(--text-muted)] tracking-wide select-none flex items-center gap-1.5">
                                    {group.title === 'Pinned' && <Icons.Pin className="w-3 h-3 text-[var(--accent-color)]" />}
                                    <span>{group.title}</span>
                                </div>

                                {/* Chats in this group */}
                                {group.chats.map((chat) => {
                                    const isSelected = selectMode ? selectedIds.has(chat.id) : (activeSessionId === chat.id);
                                    return (
                                        <SwipeableChatCard
                                            key={chat.id}
                                            chat={chat}
                                            isSelected={isSelected}
                                            selectMode={selectMode}
                                            isStreaming={streamingSessionId === chat.id}
                                            selectedIds={selectedIds}
                                            isEditing={editingChatId === chat.id}
                                            onSaveTitle={(newTitle) => {
                                                updateSession(chat.id, s => ({ ...s, title: newTitle }));
                                                setEditingChatId(null);
                                            }}
                                            onCancelEdit={() => setEditingChatId(null)}
                                            onSelectChat={() => {
                                                if (PROJECTS_ENABLED && chat.projectId) openProject(chat.projectId);
                                                else closeProject();
                                                useLayoutStore.getState().setActiveView('chat');
                                                pushViewRoute('chat');
                                                switchSession(chat.id);
                                                pushChatRoute(chat.id);
                                                showPage();
                                                setActiveChatData({
                                                    id: chat.id,
                                                    name: chat.name,
                                                    avatar: chat.avatar,
                                                    status: chat.status,
                                                    totalMessages: chat.message ? 1 : 0
                                                });
                                                if (inFlyout) {
                                                    setIsFlyoutOpen(false);
                                                }
                                            }}
                                            onToggleSelect={() => toggleSelectChat(chat.id)}
                                            onContextMenu={(e) => handleContextMenu(e, chat.id)}
                                            onDeleteChat={(chatId) => deleteSession(chatId)}
                                            onToggleArchive={(chatId) => {
                                                updateSession(chatId, c => ({ ...c, archived: !c.archived }));
                                            }}
                                            onTogglePin={(chatId) => togglePinChat(chatId)}
                                        />
                                    );
                                })}
                            </div>
                        ))}

                        {filteredChats.length === 0 && !(showProjectsSection && !searchQuery.trim() && chatProjects.some(p => Boolean(p.archived) === (activeFilter.toLowerCase() === 'archive'))) && (
                            <div className={`py-8 flex flex-col items-center justify-center text-[var(--text-muted)] ${inFlyout ? 'px-2' : 'px-4'}`}>
                                <Icons.MessageCircleWarning className="w-8 h-8 opacity-20 mb-3" />
                                <span className="text-center text-px-11 font-medium uppercase tracking-wider opacity-60">
                                    No active chats found
                                </span>
                            </div>
                        )}
                </>
            </div>

            {/* Select Mode Bottom Action Bar */}
            {selectMode && (
                <div className="flex-shrink-0 bg-[var(--bg-primary)] border-t border-[var(--border-color)] shadow-[0_-4px_24px_rgba(0,0,0,0.3)]">
                    <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-xs font-black text-[var(--text-primary)]">
                            {selectedIds.size} Selected
                        </span>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={selectAll}
                                className="text-px-10 font-black text-[var(--text-muted)] hover:text-[var(--text-primary)] uppercase tracking-widest transition-colors cursor-pointer"
                            >
                                SELECT ALL
                            </button>
                            <button
                                onClick={exitSelectMode}
                                className="p-1 rounded hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                            >
                                <Icons.X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                        <button
                            onClick={() => {
                                setChats(prev => prev.map(c =>
                                    selectedIds.has(c.id) ? { ...c, archived: !c.archived } : c
                                ));
                                exitSelectMode();
                            }}
                            className="flex items-center justify-center gap-2 py-2.5 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-tertiary)]/80 text-[var(--text-primary)] text-px-11 font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
                        >
                            <Icons.Archive className="w-3.5 h-3.5" />
                            ARCHIVE
                        </button>
                        <button
                            onClick={() => {
                                setChats(prev => prev.filter(c => !selectedIds.has(c.id)));
                                exitSelectMode();
                            }}
                            className="flex items-center justify-center gap-2 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-px-11 font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
                        >
                            <Icons.Trash2 className="w-3.5 h-3.5" />
                            DELETE
                        </button>
                    </div>
                </div>
            )}
        </>
    );

    return (
        <>
            {/* Two columns (owner, 2026-11-28): the icon rail is always shown, like the ChatGPT and
                Codex desktop apps, so every view is one click away without a menu. The panel next to
                it (chats, APIs, Toolkit, Automation) opens and closes; when it is closed, hovering
                the rail's Search shows the same panel as a flyout. */}
            <div
                className={`flex h-full font-[family-name:var(--font-family)] select-none relative ${islands ? 'gap-2' : 'bg-[var(--bg-secondary)] overflow-hidden'} ${sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`}
                style={{ fontFamily: 'var(--font-family)' }}
            >
                <div
                    // Settings covers everything except this rail; any other rail click closes it first. The
                    // Settings button itself toggles: open, and a second click closes.
                    onClickCapture={(e) => {
                        if ((e.target as HTMLElement).closest('[data-rail-settings]')) return;
                        document.dispatchEvent(new CustomEvent('close-settings'));
                    }}
                    className={`w-[52px] shrink-0 flex flex-col h-full min-h-0 border-[var(--border-color)] ${islands ? `relative bg-[var(--bg-secondary)] ${sidebarCardClass}` : sidebarCollapsed ? '' : sidebarPosition === 'right' ? 'border-l' : 'border-r'}`}
                    style={{ borderStyle: 'var(--border-style)' }}
                >
                    <div
                        onMouseEnter={() => setIsLogoHovered(true)}
                        onMouseLeave={() => setIsLogoHovered(false)}
                        // Tablet: a tap on the logo opens the drawer (the Open Sidebar button appears on hover only)
                        onClick={() => { if (viewport === 'tablet') setSidebarCollapsed(!sidebarCollapsed); }}
                        className="py-3 flex items-center justify-center"
                    >
                        <div className="w-9 h-9 flex items-center justify-center select-none flex-shrink-0">
                            <Tooltip disabled={!sidebarCollapsed} title="Open Sidebar" position="right">
                                {sidebarCollapsed && isLogoHovered ? (
                                    <ExpandSidebarButton
                                        sidebarPosition={sidebarPosition}
                                        onClick={() => setSidebarCollapsed(false)}
                                    />
                                ) : (
                                    <CluaizLogo size={30} glow alt="Cluaiz Logo" />
                                )}
                            </Tooltip>
                        </div>
                    </div>
                    <div className="flex-1 flex flex-col justify-between items-center py-2 w-full min-h-0 select-none">
                        {/* Top Action Icons */}
                        <div className="flex flex-col items-center gap-2 w-full">
                            {/* 1. New Chat Button */}
                            <DockIconButton
                                tooltip="New Chat"
                                icon={Icons.Plus}
                                onClick={() => {
                                    useLayoutStore.getState().setActiveView('chat');
                                    document.dispatchEvent(new CustomEvent('start-new-chat'));
                                    setIsFlyoutOpen(false);
                                    showPage();
                                }}
                            />

                            {/* 2. Search & Chats Flyout Trigger Button */}
                            <div
                                onMouseEnter={handleFlyoutOpen}
                                onMouseLeave={handleFlyoutLeave}
                                className="relative flex items-center justify-center"
                            >
                                <DockIconButton
                                    tooltip={activeView === 'apis' ? "Search Endpoints" : activeView === 'toolkit' ? "Search Toolkit" : activeView === 'automation' ? "Automation navigation" : "Search & Chats"}
                                    icon={Icons.Search}
                                    isActive={!settingsOpen && isFlyoutOpen}
                                    onClick={() => setIsFlyoutOpen(prev => !prev)}
                                />
                            </div>

                            {/* 3. Open Workspace: hidden while CODE_WORKSPACE_ENABLED is false */}
                            {CODE_WORKSPACE_ENABLED && (<>
                            <div className="w-6 h-[1px] bg-[var(--border-color)] my-0.5 opacity-60" />
                            <DockIconButton
                                tooltip="Open Workspace"
                                icon={Icons.FolderGit2}
                                onClick={() => {
                                    useLayoutStore.getState().setActiveView('chat');
                                    useProjectStore.getState().openWorkspace();
                                    useLayoutStore.getState().setSplitPaneWidth(50);
                                    setIsFlyoutOpen(false);
                                    showPage();
                                }}
                            />
                            </>)}

                            <DockIconButton
                                tooltip="Work"
                                icon={Icons.Briefcase}
                                isActive={!settingsOpen && activeView === 'notebook'}
                                onClick={() => {
                                    useLayoutStore.getState().setActiveView('notebook');
                                    pushViewRoute('notebook');
                                    setIsFlyoutOpen(false);
                                    showPage();
                                }}
                            />

                            {/* Library (Media & Files Hub) */}
                            <DockIconButton
                                tooltip="Library"
                                icon={Icons.Image}
                                isActive={!settingsOpen && activeView === 'library'}
                                onClick={() => {
                                    useLayoutStore.getState().setActiveView('library');
                                    pushViewRoute('library');
                                    setIsFlyoutOpen(false);
                                    // Library has no list in the panel, so a phone goes straight to its page
                                    showPage();
                                }}
                            />

                            {releaseFeatures.automation && <DockIconButton
                                tooltip="Automation"
                                icon={Icons.Workflow}
                                isActive={!settingsOpen && activeView === 'automation'}
                                onClick={() => {
                                    useLayoutStore.getState().setActiveView('automation');
                                    pushViewRoute('automation');
                                    setIsFlyoutOpen(false);
                                }}
                            />}

                            {/* 6. APIs */}
                            <div
                                onMouseEnter={() => {
                                    if (activeView === 'apis') {
                                        handleFlyoutOpen();
                                    }
                                }}
                                onMouseLeave={handleFlyoutLeave}
                                className="relative flex items-center justify-center"
                            >
                                <DockIconButton
                                    tooltip="APIs"
                                    icon={Icons.Code2}
                                    isActive={!settingsOpen && activeView === 'apis'}
                                    onClick={() => {
                                        const isCurrent = activeView === 'apis';
                                        useLayoutStore.getState().setActiveView('apis');
                                        document.dispatchEvent(new CustomEvent('open-apis'));
                                        if (isCurrent) {
                                            setIsFlyoutOpen(prev => !prev);
                                        } else {
                                            setIsFlyoutOpen(true);
                                        }
                                    }}
                                />
                            </div>

                            {/* 7. Toolkit (Matches APIs behavior: default expanded, flyout on hover/click when collapsed) */}
                            <div
                                onMouseEnter={() => {
                                    if (activeView === 'toolkit') {
                                        handleFlyoutOpen();
                                    }
                                }}
                                onMouseLeave={handleFlyoutLeave}
                                className="relative flex items-center justify-center"
                            >
                                <DockIconButton
                                    tooltip="Toolkit"
                                    icon={Icons.Boxes}
                                    isActive={!settingsOpen && activeView === 'toolkit'}
                                    onClick={() => {
                                        const isCurrent = activeView === 'toolkit';
                                        useLayoutStore.getState().setActiveView('toolkit');
                                        pushViewRoute('toolkit');
                                        document.dispatchEvent(new CustomEvent('open-toolkit'));
                                        if (isCurrent) {
                                            setIsFlyoutOpen(prev => !prev);
                                        } else {
                                            // By default, switching to Toolkit opens the expanded sidebar
                                            if (viewport === 'desktop') useLayoutStore.setState({ sidebarOpen: true, sidebarCollapsed: false });
                                            else setSidebarCollapsed(false);
                                            setIsFlyoutOpen(false);
                                        }
                                    }}
                                />
                            </div>
                        </div>

                        {/* Bottom Pinned Icon: Settings */}
                        <div className="flex flex-col items-center gap-2 w-full pb-1">
                            <div className="w-6 h-[1px] bg-[var(--border-color)] my-0.5 opacity-60" />
                            <AppUpdateNotice />
                            <div data-rail-settings>
                                <DockIconButton
                                    tooltip={settingsOpen ? 'Close settings' : 'Settings'}
                                    icon={Icons.Settings}
                                    isActive={settingsOpen}
                                    onClick={() => {
                                        document.dispatchEvent(new CustomEvent(settingsOpen ? 'close-settings' : 'open-settings'));
                                        setIsFlyoutOpen(false);
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {!sidebarCollapsed && (
                <div className={`flex-1 min-w-0 flex flex-col h-full min-h-0 ${islands ? `relative overflow-hidden bg-[var(--bg-secondary)] ${sidebarCardClass}` : ''}`}>
                    <div className="px-4 py-3 flex items-center justify-between">
                        {activeView === 'toolkit' && !toolkitShowHub ? (
                            <button
                                type="button"
                                onClick={() => toolkitBackToHub()}
                                className="flex items-center gap-1.5 text-lg font-extrabold tracking-wide text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer group"
                                title="Back to Toolkit Hub"
                            >
                                <Icons.ArrowLeft className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-color)] transition-colors" />
                                <span>Toolkit Hub</span>
                            </button>
                        ) : (
                            <h2 className="flex items-end gap-1 text-xl font-extrabold tracking-wide text-[var(--text-primary)]">
                                {activeView === 'apis' ? 'APIs' : activeView === 'toolkit' ? 'Toolkit' : activeView === 'automation' ? 'Automation' : activeView === 'notebook' ? 'Work' : 'Chats'}
                                {activeView === 'notebook' && <WorkspaceCount />}
                            </h2>
                        )}
                        <div className="flex items-center gap-1">
                            {activeView !== 'apis' && activeView !== 'toolkit' && activeView !== 'automation' && activeView !== 'notebook' && (
                                <Tooltip title="New Chat" position="bottom">
                                    <button
                                        ref={plusBtnRef}
                                        onClick={() => {
                                            useLayoutStore.getState().setActiveView('chat');
                                            pushViewRoute('chat');
                                            document.dispatchEvent(new CustomEvent('start-new-chat'));
                                            showPage();
                                        }}
                                        className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors active:scale-95 cursor-pointer shrink-0"
                                    >
                                        <LucidePlus className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                                    </button>
                                </Tooltip>
                            )}
                            {viewport !== 'phone' && <CloseSidebarButton
                                sidebarPosition={sidebarPosition}
                                onClick={() => {
                                    if (sidebarPeeked) {
                                        setSidebarPeeked(false);
                                    } else {
                                        setSidebarCollapsed(true);
                                    }
                                }}
                            />}
                        </div>
                    </div>

                {/* Search & List Body (Chats, APIs, or Toolkit) */}
                {(
                    activeView === 'apis' ? (
                        <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                            <ApiSidebar />
                        </div>
                    ) : activeView === 'toolkit' ? (
                        <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                            <ToolkitSidebar />
                        </div>
                    ) : activeView === 'notebook' ? (
                        <div className="flex-1 overflow-y-auto min-h-0"><WorkSidebar /></div>
                    ) : activeView === 'automation' ? (
                        <div ref={automationSidebarRef} className="flex-1 overflow-auto min-h-0" />
                    ) : (
                        renderChatDirectory(false)
                    )
                )}
                </div>
                )}
            </div>

            {/* 🖱️ Context menu + 🏷️ LabelModal — portaled to body to escape overflow:hidden */}
            {typeof document !== 'undefined' && createPortal(
                <>
                    <ChatContextMenu
                        x={contextMenu?.x || 0}
                        y={contextMenu?.y || 0}
                        isOpen={!!contextMenu}
                        isPinned={chats.find(c => c.id === contextMenu?.chatId)?.pinned || false}
                        isFavourite={chats.find(c => c.id === contextMenu?.chatId)?.favourite || false}
                        isMuted={chats.find(c => c.id === contextMenu?.chatId)?.muted || false}
                        status={chats.find(c => c.id === contextMenu?.chatId)?.archived ? 'archived' : 'active'}
                        onClose={() => setContextMenu(null)}
                        onEdit={() => {
                            if (contextMenu?.chatId) {
                                setEditingChatId(contextMenu.chatId);
                                setContextMenu(null);
                            }
                        }}
                        onPin={() => {
                            if (contextMenu?.chatId) togglePinChat(contextMenu.chatId);
                        }}
                        onSelectMessages={() => {
                            if (contextMenu?.chatId) enterSelectMode(contextMenu.chatId);
                        }}
                        onAddLabel={() => {
                            if (contextMenu?.chatId) {
                                setLabelTargetId(contextMenu.chatId);
                                setIsLabelModalOpen(true);
                            }
                        }}
                        onToggleFavourite={() => {
                            if (contextMenu?.chatId) toggleFavouriteChat(contextMenu.chatId);
                        }}
                        onArchive={() => {
                            if (contextMenu?.chatId) {
                                const cid = contextMenu.chatId;
                                updateSession(cid, c => ({ ...c, archived: !c.archived }));
                            }
                        }}
                        onToggleMute={() => {
                            if (contextMenu?.chatId) toggleMuteChat(contextMenu.chatId);
                        }}
                        chatId={contextMenu?.chatId || ''}
                        projects={chatProjects}
                        currentProjectId={contextMenu?.chatId ? sessions[contextMenu.chatId]?.projectId : undefined}
                        onMoveToProject={!PROJECTS_ENABLED ? undefined : (projectId) => {
                            if (contextMenu?.chatId) {
                                updateSession(contextMenu.chatId, (c) => ({ ...c, projectId }));
                            }
                        }}
                    />

                    <LabelModal
                        isOpen={isLabelModalOpen}
                        onClose={() => {
                            setIsLabelModalOpen(false);
                            setLabelTargetId(null);
                        }}
                        existingTags={poolRibbons}
                        activeTags={targetChatForModal?.tags || []}
                        onApply={handleApplyLabel}
                        onCreate={handleCreateLabel}
                        onDelete={handleDeleteLabel}
                    />

                    {/* Floating Flyout Drawer for Collapsed Sidebar */}
                    {sidebarCollapsed && isFlyoutOpen && (
                        <div
                            ref={flyoutRef}
                            onMouseEnter={handleFlyoutOpen}
                            onMouseLeave={handleFlyoutLeave}
                            className="fixed top-3 bottom-3 w-80 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl shadow-[var(--popup-shadow)] z-[9999] flex flex-col overflow-hidden backdrop-blur-2xl animate-fade-in"
                            style={{
                                left: sidebarPosition === 'left' ? '60px' : 'auto',
                                right: sidebarPosition === 'right' ? '60px' : 'auto',
                                borderStyle: 'var(--border-style)'
                            }}
                        >
                            {/* Header */}
                            <div className="p-3.5 pb-2.5 flex items-center justify-between border-b border-[var(--border-color)]" style={{ borderStyle: 'var(--border-style)' }}>
                                <div className="flex items-center gap-2">
                                    {activeView === 'toolkit' && !toolkitShowHub ? (
                                        <button
                                            type="button"
                                            onClick={() => toolkitBackToHub()}
                                            className="flex items-center gap-1.5 text-sm font-extrabold tracking-wide text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer group"
                                            title="Back to Toolkit Hub"
                                        >
                                            <Icons.ArrowLeft className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-color)] transition-colors" />
                                            <span>Toolkit Hub</span>
                                        </button>
                                    ) : (
                                        <h3 className="text-sm font-extrabold tracking-wide text-[var(--text-primary)]">
                                            {activeView === 'apis' ? 'APIs' : activeView === 'toolkit' ? 'Toolkit' : activeView === 'automation' ? 'Automation' : activeView === 'notebook' ? 'Work' : 'Chats'}
                                        </h3>
                                    )}
                                    {activeView !== 'automation' && activeView !== 'notebook' && <span className="text-px-10 px-2 py-0.5 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-color)]">
                                        {activeView === 'apis' || activeView === 'toolkit' ? '' : filteredChats.length}
                                    </span>}
                                </div>
                                <div className="flex items-center gap-1">
                                    {activeView !== 'apis' && activeView !== 'toolkit' && activeView !== 'automation' && activeView !== 'notebook' && (
                                        <Tooltip title="New Chat" position="bottom">
                                            <button
                                                onClick={() => {
                                                    useLayoutStore.getState().setActiveView('chat');
                                                    pushViewRoute('chat');
                                                    document.dispatchEvent(new CustomEvent('start-new-chat'));
                                                    setIsFlyoutOpen(false);
                                                }}
                                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors active:scale-95 cursor-pointer shrink-0"
                                            >
                                                <LucidePlus className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                                            </button>
                                        </Tooltip>
                                    )}
                                    <Tooltip title="Close" position="bottom">
                                        <button
                                            onClick={() => setIsFlyoutOpen(false)}
                                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors active:scale-95 cursor-pointer shrink-0"
                                        >
                                            <LucideX className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                                        </button>
                                    </Tooltip>
                                </div>
                            </div>

                            {/* Content Body Reused! (100% DRY) */}
                            {activeView === 'apis' ? (
                                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                                    <ApiSidebar />
                                </div>
                            ) : activeView === 'toolkit' ? (
                                <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                                    <ToolkitSidebar />
                                </div>
                            ) : activeView === 'notebook' ? (
                                <div className="flex-1 overflow-y-auto min-h-0"><WorkSidebar /></div>
                            ) : activeView === 'automation' ? (
                                <div ref={automationFlyoutRef} className="flex-1 overflow-auto min-h-0" />
                            ) : (
                                renderChatDirectory(true)
                            )}
                        </div>
                    )}

                </>,
                document.body
            )}
        </>
    );
}

