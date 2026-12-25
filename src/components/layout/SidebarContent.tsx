import { useState, useEffect, useRef, useMemo } from 'react';

import { usePanelStyle } from '../../core/panelStyle';
import { useSidebarPanel } from './useSidebarPanel';
import { currentViewport } from '../../core/viewport';
import { isTauri } from '../../core/tauri-api';
import { useLayoutStore, showPage } from '../../store/ui/useLayoutStore';
import { useThemeStore } from '../../store/ui/useThemeStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { useListedChats } from '../../store/chat/listedChats';
import { useProjectStore } from '../../store/workspace/useProjectStore';
import { projectsApi, type EngineProject } from '../../api/engine/projects/projects.api';
import { openWorkRoute, useWorkRoute } from '../../features/notebook/workNavigation';
import { useNotebookStore } from '../../store/notebook/useNotebookStore';
import { modeForWorkView } from '../../features/notebook/projectModes';
import { ProjectIcon } from '../../features/projects/ProjectIcons';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { Tooltip } from '@cluaiz/ui/feedback';
import { BackButton } from '@cluaiz/ui/button';
import { MessageCircleWarning, Pin as PinIcon, Plus as LucidePlus, Search as SearchIcon } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { pushViewRoute, pushChatRoute } from '../../core/router';
import { isProfileViewer, useProfileAccess } from '../../features/profile/ProfileAccessState';
import { WorkspaceCount } from '../../features/notebook/components/WorkSidebar';
import { StudioPaneTabs, useStudioPane } from '../../features/automation/studio/studioPane';
import { useToolkitNavStore } from '../../features/extensions/toolkitStore';
import { Tabs } from '@cluaiz/ui/navigation';
import { ChatRibbon } from '@cluaiz/ui/display';
import { SwipeableChatCard } from './SwipeableChatCard';
import { APP_DESTINATIONS } from './appsIcons';
import { AppsSidebarBody } from './AppsDirectory';
import { useToolkitUrl } from '../../features/extensions/useToolkitUrl';
import { toolkitParam } from '../../features/extensions/toolkitNavigation';
import { CloseSidebarButton } from './SidebarButtons';
import { SidebarIconRail } from './SidebarIconRail';
import { SidebarBodySwitch } from './SidebarBodySwitch';
import { SidebarSelectionBar } from './SidebarSelectionBar';
import { SidebarFlyoutPortal } from './SidebarFlyoutPortal';
import { filterAndSortSidebarChats, groupSidebarChats, mapSessionsToSidebarChats, type SidebarChatItem } from './sidebarChatGrouping';

interface SidebarContentProps {
    onOpenLauncher: (e?: React.MouseEvent) => void;
    automationSidebarRef: (node: HTMLDivElement | null) => void;
    automationFlyoutRef: (node: HTMLDivElement | null) => void;
}

type MockChat = SidebarChatItem;



/** A chat opened from the Chats list is the chat alone: the code workspace closes (it opens again from Workspace) */
const closeIde = () => { if (useProjectStore.getState().isWorkspaceOpen) useProjectStore.getState().closeWorkspace(); };

