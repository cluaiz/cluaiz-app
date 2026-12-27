import React from 'react';
import { DeveloperSidebar } from '../../features/developer/DeveloperSidebar';
import { developerSideOf } from '../../features/developer/developerPlace';
import { ProfileNavigation } from '../../features/profile/ProfileNavigation';
import { WorkSidebar } from '../../features/notebook/components/WorkSidebar';

interface SidebarBodySwitchProps {
    activeView: string;
    storeView: boolean;
    inFlyout: boolean;
    projectChatsId?: string;
    automationRef: (node: HTMLDivElement | null) => void;
    renderChatDirectory: (inFlyout: boolean) => React.ReactNode;
    renderStoreDirectory: () => React.ReactNode;
    onCloseFlyout?: () => void;
}

/** Renders the active view's sidebar body inside either the docked panel or the flyout drawer. */
export const SidebarBodySwitch: React.FC<SidebarBodySwitchProps> = ({
    activeView,
    storeView,
    inFlyout,
    projectChatsId,
    automationRef,
    renderChatDirectory,
    renderStoreDirectory,
    onCloseFlyout,
}) => {
    const developer = developerSideOf(activeView);
    if (developer) return <DeveloperSidebar side={developer} onNavigate={onCloseFlyout} />;
    if (activeView === 'notebook') {
        return projectChatsId
            ? <>{renderChatDirectory(inFlyout)}</>
            : <div className="flex-1 overflow-y-auto min-h-0"><WorkSidebar /></div>;
    }
    if (activeView === 'automation') {
        return <div ref={automationRef} className="flex min-h-0 flex-1 flex-col overflow-hidden" />;
    }
    if (activeView === 'profile') {
        return <ProfileNavigation sidebar onNavigate={onCloseFlyout} />;
    }
    return <>{storeView ? renderStoreDirectory() : renderChatDirectory(inFlyout)}</>;
};
