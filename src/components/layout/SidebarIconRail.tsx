import React, { useState } from 'react';
import { useLayoutStore, showPage } from '../../store/ui/useLayoutStore';
import { useProjectStore, CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';
import { useBrowserStore } from '../../features/browser';
import { navigateTo, pushViewRoute } from '../../core/router';
import { releaseFeatures } from '../../core/releaseFeatures';
import { CircleUserRound, Code2, Folder, FolderGit2, Image, Plus, Search as SearchIcon, Settings as SettingsIcon, Store, Workflow } from '@cluaiz/ui/icon';
import { Tooltip } from '@cluaiz/ui/feedback';
import { CluaizLogo } from '../ui/CluaizLogo';
import { LIBRARY_SEARCH } from '../../features/library/searchEvent';
import { AppUpdateNotice } from '../../features/settings/components/AppUpdateNotice';
import { developerSideOf } from '../../features/developer/developerPlace';
import { openDeveloper } from '../../features/developer/openDeveloper';
import { openStoreFromRail } from '../../features/store/openStore';
import { RailApps } from './RailApps';
import { DockIconButton, ExpandSidebarButton } from './SidebarButtons';

interface SidebarIconRailProps {
    islands: boolean;
    sidebarCardClass: string;
    viewport: 'desktop' | 'tablet' | 'phone';
    /** A page without a panel: the logo opens nothing */
    noPanel: boolean;
    sidebarCollapsed: boolean;
    setSidebarCollapsed: (collapsed: boolean) => void;
    isFlyoutOpen: boolean;
    setIsFlyoutOpen: React.Dispatch<React.SetStateAction<boolean>>;
    handleFlyoutOpen: () => void;
    handleFlyoutLeave: () => void;
    onNewChatClick: () => void;
}

/** Fixed 52px navigation rail shown on the left or right edge of the app. */
export const SidebarIconRail: React.FC<SidebarIconRailProps> = ({
    islands,
    sidebarCardClass,
    viewport,
    noPanel,
    sidebarCollapsed,
    setSidebarCollapsed,
    isFlyoutOpen,
    setIsFlyoutOpen,
    handleFlyoutOpen,
    handleFlyoutLeave,
    onNewChatClick,
}) => {
    const { activeView, sidebarPosition, settingsOpen } = useLayoutStore();
    const [isLogoHovered, setIsLogoHovered] = useState(false);
    const developer = developerSideOf(activeView), inStore = activeView === 'app-store', inLibrary = activeView === 'library';

    return (
        <div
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
                onClick={viewport === 'tablet' && sidebarCollapsed && !noPanel ? () => setSidebarCollapsed(false) : undefined}
                className="py-md flex items-center justify-center"
            >
                <div className={`w-9 h-9 flex items-center justify-center select-none flex-shrink-0 ${sidebarCollapsed && !noPanel ? '' : 'cursor-default'}`}>
                    {sidebarCollapsed && !noPanel ? (
                        <Tooltip title="Open Sidebar" position="right">
                            {isLogoHovered ? (
                                <ExpandSidebarButton sidebarPosition={sidebarPosition} onClick={() => setSidebarCollapsed(false)} />
                            ) : (
                                <CluaizLogo size={30} glow alt="Cluaiz Logo" />
                            )}
                        </Tooltip>
                    ) : (
                        <CluaizLogo size={30} glow alt="Cluaiz Logo" />
                    )}
                </div>
            </div>
            <div className="flex-1 flex flex-col justify-between items-center py-sm w-full min-h-0 select-none overflow-y-auto no-scrollbar">
                <div className="flex shrink-0 flex-col items-center gap-sm w-full">
                    <DockIconButton tooltip="New Chat" icon={Plus} onClick={onNewChatClick} />

                    <div onMouseEnter={inLibrary ? undefined : handleFlyoutOpen} onMouseLeave={inLibrary ? undefined : handleFlyoutLeave} className="relative flex items-center justify-center">
                        <DockIconButton
                            tooltip={inLibrary ? "Search the Library" : developer === 'apis' ? "Search Endpoints" : developer ? "Search SDK" : activeView === 'automation' ? "Agents navigation" : "Search & Chats"}
                            icon={SearchIcon}
                            isActive={!settingsOpen && isFlyoutOpen && !inLibrary}
                            onClick={() => inLibrary ? document.dispatchEvent(new Event(LIBRARY_SEARCH)) : setIsFlyoutOpen(prev => !prev)}
                        />
                    </div>

                    {CODE_WORKSPACE_ENABLED && (<>
                        <div className="w-6 h-[1px] bg-[var(--border-color)] my-0.5 opacity-60" />
                        <DockIconButton
                            tooltip="Open Workspace"
                            icon={FolderGit2}
                            onClick={() => {
                                useBrowserStore.getState().dismissStandalone();
                                useLayoutStore.getState().setActiveView('chat');
                                useProjectStore.getState().openWorkspace();
                                useLayoutStore.getState().setSplitPaneWidth(50);
                                setIsFlyoutOpen(false);
                                showPage();
                            }}
                        />
                    </>)}

                    <DockIconButton
                        tooltip="Projects"
                        icon={Folder}
                        isActive={!settingsOpen && activeView === 'notebook'}
                        onClick={() => {
                            useLayoutStore.getState().setActiveView('notebook');
                            pushViewRoute('notebook');
                            setIsFlyoutOpen(false);
                            showPage();
                        }}
                    />

                    <DockIconButton
                        tooltip="Library"
                        icon={Image}
                        isActive={!settingsOpen && activeView === 'library'}
                        onClick={() => {
                            useLayoutStore.getState().setActiveView('library');
                            pushViewRoute('library');
                            setIsFlyoutOpen(false);
                            showPage();
                        }}
                    />

                    {releaseFeatures.automation && <DockIconButton
                        tooltip="Agents"
                        icon={Workflow}
                        isActive={!settingsOpen && activeView === 'automation'}
                        onClick={() => {
                            useLayoutStore.getState().setActiveView('automation');
                            pushViewRoute('automation');
                            setIsFlyoutOpen(false);
                        }}
                    />}

                    <DockIconButton
                        tooltip="Cluaiz Store"
                        icon={Store}
                        isActive={!settingsOpen && inStore}
                        className={inStore && !settingsOpen ? '!text-[var(--accent-color)]' : ''}
                        onClick={() => {
                            setIsFlyoutOpen(false);
                            openStoreFromRail();
                        }}
                    />
                </div>

                <RailApps onOpened={() => setIsFlyoutOpen(false)} />

                <div className="flex shrink-0 flex-col items-center gap-sm w-full pt-sm pb-xs">
                    <div className="w-6 h-[1px] bg-[var(--border-color)] my-0.5 opacity-60" />
                    <AppUpdateNotice />
                    <div onMouseEnter={() => { if (developer) handleFlyoutOpen(); }} onMouseLeave={handleFlyoutLeave} className="relative flex items-center justify-center">
                        <DockIconButton
                            tooltip="Developer"
                            icon={Code2}
                            isActive={!settingsOpen && Boolean(developer)}
                            onClick={() => {
                                openDeveloper();
                                setIsFlyoutOpen(prev => developer ? !prev : true);
                            }}
                        />
                    </div>
                    <div data-rail-settings>
                        <DockIconButton
                            tooltip={settingsOpen ? 'Close settings' : 'Settings'}
                            icon={SettingsIcon}
                            isActive={settingsOpen}
                            onClick={() => {
                                document.dispatchEvent(new CustomEvent(settingsOpen ? 'close-settings' : 'open-settings'));
                                setIsFlyoutOpen(false);
                            }}
                        />
                    </div>
                    <DockIconButton
                        tooltip="Profile"
                        icon={CircleUserRound}
                        isActive={!settingsOpen && activeView === 'profile'}
                        onClick={() => {
                            navigateTo({ view: 'profile' });
                            setIsFlyoutOpen(false);
                            showPage();
                        }}
                    />
                </div>
            </div>
        </div>
    );
};