export function SidebarContent({ onOpenLauncher, automationSidebarRef, automationFlyoutRef }: SidebarContentProps) {
    // Islands: the icon rail and the panel are two rounded cards (Settings > Theme > Panel style)
    const { islands, sidebarCardClass } = usePanelStyle();
    const { activeView, activeExtension, sidebarPosition, toggleSidebar, sidebarPeeked, setSidebarPeeked, setActiveChatData, settingsOpen } = useLayoutStore();
    // Panel open or closed for this screen class: desktop keeps the saved choice, tablet uses a drawer, a phone
    // always shows the panel in its list pane (useSidebarPanel)
    const { viewport, collapsed: sidebarCollapsed, setCollapsed: setSidebarCollapsed } = useSidebarPanel();
    const workRoute = useWorkRoute();
    const projectChatsId = activeView === 'notebook' && workRoute.area === 'chats' ? workRoute.projectId : undefined;
    const scopedProject = useNotebookStore(state => projectChatsId ? state.notebooks[projectChatsId] : undefined);
    useEffect(() => {
        if (!projectChatsId) return;
        const layout = useLayoutStore.getState();
        if (viewport === 'tablet') layout.setDrawerOpen(true);
        else if (viewport === 'desktop') layout.setSidebarCollapsed(false);
    }, [projectChatsId, viewport]);
    const appsView = activeView === 'extensions' || APP_DESTINATIONS.some(destination => destination.view === activeView);
    useToolkitUrl();
    const sdkList = activeView === 'app-studio' && toolkitParam('panel') === 'sdk';
    const widgetNav = activeView === 'extensions' && activeExtension?.extensionId === 'cluaiz.website-widget';
    // An open automation puts its Nodes | Chat tabs in the title's row
    const studioTabs = useStudioPane(state => state.open) && activeView === 'automation';
    const sidebarTitle = projectChatsId ? 'Chats' : sdkList ? 'Cluaiz SDK' : widgetNav ? 'Website Widget' : appsView ? 'Apps' : activeView === 'apis' ? 'APIs' : activeView === 'toolkit'
        ? 'Models & Tools' : activeView === 'automation' ? 'Agents' : activeView === 'notebook' ? 'Projects'
        : activeView === 'profile' ? 'Profile' : 'Chats';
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
    const sessions = useListedChats(), activeSessionId = useChatStore(s => s.activeSessionId);
    const { switchSession, updateSession, deleteSession } = useChatStore.getState();
    const profileIdentity = useProfileAccess(state => state.identity);
    const chatReadOnly = (id: string) => isProfileViewer(profileIdentity, sessions[id]?.orgId);
    const streamingSessionId = useChatStore(s => s.streamingSessionId);
    const historyError = useChatStore(s => s.historyError);
    const [workProjects, setWorkProjects] = useState<EngineProject[]>([]);
    const [projectFilter, setProjectFilter] = useState<string | null>(null);
    const [projectError, setProjectError] = useState(false);
    const connection = useConnectionStore((state) => `${state.protocol}://${state.host}:${state.port}`);
    useEffect(() => {
        setWorkProjects([]);
        setProjectFilter(null);
    }, [connection]);
    useEffect(() => {
        if (activeView !== 'chat') return;
        let current = true;
        setProjectError(false);
        void projectsApi.list().then(({ projects }) => {
            if (current) setWorkProjects(projects);
        }).catch(() => { if (current) setProjectError(true); });
        return () => { current = false; };
    }, [activeView, connection, activeFilter]);
    const workById = useMemo(() => new Map(workProjects.map((project) => [project.id, project])), [workProjects]);
    const openInWork = (projectId: string) => {
        openWorkRoute({ viewId: 'all', projectId });
        useLayoutStore.getState().setActiveView('notebook');
        showPage();
    };

    const chats = useMemo(() => mapSessionsToSidebarChats(sessions), [sessions]);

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
        const inScope = projectChatsId ? chats.filter(chat => chat.projectId === projectChatsId) : chats;
        const hasPinnedChats = inScope.some(c => c.pinned && !c.archived);
        const baseTabs = ['All', ...(!projectChatsId ? ['Project'] : []), ...(hasPinnedChats ? ['Pinned'] : []), 'Old', 'Archive'];

        // Tags actively assigned to non-archived chats
        const activeChatTags = new Set(
            inScope
                .filter(c => !c.archived)
                .flatMap(c => (c.tags || []).map(t => t.split(':')[0].toLowerCase()))
        );

        const userTags = poolRibbons
            .map(t => t.split(':')[0])
            .filter(t => Boolean(t) && activeChatTags.has(t.toLowerCase()) && !baseTabs.some(b => b.toLowerCase() === t.toLowerCase()));

        return [...baseTabs, ...Array.from(new Set(userTags))];
    }, [poolRibbons, chats, projectChatsId]);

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
    const renderAppsDirectory = () => <AppsSidebarBody activeView={activeView}
        activeExtensionId={activeExtension?.extensionId} onNavigate={() => setIsFlyoutOpen(false)} />;
    const startSidebarChat = () => {
        const projectId = activeFilter === 'Project' ? projectFilter : null;
        setSearchQuery('');
        if (projectChatsId && workRoute.chatId !== null) {
            openWorkRoute({ ...workRoute, chatId: null });
        } else {
            if (!projectChatsId) {
                closeIde();
                if (!projectId) setActiveFilter('All');
                useLayoutStore.getState().setActiveView('chat');
                pushViewRoute('chat');
            }
            document.dispatchEvent(new CustomEvent('start-new-chat', { detail: { projectId: projectChatsId ?? projectId } }));
        }
        setIsFlyoutOpen(false);
        showPage();
    };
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
    const [selectionScope, setSelectionScope] = useState<string | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    useEffect(() => {
        setSearchQuery('');
        setActiveFilter('All');
        setProjectFilter(null);
        setContextMenu(null);
        setEditingChatId(null);
        setIsLabelModalOpen(false);
        setLabelTargetId(null);
        setSelectionScope(null);
        setSelectedIds(new Set());
    }, [projectChatsId]);

    const enterSelectMode = (initialChatId?: string) => {
        setSelectionScope('sidebar');
        setSelectedIds(initialChatId ? new Set([initialChatId]) : new Set());
        setContextMenu(null);
    };

    const exitSelectMode = () => {
        setSelectionScope(null);
        setSelectedIds(new Set());
    };

    const toggleSelectChat = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };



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

    const filteredChats = filterAndSortSidebarChats(chats, searchQuery, activeFilter, projectChatsId, projectFilter);

    const targetChatForModal = chats.find(c => c.id === labelTargetId);

    const groupedChats = groupSidebarChats(filteredChats, activeFilter.toLowerCase() === 'old');

    const showProjectsSection = !projectChatsId && activeFilter === 'Project' && !projectFilter;

    const renderRows = (items: MockChat[], inFlyout: boolean, scope: string) => items.map(chat => {
        const project = chat.projectId ? workById.get(chat.projectId) : undefined;
        const selectMode = selectionScope === scope;
        const isSelected = selectMode ? selectedIds.has(chat.id) : (activeSessionId === chat.id);
        return (
            <SwipeableChatCard
                readOnly={chatReadOnly(chat.id)}
                key={chat.id}
                chat={chat}
                footer={!projectChatsId && project && <button type="button" title="Open project"
                    className="mt-0.5 w-fit max-w-full cursor-pointer truncate text-left text-2xs text-[var(--text-muted)] hover:text-[var(--accent-color)]"
                    onClick={(event) => { event.stopPropagation(); openInWork(project.id); }}>{project.name}</button>}
                isSelected={isSelected}
                selectMode={selectMode}
                isStreaming={streamingSessionId === chat.id}
                selectedIds={selectedIds}
                isEditing={editingChatId === chat.id && !chatReadOnly(chat.id)}
                onSaveTitle={(newTitle) => {
                    updateSession(chat.id, s => ({ ...s, title: newTitle }));
                    setEditingChatId(null);
                }}
                onCancelEdit={() => setEditingChatId(null)}
                onSelectChat={() => {
                    if (projectChatsId) openWorkRoute({ ...workRoute, chatId: chat.id });
                    else {
                        closeIde();
                        useLayoutStore.getState().setActiveView('chat');
                        pushViewRoute('chat');
                        switchSession(chat.id);
                        pushChatRoute(chat.id);
                    }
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
                onContextMenu={(e) => { if (!chatReadOnly(chat.id)) handleContextMenu(e, chat.id); }}
                onDeleteChat={(chatId) => deleteSession(chatId)}
                onToggleArchive={(chatId) => {
                    updateSession(chatId, c => ({ ...c, archived: !c.archived }));
                }}
                onTogglePin={(chatId) => togglePinChat(chatId)}
            />
        );
    });

    const renderGroups = (groups: typeof groupedChats, inFlyout: boolean, scope: string) => groups.map((group) => (
    <div key={group.title} className="space-y-0.5">
        {/* Section Header */}
        <div className="px-2.5 pt-sm pb-xs text-xs font-semibold text-[var(--text-muted)] tracking-wide select-none flex items-center gap-1.5">
            {group.title === 'Pinned' && <PinIcon className="w-3 h-3 text-[var(--accent-color)]" />}
            <span>{group.title}</span>
        </div>

        {/* Chats in this group */}
        {renderRows(group.chats, inFlyout, scope)}
    </div>
));

    const renderSelectionBar = (items: MockChat[]) => (
        <SidebarSelectionBar
            items={items}
            selectedIds={selectedIds}
            onSelectAll={setSelectedIds}
            onExit={exitSelectMode}
            onArchiveSelected={() => {
                setChats(prev => prev.map(c =>
                    selectedIds.has(c.id) ? { ...c, archived: !c.archived } : c
                ));
                exitSelectMode();
            }}
            onDeleteSelected={() => {
                setChats(prev => prev.filter(c => !selectedIds.has(c.id)));
                exitSelectMode();
            }}
        />
    );

    // Reusable Chat Directory (Clean Search + Horizontal Filter Tabs + Chat List)
    const renderChatDirectory = (inFlyout: boolean = false) => (
        <nav aria-label={projectChatsId ? 'Project chats' : 'Chats'} className="flex min-h-0 flex-1 flex-col">
            {/* Search Bar */}
            <div className={`shrink-0 ${inFlyout ? "px-md py-sm" : "px-lg py-sm"}`}>
                <Input
                    type="text"
                    sizeVariant="sm"
                    aria-label={projectChatsId ? 'Search project chats' : 'Search chats'}
                    placeholder={activeFilter !== 'All' ? `Filtered by ${activeFilter}...` : "Search chats..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus={inFlyout}
                    leftIcon={<SearchIcon className="w-4 h-4 text-[var(--text-muted)]" size={16} />}
                    clearable
                    onClear={() => setSearchQuery('')}
                    clearLabel="Clear search"
                />
            </div>

            {historyError && (
                <div role="alert" className={`${inFlyout ? 'mx-md' : 'mx-lg'} mb-sm shrink-0 rounded-[var(--radius-lg)] border border-[var(--border-color)] p-sm text-sm text-[var(--status-error)]`}>
                    <p>Chat history could not be read from the Engine: {historyError}</p>
                    <button type="button" className="mt-xs underline" onClick={() => void useChatStore.getState().hydrateFromStorage()}>Try again</button>
                </div>
            )}

            {/* Horizontal Filter Tabs: All, Project, Pinned, Old, Archive + User custom labels */}
            {/* shrink-0 keeps the filter row visible however long the Projects section and chat list get */}
            <div className="mb-xs shrink-0">
                <Tabs
                    variant="pill"
                    size="xs"
                    overflow={false}
                    aria-label="Chat filters"
                    className={inFlyout ? 'px-md' : 'px-lg'}
                    items={filterTabs}
                    value={activeFilter}
                    onChange={(tab) => {
                        setProjectFilter(null);
                        if (activeFilter.toLowerCase() === tab.toLowerCase()) {
                            setActiveFilter('All');
                        } else {
                            setActiveFilter(tab);
                        }
                    }}
                />
            </div>

            {/* Project picker or selected project above the chat list */}
            <div className={`flex-1 min-h-0 overflow-y-auto py-xs space-y-md custom-scrollbar ${inFlyout ? 'px-xs' : 'px-sm'}`}>
                {showProjectsSection && (
                    <div aria-label="Projects" className="space-y-xs px-sm">
                        {workProjects.filter((project) => project.name.toLowerCase().includes(searchQuery.trim().toLowerCase())).map((project) => (
                            <button key={project.id} type="button"
                                className="flex w-full cursor-pointer items-center gap-sm rounded-[var(--radius-md)] px-sm py-sm text-left text-sm hover:bg-[var(--state-hover)]"
                                onClick={() => { setProjectFilter(project.id); setSearchQuery(''); }}>
                                <ProjectIcon name={typeof project.app?.icon === 'string' ? project.app.icon : 'Folder'} size={14} />
                                <span className="truncate">{project.name}</span>
                            </button>
                        ))}
                        {projectError && <p role="alert" className="px-sm text-sm text-[var(--text-muted)]">Projects could not be loaded.</p>}
                    </div>
                )}
                {(projectChatsId || (activeFilter === 'Project' && projectFilter)) && <div className="flex items-center gap-sm px-sm text-sm">
                    <BackButton label={projectChatsId ? 'Back to projects' : 'Back to project list'} onClick={() => {
                        if (projectChatsId) openWorkRoute({ ...workRoute, area: modeForWorkView(workRoute.viewId) === 'study' && scopedProject?.modes?.includes('study') ? 'study' : undefined });
                        else { setProjectFilter(null); setSearchQuery(''); }
                    }} />
                    {projectChatsId ? <span className="min-w-0 truncate">{scopedProject?.title ?? 'Project'}</span>
                        : projectFilter && <button type="button" onClick={() => openInWork(projectFilter)}
                            className="min-w-0 cursor-pointer truncate hover:text-[var(--accent-color)]">{workById.get(projectFilter)?.name ?? 'Open project'}</button>}
                    <button type="button" onClick={startSidebarChat}
                        className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-xs whitespace-nowrap rounded-[var(--radius-md)] px-sm py-1.5 font-medium text-[var(--accent-color)] transition-colors hover:bg-[var(--state-hover)]">
                        <LucidePlus size={14} aria-hidden="true" />
                        New chat
                    </button>
                </div>}
                <>
                        {renderGroups(groupedChats, inFlyout, 'sidebar')}
                        {filteredChats.length === 0 && !showProjectsSection && (
                            <div className={`py-2xl flex flex-col items-center justify-center text-[var(--text-muted)] ${inFlyout ? 'px-sm' : 'px-lg'}`}>
                                <MessageCircleWarning className="w-8 h-8 opacity-20 mb-md" />
                                <span className="text-center text-xs font-medium uppercase tracking-wider opacity-60">
                                    {((projectChatsId && activeFilter === 'All') || (activeFilter === 'Project' && projectFilter)) && !searchQuery.trim()
                                        ? 'No chats in this project yet'
                                        : 'No active chats found'}
                                </span>
                            </div>
                        )}
                </>
            </div>

            {selectionScope === 'sidebar' && renderSelectionBar(filteredChats)}
        </nav>
    );

    return (
        <>
            {/* Two columns (owner, 2026-11-28): the icon rail is always shown, like the ChatGPT and
                Codex desktop apps, so every view is one click away without a menu. The panel next to
                it (chats, APIs, Toolkit, Automation) opens and closes; when it is closed, hovering
                the rail's Search shows the same panel as a flyout. */}
            <div
                className={`flex h-full font-[family-name:var(--font-family)] select-none relative ${islands ? 'gap-sm' : 'bg-[var(--bg-secondary)] overflow-hidden'} ${sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`}
                style={{ fontFamily: 'var(--font-family)' }}
            >
                <SidebarIconRail
                    islands={islands}
                    sidebarCardClass={sidebarCardClass}
                    viewport={viewport}
                    sidebarCollapsed={sidebarCollapsed}
                    setSidebarCollapsed={setSidebarCollapsed}
                    appsView={appsView}
                    isFlyoutOpen={isFlyoutOpen}
                    setIsFlyoutOpen={setIsFlyoutOpen}
                    handleFlyoutOpen={handleFlyoutOpen}
                    handleFlyoutLeave={handleFlyoutLeave}
                    onNewChatClick={() => {
                        closeIde();
                        setActiveFilter('All');
                        setProjectFilter(null);
                        setSearchQuery('');
                        useLayoutStore.getState().setActiveView('chat');
                        document.dispatchEvent(new CustomEvent('start-new-chat'));
                        setIsFlyoutOpen(false);
                        showPage();
                    }}
                />

                {!sidebarCollapsed && (
                <div data-sidebar-surface className={`flex-1 min-w-0 flex flex-col h-full min-h-0 ${islands ? `relative overflow-hidden bg-[var(--bg-secondary)] ${sidebarCardClass}` : ''}`}>
                    {/* An open automation's tabs line up with its nodes panel (12px), and have 12px above and below too */}
                    <div className={`${studioTabs ? 'px-md' : 'px-lg'} py-md flex items-center justify-between`}>
                        {activeView === 'toolkit' && !toolkitShowHub ? (
                            <div className="flex min-w-0 items-center gap-sm">
                                <BackButton label="Back to Models & Tools" onClick={() => toolkitBackToHub()} />
                                <h2 className="truncate text-2xl font-extrabold tracking-wide text-[var(--text-primary)]">Models & Tools</h2>
                            </div>
                        ) : studioTabs ? <StudioPaneTabs /> : (
                            <h2 className="flex items-end gap-xs text-2xl font-extrabold tracking-wide text-[var(--text-primary)]">
                                {sidebarTitle}
                                {activeView === 'notebook' && !projectChatsId && <WorkspaceCount />}
                            </h2>
                        )}
                        <div className="flex items-center gap-xs">
                            {!appsView && activeView !== 'apis' && activeView !== 'toolkit' && activeView !== 'automation' && activeView !== 'notebook' && activeView !== 'profile' && (
                                <Tooltip title="New Chat" position="bottom">
                                    <button
                                        ref={plusBtnRef}
                                        onClick={startSidebarChat}
                                        className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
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
                <SidebarBodySwitch
                    activeView={activeView}
                    appsView={appsView}
                    inFlyout={false}
                    projectChatsId={projectChatsId}
                    automationRef={automationSidebarRef}
                    renderChatDirectory={renderChatDirectory}
                    renderAppsDirectory={renderAppsDirectory}
                />
                </div>
                )}
            </div>

            <SidebarFlyoutPortal
                contextMenu={contextMenu}
                chats={chats}
                chatReadOnly={chatReadOnly}
                onCloseContextMenu={() => setContextMenu(null)}
                onEditChat={(id) => setEditingChatId(id)}
                onPinChat={togglePinChat}
                onSelectMessages={enterSelectMode}
                onOpenLabelModal={(id) => { setLabelTargetId(id); setIsLabelModalOpen(true); }}
                onToggleFavourite={toggleFavouriteChat}
                onArchiveChat={(cid) => updateSession(cid, c => ({ ...c, archived: !c.archived }))}
                onToggleMute={toggleMuteChat}
                isLabelModalOpen={isLabelModalOpen}
                onCloseLabelModal={() => { setIsLabelModalOpen(false); setLabelTargetId(null); }}
                poolRibbons={poolRibbons}
                targetChatTags={targetChatForModal?.tags || []}
                onApplyLabel={handleApplyLabel}
                onCreateLabel={handleCreateLabel}
                onDeleteLabel={handleDeleteLabel}
                sidebarCollapsed={sidebarCollapsed}
                isFlyoutOpen={isFlyoutOpen}
                flyoutRef={flyoutRef}
                handleFlyoutOpen={handleFlyoutOpen}
                handleFlyoutLeave={handleFlyoutLeave}
                sidebarPosition={sidebarPosition}
                activeView={activeView}
                toolkitShowHub={toolkitShowHub}
                toolkitBackToHub={toolkitBackToHub}
                sidebarTitle={sidebarTitle}
                studioTabs={studioTabs}
                appsView={appsView}
                filteredChatsCount={filteredChats.length}
                startSidebarChat={startSidebarChat}
                onCloseFlyout={() => setIsFlyoutOpen(false)}
                projectChatsId={projectChatsId}
                automationFlyoutRef={automationFlyoutRef}
                renderChatDirectory={renderChatDirectory}
                renderAppsDirectory={renderAppsDirectory}
            />
        </>
    );
}

